import { Injectable, inject } from '@angular/core';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { Order, Payment, LaboratorySettings, UserProfile } from '../models';
import { SupabaseService } from './supabase.service';
import { FinancialReportData, AnalyticalReportData } from './report.service';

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

  /**
   * Generar Comprobante Oficial de Pago / Recibo de Caja Individual
   */
  async generatePaymentVoucherPdf(payment: Payment, labSettings?: LaboratorySettings | null): Promise<jsPDF> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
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
      result_footer_text: 'Este documento constituye comprobante oficial de pago.',
      order_prefix: 'ORD-',
      patient_prefix: 'PAC-',
      study_prefix: 'EST-',
      profile_prefix: 'PERF-'
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 18;

    // Barra superior médica
    doc.setFillColor(2, 132, 199);
    doc.rect(0, 0, pageWidth, 6, 'F');

    // Encabezado
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.lab_name, margin, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    if (settings.lab_slogan) {
      doc.text(settings.lab_slogan, margin, 23);
    }
    doc.text(`NIT: ${settings.tax_id || 'C/F'}  |  Tel: ${settings.phone || ''}  |  Email: ${settings.email || ''}`, margin, 27.5);
    doc.text(`Dirección: ${settings.address || ''}`, margin, 32);

    // Caja de Número de Recibo de Caja
    const receiptBoxWidth = 64;
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.5);
    doc.setFillColor(240, 249, 255);
    doc.roundedRect(pageWidth - margin - receiptBoxWidth, 12, receiptBoxWidth, 24, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(2, 132, 199);
    doc.text('RECIBO DE CAJA', pageWidth - margin - (receiptBoxWidth / 2), 17, { align: 'center' });

    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    const receiptNum = `REC-${(payment.id || '').substring(0, 8).toUpperCase()}`;
    doc.text(receiptNum, pageWidth - margin - (receiptBoxWidth / 2), 23, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const payDate = payment.payment_date ? new Date(payment.payment_date).toLocaleString('es-GT') : new Date().toLocaleString('es-GT');
    doc.text(`Fecha: ${payDate}`, pageWidth - margin - (receiptBoxWidth / 2), 29.5, { align: 'center' });

    // Línea divisoria
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, 38, pageWidth - margin, 38);

    // =========================================================================
    // INFORMACIÓN DEL PACIENTE Y ORDEN
    // =========================================================================
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, 42, pageWidth - (margin * 2), 28, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, 42, pageWidth - (margin * 2), 28, 2, 2, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(2, 132, 199);
    doc.text('DATOS DE LA TRANSACCIÓN', margin + 4, 48);

    const patient = payment.patient;
    const pFullName = patient ? `${patient.last_names}, ${patient.first_names}` : 'No especificado';
    const orderNum = payment.order?.order_number || 'N/A';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);

    doc.text('Recibido de:', margin + 4, 55);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(pFullName, margin + 26, 55);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Código Paciente:', margin + 115, 55);
    doc.setFont('helvetica', 'bold');
    doc.text(patient?.code || 'N/A', margin + 142, 55);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Orden Clínica:', margin + 4, 63);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(2, 132, 199);
    doc.text(orderNum, margin + 26, 63);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Cajero / Receptor:', margin + 115, 63);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(payment.receiver?.full_name || 'Recepción', margin + 142, 63);

    // =========================================================================
    // CUADRO DESTACADO: MONTO RECIBIDO
    // =========================================================================
    const amountBoxY = 76;
    doc.setFillColor(236, 253, 245); // #ecfdf5 verde menta
    doc.setDrawColor(16, 185, 129); // #10b981
    doc.roundedRect(margin, amountBoxY, pageWidth - (margin * 2), 22, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(4, 120, 87);
    doc.text('CANTIDAD RECIBIDA:', margin + 6, amountBoxY + 8);

    doc.setFontSize(16);
    doc.text(`Q${Number(payment.amount || 0).toFixed(2)}`, pageWidth - margin - 6, amountBoxY + 14, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(6, 95, 70);
    const methodDesc = payment.payment_method + (payment.reference_code ? ` (Ref/Doc: ${payment.reference_code})` : '');
    doc.text(`Forma de pago: ${methodDesc}`, margin + 6, amountBoxY + 15);

    // =========================================================================
    // ESTADO DE CUENTA DE LA ORDEN
    // =========================================================================
    if (payment.order) {
      const order = payment.order;
      const accountBoxY = 104;

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, accountBoxY, pageWidth - (margin * 2), 32, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('ESTADO DE CUENTA DE LA ORDEN', margin + 6, accountBoxY + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);

      doc.text('Total General de la Orden:', margin + 6, accountBoxY + 14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`Q${Number(order.total || 0).toFixed(2)}`, margin + 60, accountBoxY + 14);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Total Pagos Realizados:', margin + 6, accountBoxY + 20);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(4, 120, 87);
      doc.text(`Q${Number(order.amount_paid || 0).toFixed(2)}`, margin + 60, accountBoxY + 20);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('SALDO PENDIENTE ACTUAL:', margin + 6, accountBoxY + 26);
      doc.setFont('helvetica', 'bold');
      const bal = Number(order.balance_due || 0);
      doc.setTextColor(bal > 0 ? 185 : 4, bal > 0 ? 28 : 120, bal > 0 ? 28 : 87);
      doc.text(`Q${bal.toFixed(2)}`, margin + 60, accountBoxY + 26);

      // Estado de pago badge
      doc.setFontSize(9);
      doc.text(`ESTADO: ${order.payment_status}`, pageWidth - margin - 8, accountBoxY + 20, { align: 'right' });
    }

    // =========================================================================
    // OBSERVACIONES / NOTAS
    // =========================================================================
    if (payment.notes) {
      const notesY = 142;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('OBSERVACIONES:', margin, notesY);
      doc.setFont('helvetica', 'normal');
      doc.text(payment.notes, margin, notesY + 5);
    }

    // =========================================================================
    // CÓDIGO QR Y FIRMAS
    // =========================================================================
    const qrY = 158;
    try {
      const qrDataUrl = await QRCode.toDataURL(
        `BioLab|Pago:${receiptNum}|Orden:${orderNum}|Paciente:${pFullName}|Monto:Q${payment.amount}|Fecha:${payDate}`,
        { width: 85, margin: 1 }
      );
      doc.addImage(qrDataUrl, 'PNG', margin, qrY, 28, 28);
    } catch {
      // Ignorar fallo de QR
    }

    // Líneas de firma
    const signX = pageWidth - margin - 60;
    doc.setDrawColor(148, 163, 184);
    doc.line(signX, qrY + 20, signX + 55, qrY + 20);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Firma y Sello de Caja', signX + 27.5, qrY + 24, { align: 'center' });
    doc.text(payment.receiver?.full_name || 'Cajero', signX + 27.5, qrY + 28, { align: 'center' });

    // Pie de página
    const footerY = 270;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(settings.result_footer_text || '', margin, footerY);
    doc.text(`BioLab Clínico  |  Impreso el ${new Date().toLocaleString('es-GT')}`, pageWidth - margin, footerY, { align: 'right' });

    return doc;
  }

  /**
   * Generar Informe Oficial de Resultados Clínicos (Clinical Laboratory Report)
   */
  async generateClinicalReportPdf(
    order: Order,
    testsWithResults: any[],
    validatorUser?: UserProfile | null,
    labSettings?: LaboratorySettings | null
  ): Promise<jsPDF> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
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
      result_footer_text: 'Los valores de referencia son de carácter orientativo. Todo resultado debe ser correlacionado clínicamente por el médico tratante.',
      order_prefix: 'ORD-',
      patient_prefix: 'PAC-',
      study_prefix: 'EST-',
      profile_prefix: 'PERF-'
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;

    // =========================================================================
    // 1. ENCABEZADO INSTITUCIONAL
    // =========================================================================
    doc.setFillColor(2, 132, 199);
    doc.rect(0, 0, pageWidth, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.lab_name, margin, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    if (settings.lab_slogan) {
      doc.text(settings.lab_slogan, margin, 23);
    }
    doc.text(`NIT: ${settings.tax_id || 'C/F'}  |  Tel: ${settings.phone || ''}  |  Email: ${settings.email || ''}`, margin, 27.5);
    doc.text(`Dirección: ${settings.address || ''}`, margin, 32);

    // Caja de Título de Informe y Orden
    const headerBoxWidth = 62;
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.5);
    doc.setFillColor(240, 249, 255);
    doc.roundedRect(pageWidth - margin - headerBoxWidth, 12, headerBoxWidth, 23, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(2, 132, 199);
    doc.text('INFORME DE RESULTADOS', pageWidth - margin - (headerBoxWidth / 2), 17, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(order.order_number, pageWidth - margin - (headerBoxWidth / 2), 23.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const issueDate = new Date().toLocaleString('es-GT');
    doc.text(`Emisión: ${issueDate}`, pageWidth - margin - (headerBoxWidth / 2), 29.5, { align: 'center' });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, 36.5, pageWidth - margin, 36.5);

    // =========================================================================
    // 2. FICHA RESUMEN DEL PACIENTE
    // =========================================================================
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, 39, pageWidth - (margin * 2), 24, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, 39, pageWidth - (margin * 2), 24, 2, 2, 'D');

    const patient = order.patient;
    const pFullName = patient ? `${patient.last_names}, ${patient.first_names}` : 'No especificado';
    const pCode = patient?.code || 'N/A';
    const pAge = patient?.age ? `${patient.age} años` : (patient?.birth_date ? `${patient.birth_date}` : 'N/A');
    const pGender = patient?.gender === 'M' ? 'Masculino' : (patient?.gender === 'F' ? 'Femenino' : 'N/A');
    const pDoc = patient?.identification_document || 'Sin DPI';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);

    // Fila 1
    doc.text('Paciente:', margin + 4, 45);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(pFullName, margin + 20, 45);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Código:', margin + 115, 45);
    doc.setFont('helvetica', 'bold');
    doc.text(pCode, margin + 128, 45);

    doc.setFont('helvetica', 'normal');
    doc.text('Edad:', margin + 155, 45);
    doc.setFont('helvetica', 'bold');
    doc.text(pAge, margin + 165, 45);

    // Fila 2
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Sexo:', margin + 4, 52);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(pGender, margin + 20, 52);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('DPI/Doc:', margin + 65, 52);
    doc.setFont('helvetica', 'bold');
    doc.text(pDoc, margin + 80, 52);

    doc.setFont('helvetica', 'normal');
    doc.text('Fecha Toma:', margin + 115, 52);
    doc.setFont('helvetica', 'bold');
    const intakeDate = order.created_at ? new Date(order.created_at).toLocaleDateString('es-GT') : issueDate;
    doc.text(intakeDate, margin + 135, 52);

    // Fila 3
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Médico / Clínica:', margin + 4, 58.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Particular / Consulta Externa', margin + 28, 58.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Estado Orden:', margin + 115, 58.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(order.test_status === 'VALIDADO' ? 4 : 2, order.test_status === 'VALIDADO' ? 120 : 132, order.test_status === 'VALIDADO' ? 87 : 199);
    doc.text(order.test_status, margin + 138, 58.5);

    // =========================================================================
    // 3. RESULTADOS POR ESTUDIO CLÍNICO
    // =========================================================================
    let currentY = 67;

    for (const test of testsWithResults) {
      const studyName = test.study?.name || 'Estudio Clínico';
      const sampleType = test.study?.sample_type || 'Muestra biológica';
      const latestResult = test.results?.find((r: any) => r.is_latest) || test.results?.[0];
      const resultValues = latestResult?.values || [];

      // Verificar si cabe en la página actual
      if (currentY > pageHeight - 65) {
        doc.addPage();
        currentY = 20;
      }

      // Franja de título del estudio
      doc.setFillColor(240, 249, 255);
      doc.setDrawColor(186, 230, 253);
      doc.roundedRect(margin, currentY, pageWidth - (margin * 2), 8, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(2, 132, 199);
      doc.text(studyName.toUpperCase(), margin + 3, currentY + 5.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Muestra: ${sampleType}`, pageWidth - margin - 3, currentY + 5.5, { align: 'right' });

      currentY += 10;

      // Filas para la tabla
      const tableData = resultValues.map((rv: any) => {
        const paramName = rv.parameter?.name || 'Parámetro';
        const unit = rv.parameter?.unit || rv.reference_range?.unit || '--';

        // Determinar resultado obtenido
        let resultStr = '--';
        if (rv.numeric_value !== null && rv.numeric_value !== undefined) {
          resultStr = Number(rv.numeric_value).toFixed(2);
        } else if (rv.qualitative_value) {
          resultStr = rv.qualitative_value;
        } else if (rv.text_value) {
          resultStr = rv.text_value;
        }

        // Determinar rango de referencia formateado
        let refRangeStr = 'No aplica';
        if (rv.reference_range) {
          const rr = rv.reference_range;
          if (rr.min_value !== null && rr.min_value !== undefined && rr.max_value !== null && rr.max_value !== undefined) {
            refRangeStr = `${Number(rr.min_value).toFixed(2)} - ${Number(rr.max_value).toFixed(2)}`;
          } else if (rr.expected_text) {
            refRangeStr = rr.expected_text;
          }
        }

        // Indicador
        let indicatorTag = 'NORMAL';
        if (rv.indicator === 'CRITICO') indicatorTag = 'CRÍTICO *';
        else if (rv.indicator === 'ALTO') indicatorTag = 'ALTO (H)';
        else if (rv.indicator === 'BAJO') indicatorTag = 'BAJO (L)';
        else if (rv.indicator === 'NO_APLICA') indicatorTag = '--';

        return [paramName, resultStr, unit, refRangeStr, indicatorTag];
      });

      if (tableData.length === 0) {
        tableData.push(['Análisis en proceso de laboratorio', 'Pendiente', '--', '--', '--']);
      }

      autoTable(doc, {
        startY: currentY,
        margin: { left: margin, right: margin },
        head: [['Parámetro / Analito', 'Resultado', 'Unidades', 'Valores de Referencia', 'Alerta']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontSize: 7.5,
          fontStyle: 'bold'
        },
        columnStyles: {
          0: { cellWidth: 55, fontStyle: 'bold' },
          1: { cellWidth: 32, fontStyle: 'bold', halign: 'center' },
          2: { cellWidth: 26, halign: 'center' },
          3: { cellWidth: 42, halign: 'center' },
          4: { cellWidth: 32, halign: 'center', fontStyle: 'bold' }
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [30, 41, 59]
        },
        didParseCell: (data) => {
          // Destacar en rojo o amarillo si la celda es indicador fuera de rango
          if (data.section === 'body' && data.column.index === 4) {
            const val = String(data.cell.raw);
            if (val.includes('CRÍTICO')) {
              data.cell.styles.textColor = [220, 38, 38]; // rojo intenso
            } else if (val.includes('ALTO') || val.includes('BAJO')) {
              data.cell.styles.textColor = [217, 119, 6]; // ámbar
            } else if (val === 'NORMAL') {
              data.cell.styles.textColor = [22, 163, 74]; // verde
            }
          }
          if (data.section === 'body' && data.column.index === 1) {
            data.cell.styles.fontSize = 8.5;
          }
        }
      });

      currentY = (doc as any).lastAutoTable.finalY + 3;

      // Notas técnicas u observaciones si existen
      if (latestResult?.technician_notes || latestResult?.validation_notes) {
        const notes = [
          latestResult.technician_notes ? `Obs: ${latestResult.technician_notes}` : '',
          latestResult.validation_notes ? `Validación: ${latestResult.validation_notes}` : ''
        ].filter(Boolean).join(' | ');

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(notes, margin + 2, currentY + 2);
        currentY += 6;
      }

      currentY += 4;
    }

    // =========================================================================
    // 4. FIRMA FACULTATIVA Y VALIDACIÓN
    // =========================================================================
    if (currentY > pageHeight - 50) {
      doc.addPage();
      currentY = 20;
    }

    const valBoxY = pageHeight - 48;

    // Código QR de autenticación
    try {
      const qrDataUrl = await QRCode.toDataURL(
        `BioLab|Informe:${order.order_number}|Paciente:${pFullName}|Validador:${validatorUser?.full_name || 'Quimico Biologo'}|Fecha:${issueDate}`,
        { width: 85, margin: 1 }
      );
      doc.addImage(qrDataUrl, 'PNG', margin, valBoxY - 2, 26, 26);
    } catch {
      // Ignorar QR si falla
    }

    // Datos del validador / facultativo
    const signBoxX = pageWidth - margin - 75;
    doc.setDrawColor(148, 163, 184);
    doc.line(signXBox(signBoxX), valBoxY + 14, signBoxX + 70, valBoxY + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const validatorName = validatorUser?.full_name || 'Lic. Química Bióloga / Director Técnico';
    doc.text(validatorName, signBoxX + 35, valBoxY + 18, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const colegiado = validatorUser?.license_number ? `Colegiado Activo No. ${validatorUser.license_number}` : 'Firma y Sello de Validación Clínica';
    doc.text(colegiado, signBoxX + 35, valBoxY + 22, { align: 'center' });
    doc.text('Departamento de Diagnóstico Clínico', signBoxX + 35, valBoxY + 25.5, { align: 'center' });

    // Pie de página institucional
    const footerY = pageHeight - 10;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, footerY - 2, pageWidth - margin, footerY - 2);

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(settings.result_footer_text || '', margin, footerY + 2);
    doc.text(`BioLab Clínico  |  Página 1 de 1`, pageWidth - margin, footerY + 2, { align: 'right' });

    function signXBox(x: number) { return x; }

    return doc;
  }

  /**
   * Generar Informe Financiero y Balance Operativo en PDF
   */
  async generateFinancialReportPdf(data: FinancialReportData, labSettings?: LaboratorySettings | null): Promise<jsPDF> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const settings = labSettings || (await this.getLabSettings()) || {
      lab_name: 'Laboratorio Clínico BioLab',
      lab_slogan: 'Precisión y Confianza en Diagnóstico Clínico',
      tax_id: '12345678-9',
      address: 'Ciudad de Guatemala, Guatemala',
      phone: '+502 2345-6789',
      email: 'contacto@biolabclinico.com',
      website: 'https://biolabclinico.com',
      currency_symbol: 'Q'
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;

    // Encabezado institucional
    doc.setFillColor(2, 132, 199);
    doc.rect(margin, margin, 12, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text('BL', margin + 6, margin + 8.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.lab_name, margin + 16, margin + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(settings.lab_slogan || 'Control Financiero y Contable', margin + 16, margin + 10);
    doc.text(`NIT: ${settings.tax_id || 'C/F'}  |  Tel: ${settings.phone || ''}  |  ${settings.email || ''}`, margin + 16, margin + 14);

    // Caja título del reporte
    const headerBoxY = margin + 18;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, headerBoxY, pageWidth - (margin * 2), 16, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(2, 132, 199);
    doc.text('REPORTE FINANCIERO Y BALANCE DE CAJA', margin + 6, headerBoxY + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Período Auditado: Del ${data.startDate} al ${data.endDate}`, margin + 6, headerBoxY + 12);

    const nowStr = new Date().toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generado: ${nowStr}`, pageWidth - margin - 6, headerBoxY + 12, { align: 'right' });

    // Tarjetas resumen financiero (KPIs)
    const kpiY = headerBoxY + 20;
    const cardW = (pageWidth - (margin * 2) - 9) / 4;
    const cardH = 20;

    // 1. Ingresos
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(margin, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(5, 150, 105);
    doc.text('TOTAL INGRESOS', margin + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(4, 120, 87);
    doc.text(`Q${data.totalIncome.toFixed(2)}`, margin + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 2. Gastos
    const gX = margin + cardW + 3;
    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(254, 205, 211);
    doc.roundedRect(gX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(225, 29, 72);
    doc.text('TOTAL GASTOS', gX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(190, 18, 60);
    doc.text(`Q${data.totalExpenses.toFixed(2)}`, gX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 3. Utilidad Neta
    const uX = gX + cardW + 3;
    const isProfit = data.netProfit >= 0;
    doc.setFillColor(isProfit ? 240 : 254, isProfit ? 249 : 242, isProfit ? 255 : 242);
    doc.setDrawColor(isProfit ? 186 : 254, isProfit ? 230 : 202, isProfit ? 253 : 202);
    doc.roundedRect(uX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(isProfit ? 2 : 220, isProfit ? 132 : 38, isProfit ? 199 : 38);
    doc.text('UTILIDAD NETA', uX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(isProfit ? 3 : 185, isProfit ? 105 : 28, isProfit ? 161 : 28);
    doc.text(`Q${data.netProfit.toFixed(2)}`, uX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 4. Margen Operativo / Ticket Promedio
    const mX = uX + cardW + 3;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(mX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('MARGEN / TICKET', mX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${data.profitMargin.toFixed(1)}% / Q${data.averageTicket.toFixed(2)}`, mX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // Tabla 1: Desglose por Método de Pago
    const methodTableY = kpiY + cardH + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('1. Captación de Ingresos por Método de Pago', margin, methodTableY);

    const methodRows = [
      ['Efectivo en Caja', `Q${data.incomeByMethod.efectivo.toFixed(2)}`, `${data.totalIncome > 0 ? ((data.incomeByMethod.efectivo / data.totalIncome) * 100).toFixed(1) : 0}%`],
      ['Tarjeta (POS / Débito / Crédito)', `Q${data.incomeByMethod.tarjeta.toFixed(2)}`, `${data.totalIncome > 0 ? ((data.incomeByMethod.tarjeta / data.totalIncome) * 100).toFixed(1) : 0}%`],
      ['Transferencia Bancaria', `Q${data.incomeByMethod.transferencia.toFixed(2)}`, `${data.totalIncome > 0 ? ((data.incomeByMethod.transferencia / data.totalIncome) * 100).toFixed(1) : 0}%`],
      ['Otros Medios / Cheques', `Q${data.incomeByMethod.otros.toFixed(2)}`, `${data.totalIncome > 0 ? ((data.incomeByMethod.otros / data.totalIncome) * 100).toFixed(1) : 0}%`],
      ['TOTAL CONSOLIDADO', `Q${data.totalIncome.toFixed(2)}`, '100%']
    ];

    autoTable(doc, {
      startY: methodTableY + 2.5,
      margin: { left: margin, right: margin },
      head: [['Método de Pago', 'Monto Percibido', 'Participación']],
      body: methodRows,
      theme: 'grid',
      headStyles: {
        fillColor: [2, 132, 199],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 40, halign: 'right' },
        2: { cellWidth: 35, halign: 'center' }
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    // Tabla 2: Detalle Diario del Período
    const dailyTableY = (doc as any).lastAutoTable.finalY + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('2. Balance Diario de Operaciones', margin, dailyTableY);

    const dailyRows = data.dailyBreakdown.map(d => [
      d.date,
      `Q${d.income.toFixed(2)}`,
      `Q${d.expenses.toFixed(2)}`,
      `Q${d.netProfit.toFixed(2)}`,
      d.transactions.toString()
    ]);

    autoTable(doc, {
      startY: dailyTableY + 2.5,
      margin: { left: margin, right: margin },
      head: [['Fecha', 'Ingresos (Cobros)', 'Gastos Operativos', 'Balance Neto', 'Transacciones']],
      body: dailyRows,
      theme: 'grid',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 32, halign: 'center' },
        1: { cellWidth: 38, halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
        2: { cellWidth: 38, halign: 'right', textColor: [190, 18, 60] },
        3: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
        4: { cellWidth: 35, halign: 'center' }
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    // Pie de página institucional y firmas
    const finalPageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= finalPageCount; i++) {
      doc.setPage(i);
      const footerY = pageHeight - 12;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(margin, footerY - 2, pageWidth - margin, footerY - 2);

      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`${settings.lab_name} - Documento Oficial de Auditoría y Control Financiero`, margin, footerY + 3);
      doc.text(`Página ${i} de ${finalPageCount}`, pageWidth - margin, footerY + 3, { align: 'right' });
    }

    return doc;
  }

  /**
   * Generar Informe Analítico y de Rendimiento Clínico en PDF
   */
  async generateAnalyticalReportPdf(data: AnalyticalReportData, labSettings?: LaboratorySettings | null): Promise<jsPDF> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const settings = labSettings || (await this.getLabSettings()) || {
      lab_name: 'Laboratorio Clínico BioLab',
      lab_slogan: 'Precisión y Confianza en Diagnóstico Clínico',
      tax_id: '12345678-9',
      address: 'Ciudad de Guatemala, Guatemala',
      phone: '+502 2345-6789',
      email: 'contacto@biolabclinico.com',
      website: 'https://biolabclinico.com',
      currency_symbol: 'Q'
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;

    // Encabezado institucional
    doc.setFillColor(2, 132, 199);
    doc.rect(margin, margin, 12, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text('BL', margin + 6, margin + 8.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.lab_name, margin + 16, margin + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(settings.lab_slogan || 'Control Analítico y Epidemiológico', margin + 16, margin + 10);
    doc.text(`Departamento de Control de Calidad  |  Tel: ${settings.phone || ''}  |  ${settings.email || ''}`, margin + 16, margin + 14);

    // Título del reporte
    const headerBoxY = margin + 18;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, headerBoxY, pageWidth - (margin * 2), 16, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(2, 132, 199);
    doc.text('REPORTE ANALÍTICO Y DE PRODUCTIVIDAD CLÍNICA', margin + 6, headerBoxY + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Período de Análisis: Del ${data.startDate} al ${data.endDate}`, margin + 6, headerBoxY + 12);

    const nowStr = new Date().toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generado: ${nowStr}`, pageWidth - margin - 6, headerBoxY + 12, { align: 'right' });

    // Tarjetas resumen (KPIs)
    const kpiY = headerBoxY + 20;
    const cardW = (pageWidth - (margin * 2) - 9) / 4;
    const cardH = 20;

    // 1. Total Pruebas
    doc.setFillColor(240, 249, 255);
    doc.setDrawColor(186, 230, 253);
    doc.roundedRect(margin, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(2, 132, 199);
    doc.text('TOTAL PRUEBAS', margin + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(3, 105, 161);
    doc.text(`${data.totalTests}`, margin + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 2. Pruebas Validadas
    const vX = margin + cardW + 3;
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(vX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(5, 150, 105);
    doc.text('VALIDADAS', vX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(4, 120, 87);
    doc.text(`${data.validatedTests}`, vX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 3. Alertas Anormales
    const aX = vX + cardW + 3;
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(253, 230, 138);
    doc.roundedRect(aX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text('VALORES ANORMALES', aX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(180, 83, 9);
    doc.text(`${data.abnormalCount}`, aX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // 4. Resultados Críticos
    const cX = aX + cardW + 3;
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(254, 202, 202);
    doc.roundedRect(cX, kpiY, cardW, cardH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(220, 38, 38);
    doc.text('ALERTAS CRÍTICAS', cX + (cardW / 2), kpiY + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(185, 28, 28);
    doc.text(`${data.criticalCount}`, cX + (cardW / 2), kpiY + 13.5, { align: 'center' });

    // Tabla 1: Top Estudios Más Solicitados
    const topTableY = kpiY + cardH + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('1. Estudios Clínicos de Mayor Demanda (Top 10)', margin, topTableY);

    const studyRows = data.topStudies.map((s, idx) => [
      `${idx + 1}`,
      s.code,
      s.name,
      s.categoryName,
      `${s.orderCount}`,
      `${s.percentage}%`
    ]);

    autoTable(doc, {
      startY: topTableY + 2.5,
      margin: { left: margin, right: margin },
      head: [['#', 'Código', 'Nombre del Estudio', 'Área / Categoría', 'Pruebas', 'Demanda %']],
      body: studyRows.length > 0 ? studyRows : [['-', '-', 'No hay pruebas en el período', '-', '0', '0%']],
      theme: 'grid',
      headStyles: {
        fillColor: [2, 132, 199],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 24, fontStyle: 'bold' },
        2: { cellWidth: 'auto', fontStyle: 'bold' },
        3: { cellWidth: 35 },
        4: { cellWidth: 22, halign: 'center' },
        5: { cellWidth: 24, halign: 'center' }
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    // Tabla 2: Distribución por Área
    const catTableY = (doc as any).lastAutoTable.finalY + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('2. Carga Analítica por Área de Laboratorio', margin, catTableY);

    const catRows = data.categoryStats.map(c => [
      c.categoryName,
      `${c.count}`,
      `${c.percentage}%`
    ]);

    autoTable(doc, {
      startY: catTableY + 2.5,
      margin: { left: margin, right: margin },
      head: [['Área / Especialidad', 'Volumen de Pruebas', 'Participación']],
      body: catRows.length > 0 ? catRows : [['Sin datos', '0', '0%']],
      theme: 'grid',
      headStyles: {
        fillColor: [71, 85, 105],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 45, halign: 'center' },
        2: { cellWidth: 35, halign: 'center' }
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59]
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      }
    });

    // Pie de página institucional
    const finalPageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= finalPageCount; i++) {
      doc.setPage(i);
      const footerY = pageHeight - 12;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(margin, footerY - 2, pageWidth - margin, footerY - 2);

      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`${settings.lab_name} - Departamento de Estadística y Control Epidemiológico`, margin, footerY + 3);
      doc.text(`Página ${i} de ${finalPageCount}`, pageWidth - margin, footerY + 3, { align: 'right' });
    }

    return doc;
  }
}
