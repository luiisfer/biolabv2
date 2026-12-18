// Supabase Edge Function: send-clinical-report
// Envía el informe clínico en PDF adjunto desde una cuenta Gmail mediante SMTP SSL (puerto 465).
// Secretos requeridos en Supabase (Edge Functions -> Secrets):
//   GMAIL_USER         = tu_correo@gmail.com (ej. biosalud.lcb@gmail.com)
//   GMAIL_APP_PASSWORD = xxxx xxxx xxxx xxxx (Contraseña de aplicación de Google de 16 caracteres)

import nodemailer from 'npm:nodemailer@6.9.15';
import { Buffer } from 'node:buffer';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const cleanSecret = (val?: string) => (val || '').trim().replace(/^["']+|["']+$/g, '').trim();
    const gmailUser = cleanSecret(Deno.env.get('GMAIL_USER'));
    const gmailAppPassword = cleanSecret(Deno.env.get('GMAIL_APP_PASSWORD')).replace(/\s+/g, '');
    const senderName = cleanSecret(Deno.env.get('GMAIL_SENDER_NAME')) || 'Laboratorio Clínico BioSalud Huehuetenango';

    if (!gmailUser || !gmailAppPassword) {
      return new Response(
        JSON.stringify({
          success: false,
          code: 'GMAIL_NOT_CONFIGURED',
          error: 'Faltan configurar las variables GMAIL_USER y GMAIL_APP_PASSWORD en los Secrets de Supabase Edge Functions.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const {
      to,
      subject,
      message,
      patientName,
      orderNumber,
      pdfBase64,
      filename,
    } = body;

    if (!to || !pdfBase64) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'El correo del destinatario y el archivo PDF son obligatorios.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const safeMessage = String(message || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>');

    const htmlBody = `
      <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
        <div style="background: #0284c7; color: #ffffff; padding: 20px 24px;">
          <h2 style="margin: 0; font-size: 18px;">LABORATORIO CLÍNICO BIOSALUD HUEHUETENANGO</h2>
          <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.92;">Informe Oficial de Resultados Clínicos</p>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6;">${safeMessage}</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 18px 0; font-size: 13px;">
            <p style="margin: 0 0 6px;"><strong>Paciente:</strong> ${patientName || 'No especificado'}</p>
            <p style="margin: 0;"><strong>N° de Orden:</strong> ${orderNumber || '-'}</p>
          </div>
          <p style="margin: 16px 0 0; font-size: 12.5px; color: #475569;">
            Encontrará su informe clínico completo adjunto a este correo en formato PDF.
          </p>
        </div>
        <div style="background: #f1f5f9; padding: 14px 24px; font-size: 11.5px; color: #64748b; text-align: center;">
          Manzana G, Casa 24 Residenciales Valle del Quetzal Km. 28 zona 0, San Juan Sacatepéquez, Guatemala<br/>
          TEL: 4240-7376 • e-mail: ${gmailUser}
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from: `"${senderName}" <${gmailUser}>`,
      to: String(to).trim(),
      subject: subject || `Informe de Resultados - Orden ${orderNumber || ''} | BioSalud`,
      text: message || `Adjunto encontrará el informe de resultados clínicos de la orden ${orderNumber || ''}.`,
      html: htmlBody,
      attachments: [
        {
          filename: filename || `Informe_Clinico_${orderNumber || 'BioSalud'}.pdf`,
          content: Buffer.from(pdfBase64, 'base64'),
          contentType: 'application/pdf',
        },
      ],
    });

    return new Response(
      JSON.stringify({ success: true, messageId: info.messageId }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: err?.message || 'Error inesperado al enviar el correo desde Gmail.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
