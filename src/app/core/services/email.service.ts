import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ResultService } from './result.service';
import { PdfService } from './pdf.service';

export interface SendClinicalReportEmailParams {
  orderId: string;
  to: string;
  subject: string;
  message: string;
  patientId?: string;
  saveEmailToPatient?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class EmailService {
  private supabase = inject(SupabaseService);
  private resultService = inject(ResultService);
  private pdfService = inject(PdfService);

  /**
   * Genera el PDF oficial de resultados clínicos y lo envía adjunto por correo
   * mediante la Edge Function `send-clinical-report` conectada a Gmail.
   */
  async sendClinicalReportEmail(params: SendClinicalReportEmailParams): Promise<{
    success: boolean;
    notConfigured?: boolean;
    error?: string;
  }> {
    try {
      // 1. Obtener datos completos de la orden y resultados con sus valores de referencia
      const reportData = await this.resultService.getOrderResultsForReport(params.orderId);
      if (!reportData.order) {
        return {
          success: false,
          error: reportData.error || 'No se pudo recuperar la información clínica de la orden.'
        };
      }

      // 2. Generar el documento PDF institucional con logo, fondo y firma
      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );

      const dataUri = doc.output('datauristring');
      const pdfBase64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
      const orderNumber = reportData.order.order_number || 'BioSalud';
      const filename = `Informe_Clinico_${orderNumber}.pdf`;
      const patient = reportData.order.patient;
      const patientName = patient ? `${patient.first_names} ${patient.last_names}` : 'Paciente';

      // 3. Opcionalmente guardar/actualizar el correo en la ficha del paciente
      const primaryEmail = params.to.split(',')[0]?.trim();
      if (params.saveEmailToPatient && params.patientId && primaryEmail) {
        await this.supabase.client
          .from('patients')
          .update({ email: primaryEmail, updated_at: new Date().toISOString() })
          .eq('id', params.patientId);
      }

      // 4. Invocar Supabase Edge Function para envío directo desde Gmail
      const { data, error } = await this.supabase.client.functions.invoke('send-clinical-report', {
        body: {
          to: params.to.trim(),
          subject: params.subject.trim(),
          message: params.message.trim(),
          patientName,
          orderNumber,
          pdfBase64,
          filename
        }
      });

      if (error) {
        const msg = error.message || '';
        const isNotDeployed =
          msg.includes('Failed to send a request to the Edge Function') ||
          msg.includes('FunctionsFetchError') ||
          msg.includes('404');

        return {
          success: false,
          notConfigured: isNotDeployed,
          error: isNotDeployed
            ? 'La función de envío (send-clinical-report) aún no ha sido desplegada o configurada con Gmail en Supabase.'
            : msg
        };
      }

      if (!data?.success) {
        return {
          success: false,
          notConfigured: data?.code === 'GMAIL_NOT_CONFIGURED',
          error: data?.error || 'No fue posible enviar el correo electrónico.'
        };
      }

      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Error inesperado al preparar y enviar el informe PDF.'
      };
    }
  }

  /**
   * Respaldo rápido: descarga el PDF localmente y abre la ventana de redacción de Gmail Web
   * con destinatario, asunto y cuerpo prellenados.
   */
  async downloadAndOpenGmailCompose(params: {
    orderId: string;
    to: string;
    subject: string;
    message: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const reportData = await this.resultService.getOrderResultsForReport(params.orderId);
      if (!reportData.order) {
        return { success: false, error: 'No se pudo recuperar la orden.' };
      }

      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );

      const orderNumber = reportData.order.order_number || 'BioSalud';
      doc.save(`Informe_Clinico_${orderNumber}.pdf`);

      const gmailUrl =
        `https://mail.google.com/mail/?view=cm&fs=1` +
        `&to=${encodeURIComponent(params.to.trim())}` +
        `&su=${encodeURIComponent(params.subject.trim())}` +
        `&body=${encodeURIComponent(params.message.trim() + '\n\n(Adjunte el archivo Informe_Clinico_' + orderNumber + '.pdf recién descargado)')}`;

      window.open(gmailUrl, '_blank');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al abrir Gmail Web.' };
    }
  }
}
