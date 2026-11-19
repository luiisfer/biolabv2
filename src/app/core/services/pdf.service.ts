import { Injectable, inject } from '@angular/core';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { Order, LaboratorySettings } from '../models';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class PdfService {
  private supabase = inject(SupabaseService);

  /**
   * Obtener configuración actual del laboratorio para encabezados
   */
  async getLabSettings(): Promise<LaboratorySettings | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('laboratory_settings')
        .select('*')
        .limit(1)
        .single();

      if (error || !data) return null;
      return data as LaboratorySettings;
    } catch {
      return null;
    }
  }

  /**
   * Generar Comprobante de Ingreso de Orden Clínica
   */
  async generateOrderReceiptPdf(order: Order, labSettings?: LaboratorySettings | null): Promise<jsPDF> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter' // 215.9 x 279.4 mm
    });

    const settings = labSettings || (await this.getLabSettings()) || {
      lab_name: 'Laboratorio Clínico BioLab',
      lab_slogan: 'Precisión y Confianza en Diagnóstico Clínico',
      tax_id: '12345678-9',
      address: 'Ciudad de Guatemala, Guatemala',
      phone: '+502 2345-6789',
      email: 'contacto@biolabclinico.com',
      website: 'https://biolabclinico.com',
      currency_symbol: 'Q',
      result_footer_text: 'Conserve este comprobante para consultar y retirar sus resultados.',
      order_prefix: 'ORD-',
      patient_prefix: 'PAC-',
      study_prefix: 'EST-',
      profile_prefix: 'PERF-'
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 14;

    // =========================================================================
    // 1. ENCABEZADO INSTITUCIONAL
    // =========================================================================
    // Barra superior decorativa
    doc.setFillColor(2, 132, 199); // Azul médico #0284c7
    doc.rect(0, 0, pageWidth, 6, 'F');

    // Nombre y eslogan del laboratorio
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42); // #0f172a
    doc.text(settings.lab_name, margin, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139); // #64748b
    if (settings.lab_slogan) {
      doc.text(settings.lab_slogan, margin, 23);
    }
    doc.text(`NIT: ${settings.tax_id || 'C/F'}  |  Tel: ${settings.phone || ''}  |  Email: ${settings.email || ''}`, margin, 27.5);
    doc.text(`Dirección: ${settings.address || ''}`, margin, 32);

    // Caja de Número de Orden (Derecha)
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.5);
    doc.setFillColor(240, 249, 255); // #f0f9ff
    doc.roundedRect(pageWidth - margin - 58, 12, 58, 22, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(2, 132, 199);
    doc.text('COMPROBANTE DE INGRESO', pageWidth - margin - 29, 17, { align: 'center' });

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(order.order_number, pageWidth - margin - 29, 24, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const orderDate = order.created_at ? new Date(order.created_at).toLocaleString('es-GT') : new Date().toLocaleString('es-GT');
    doc.text(`Fecha: ${orderDate}`, pageWidth - margin - 29, 30, { align: 'center' });

    // Línea divisoria
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, 36, pageWidth - margin, 36);

    // =========================================================================
    // 2. DATOS DEL PACIENTE
    // =========================================================================
    doc.setFillColor(248, 250, 252); // #f8fafc
    doc.roundedRect(margin, 39, pageWidth - (margin * 2), 26, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, 39, pageWidth - (margin * 2), 26, 2, 2, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(2, 132, 199);
    doc.text('INFORMACIÓN DEL PACIENTE', margin + 4, 44);

    const patient = order.patient;
    const pFullName = patient ? `${patient.last_names}, ${patient.first_names}` : 'No especificado';
    const pCode = patient?.code || 'N/A';
    const pAge = patient?.age ? `${patient.age} años` : (patient?.birth_date || 'N/A');
    const pGender = patient?.gender === 'M' ? 'Masculino' : (patient?.gender === 'F' ? 'Femenino' : 'N/A');
    const pDoc = patient?.identification_document || 'Sin DPI';
    const pPhone = patient?.phone || 'No registrado';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);

    // Fila 1 de datos del paciente
    doc.text('Paciente:', margin + 4, 50);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(pFullName, margin + 18, 50);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Código:', margin + 105, 50);
    doc.setFont('helvetica', 'bold');
    doc.text(pCode, margin + 118, 50);

    doc.setFont('helvetica', 'normal');
    doc.text('Edad:', margin + 145, 50);
    doc.setFont('helvetica', 'bold');
    doc.text(pAge, margin + 155, 50);

    // Fila 2 de datos del paciente
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Sexo:', margin + 4, 56);
    doc.setFont('helvetica', 'bold');
    doc.text(pGender, margin + 18, 56);

    doc.setFont('helvetica', 'normal');
    doc.text('DPI/Doc:', margin + 55, 56);
    doc.setFont('helvetica', 'bold');
    doc.text(pDoc, margin + 70, 56);

    doc.setFont('helvetica', 'normal');
    doc.text('Teléfono:', margin + 105, 56);
    doc.setFont('helvetica', 'bold');
    doc.text(pPhone, margin + 120, 56);

    doc.setFont('helvetica', 'normal');
    doc.text('Atendido por:', margin + 4, 61.5);
    doc.setFont('helvetica', 'bold');
    doc.text(order.creator?.full_name || 'Recepción', margin + 25, 61.5);

    // =========================================================================
    // 3. TABLA DE CONCEPTOS FACTURADOS (order_items)
    // =========================================================================
    const itemsTableData = (order.items || []).map((it, idx) => [
      (idx + 1).toString(),
      it.item_type === 'PROFILE' ? `[PAQUETE] ${it.item_name}` : it.item_name,
      it.item_type === 'PROFILE' ? 'Perfil Clínico' : 'Estudio Individual',
      `Q${Number(it.charged_price).toFixed(2)}`,
      `Q${Number(it.discount || 0).toFixed(2)}`,
      `Q${Number(it.total).toFixed(2)}`
    ]);

    autoTable(doc, {
      startY: 68,
      margin: { left: margin, right: margin },
      head: [['#', 'Concepto Solicitado', 'Tipo', 'Precio Base', 'Descuento', 'Subtotal']],
      body: itemsTableData,
      theme: 'grid',
      headStyles: {
        fillColor: [2, 132, 199],
        textColor: 255,
        fontSize: 8,
        fontStyle: 'bold',
        halign: 'left'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 'auto', fontStyle: 'bold' },
        2: { cellWidth: 32 },
        3: { cellWidth: 24, halign: 'right' },
        4: { cellWidth: 24, halign: 'right' },
        5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' }
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 4;

    // =========================================================================
    // 4. TOTALES FINANCIEROS Y SALDOS
    // =========================================================================
    const totalsBoxWidth = 80;
    const totalsBoxX = pageWidth - margin - totalsBoxWidth;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(totalsBoxX, finalY, totalsBoxWidth, 34, 2, 2, 'FD');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);

    // Subtotal
    doc.text('Subtotal:', totalsBoxX + 6, finalY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Q${Number(order.subtotal || 0).toFixed(2)}`, totalsBoxX + totalsBoxWidth - 6, finalY + 6, { align: 'right' });

    // Descuento
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Descuentos autorizados:', totalsBoxX + 6, finalY + 12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text(`-Q${Number(order.discount || 0).toFixed(2)}`, totalsBoxX + totalsBoxWidth - 6, finalY + 12, { align: 'right' });

    // Total General
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('TOTAL A PAGAR:', totalsBoxX + 6, finalY + 18);
    doc.setFontSize(10);
    doc.setTextColor(2, 132, 199);
    doc.text(`Q${Number(order.total || 0).toFixed(2)}`, totalsBoxX + totalsBoxWidth - 6, finalY + 18, { align: 'right' });

    // Abono Inicial
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Total Pagado / Abonado:', totalsBoxX + 6, finalY + 24);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(4, 120, 87);
    doc.text(`Q${Number(order.amount_paid || 0).toFixed(2)}`, totalsBoxX + totalsBoxWidth - 6, finalY + 24, { align: 'right' });

    // Saldo Pendiente
    doc.setFont('helvetica', 'bold');
    doc.text('SALDO PENDIENTE:', totalsBoxX + 6, finalY + 30);
    const balanceDue = Number(order.balance_due || 0);
    doc.setTextColor(balanceDue > 0 ? 185 : 4, balanceDue > 0 ? 28 : 120, balanceDue > 0 ? 28 : 87);
    doc.text(`Q${balanceDue.toFixed(2)}`, totalsBoxX + totalsBoxWidth - 6, finalY + 30, { align: 'right' });

    // =========================================================================
    // 5. CÓDIGO QR Y POLÍTICAS DE ENTREGA (Izquierda)
    // =========================================================================
    try {
      const qrDataUrl = await QRCode.toDataURL(
        `BioLab|Order:${order.order_number}|Paciente:${pFullName}|Total:Q${order.total}|Saldo:Q${order.balance_due}`,
        { width: 90, margin: 1 }
      );
      doc.addImage(qrDataUrl, 'PNG', margin + 2, finalY, 32, 32);
    } catch (qrErr) {
      console.warn('No se pudo generar QR para comprobante:', qrErr);
    }

    const noticeX = margin + 38;
    const noticeWidth = totalsBoxX - noticeX - 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('Estado de Pago:', noticeX, finalY + 6);
    doc.setTextColor(order.payment_status === 'PAGADO' ? 4 : 180, order.payment_status === 'PAGADO' ? 120 : 83, order.payment_status === 'PAGADO' ? 87 : 9);
    doc.text(order.payment_status, noticeX + 25, finalY + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Instrucciones importantes:', noticeX, finalY + 12);
    doc.text('1. Presente este comprobante al momento de consultar sus resultados.', noticeX, finalY + 16);
    doc.text('2. Las muestras son procesadas bajo estrictos controles de calidad.', noticeX, finalY + 20);
    doc.text('3. Si mantiene saldo pendiente, deberá cancelarlo al recibir sus informes.', noticeX, finalY + 24);

    // =========================================================================
    // 6. ESTUDIOS CLÍNICOS REALES EN PROCESO (order_tests)
    // =========================================================================
    const testsY = finalY + 38;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(2, 132, 199);
    doc.text('PRUEBAS ANALÍTICAS PROGRAMADAS EN LABORATORIO:', margin, testsY);

    const testNames = (order.tests || [])
      .map(t => `${t.study?.name || 'Estudio'} (${t.study?.sample_type || 'Muestra'})`)
      .join('  •  ');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const splitTests = doc.splitTextToSize(testNames || 'Pruebas clínicas de la orden', pageWidth - (margin * 2));
    doc.text(splitTests, margin, testsY + 4);

    // =========================================================================
    // 7. PIE DE PÁGINA
    // =========================================================================
    const footerY = 270;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184); // #94a3b8
    doc.text(settings.result_footer_text || '', margin, footerY);
    doc.text(`BioLab Clínico v1.0  |  Generado el ${new Date().toLocaleString('es-GT')}`, pageWidth - margin, footerY, { align: 'right' });

    return doc;
  }
}
