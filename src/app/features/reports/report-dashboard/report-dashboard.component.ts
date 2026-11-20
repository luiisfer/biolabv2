import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { ReportService, FinancialReportData, AnalyticalReportData } from '../../../core/services/report.service';
import { PdfService } from '../../../core/services/pdf.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AuditLog, AuditAction } from '../../../core/models/audit.model';
import { AuditDetailDialogComponent } from '../audit-detail-dialog/audit-detail-dialog.component';

@Component({
  selector: 'app-report-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatTabsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    MatDividerModule,
    MatTableModule,
    MatTooltipModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule
  ],
  templateUrl: './report-dashboard.component.html',
  styleUrls: ['./report-dashboard.component.scss']
})
export class ReportDashboardComponent implements OnInit {
  private fb = inject(FormBuilder);
  private reportService = inject(ReportService);
  private pdfService = inject(PdfService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  readonly supabase = inject(SupabaseService);

  // Formularios de filtros
  financialForm!: FormGroup;
  analyticalForm!: FormGroup;
  auditForm!: FormGroup;

  // Estados de carga
  readonly isFinancialLoading = signal<boolean>(false);
  readonly isAnalyticalLoading = signal<boolean>(false);
  readonly isAuditLoading = signal<boolean>(false);
  readonly isPdfGenerating = signal<boolean>(false);

  // Datos cargados
  readonly financialData = signal<FinancialReportData | null>(null);
  readonly analyticalData = signal<AnalyticalReportData | null>(null);
  readonly auditLogs = signal<AuditLog[]>([]);
  readonly totalAuditCount = signal<number>(0);

  // Columnas para tablas
  readonly dailyColumns = ['date', 'income', 'expenses', 'netProfit', 'transactions'];
  readonly topStudyColumns = ['rank', 'code', 'name', 'category', 'count', 'percentage'];
  readonly auditColumns = ['performed_at', 'user', 'action', 'table_name', 'record_id', 'actions'];

  ngOnInit(): void {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];

    this.financialForm = this.fb.group({
      startDate: [firstDay],
      endDate: [today]
    });

    this.analyticalForm = this.fb.group({
      startDate: [firstDay],
      endDate: [today]
    });

    this.auditForm = this.fb.group({
      action: ['ALL'],
      tableName: ['ALL'],
      startDate: [''],
      endDate: ['']
    });

    this.loadFinancialReport();
    this.loadAnalyticalReport();
    this.loadAuditLogs();
  }

  // =========================================================================
  // 1. REPORTE FINANCIERO
  // =========================================================================
  async loadFinancialReport(): Promise<void> {
    const { startDate, endDate } = this.financialForm.value;
    if (!startDate || !endDate) return;

    this.isFinancialLoading.set(true);
    try {
      const data = await this.reportService.getFinancialReportData(startDate, endDate);
      this.financialData.set(data);
    } catch (err: any) {
      this.snackBar.open(`Error generando reporte financiero: ${err.message || 'Error'}`, 'Cerrar', { duration: 4000 });
    } finally {
      this.isFinancialLoading.set(false);
    }
  }

  async downloadFinancialPdf(): Promise<void> {
    const data = this.financialData();
    if (!data) return;

    this.isPdfGenerating.set(true);
    try {
      const doc = await this.pdfService.generateFinancialReportPdf(data);
      const filename = `Reporte_Financiero_BioLab_${data.startDate}_a_${data.endDate}.pdf`;
      doc.save(filename);
      this.snackBar.open('Reporte Financiero PDF descargado exitosamente.', 'Cerrar', { duration: 3000 });
    } catch (err: any) {
      this.snackBar.open(`Error descargando PDF: ${err.message || 'Error'}`, 'Cerrar', { duration: 4000 });
    } finally {
      this.isPdfGenerating.set(false);
    }
  }

  exportFinancialCsv(): void {
    const data = this.financialData();
    if (!data) return;

    const headers = ['Fecha', 'Ingresos (Cobros Q)', 'Gastos Operativos (Q)', 'Balance Neto (Q)', 'Transacciones'];
    const rows = data.dailyBreakdown.map(d => [
      d.date,
      d.income.toFixed(2),
      d.expenses.toFixed(2),
      d.netProfit.toFixed(2),
      d.transactions
    ]);

    // Resumen adicional
    rows.push([]);
    rows.push(['RESUMEN DEL PERÍODO', '', '', '', '']);
    rows.push(['Total Ingresos (Q)', data.totalIncome.toFixed(2), '', '', '']);
    rows.push(['Total Gastos (Q)', data.totalExpenses.toFixed(2), '', '', '']);
    rows.push(['Utilidad Neta (Q)', data.netProfit.toFixed(2), '', '', '']);
    rows.push(['Margen Operativo', `${data.profitMargin.toFixed(1)}%`, '', '', '']);
    rows.push(['Ticket Promedio (Q)', data.averageTicket.toFixed(2), '', '', '']);

    const filename = `Reporte_Financiero_${data.startDate}_a_${data.endDate}`;
    this.reportService.exportToCsv(filename, headers, rows);
    this.snackBar.open('Archivo CSV de Excel exportado exitosamente.', 'Cerrar', { duration: 3000 });
  }

  // =========================================================================
  // 2. REPORTE ANALÍTICO
  // =========================================================================
  async loadAnalyticalReport(): Promise<void> {
    const { startDate, endDate } = this.analyticalForm.value;
    if (!startDate || !endDate) return;

    this.isAnalyticalLoading.set(true);
    try {
      const data = await this.reportService.getAnalyticalReportData(startDate, endDate);
      this.analyticalData.set(data);
    } catch (err: any) {
      this.snackBar.open(`Error generando reporte analítico: ${err.message || 'Error'}`, 'Cerrar', { duration: 4000 });
    } finally {
      this.isAnalyticalLoading.set(false);
    }
  }

  async downloadAnalyticalPdf(): Promise<void> {
    const data = this.analyticalData();
    if (!data) return;

    this.isPdfGenerating.set(true);
    try {
      const doc = await this.pdfService.generateAnalyticalReportPdf(data);
      const filename = `Reporte_Analitico_BioLab_${data.startDate}_a_${data.endDate}.pdf`;
      doc.save(filename);
      this.snackBar.open('Reporte Analítico PDF descargado exitosamente.', 'Cerrar', { duration: 3000 });
    } catch (err: any) {
      this.snackBar.open(`Error descargando PDF: ${err.message || 'Error'}`, 'Cerrar', { duration: 4000 });
    } finally {
      this.isPdfGenerating.set(false);
    }
  }

  exportAnalyticalCsv(): void {
    const data = this.analyticalData();
    if (!data) return;

    const headers = ['Posición', 'Código Estudio', 'Nombre del Estudio', 'Área / Especialidad', 'Pruebas Procesadas', 'Participación %'];
    const rows = data.topStudies.map((s, idx) => [
      idx + 1,
      s.code,
      s.name,
      s.categoryName,
      s.orderCount,
      `${s.percentage}%`
    ]);

    rows.push([]);
    rows.push(['RESUMEN DE PRODUCTIVIDAD', '', '', '', '', '']);
    rows.push(['Total Pruebas Procesadas', data.totalTests, '', '', '', '']);
    rows.push(['Total Pruebas Validadas', data.validatedTests, '', '', '', '']);
    rows.push(['Resultados Anormales', data.abnormalCount, '', '', '', '']);
    rows.push(['Alertas Críticas', data.criticalCount, '', '', '', '']);

    const filename = `Reporte_Analitico_${data.startDate}_a_${data.endDate}`;
    this.reportService.exportToCsv(filename, headers, rows);
    this.snackBar.open('Archivo CSV de Excel exportado exitosamente.', 'Cerrar', { duration: 3000 });
  }

  // =========================================================================
  // 3. BITÁCORA DE AUDITORÍA
  // =========================================================================
  async loadAuditLogs(): Promise<void> {
    this.isAuditLoading.set(true);
    try {
      const val = this.auditForm.value;
      const options: any = {
        limit: 100
      };

      if (val.action && val.action !== 'ALL') {
        options.action = val.action as AuditAction;
      }
      if (val.tableName && val.tableName !== 'ALL') {
        options.tableName = val.tableName;
      }
      if (val.startDate) {
        options.startDate = val.startDate;
      }
      if (val.endDate) {
        options.endDate = val.endDate;
      }

      const res = await this.reportService.getAuditLogs(options);
      this.auditLogs.set(res.data);
      this.totalAuditCount.set(res.count);
    } catch (err: any) {
      this.snackBar.open(`Error consultando bitácora: ${err.message || 'Error'}`, 'Cerrar', { duration: 4000 });
    } finally {
      this.isAuditLoading.set(false);
    }
  }

  openAuditDetail(log: AuditLog): void {
    this.dialog.open(AuditDetailDialogComponent, {
      width: '680px',
      data: log
    });
  }

  exportAuditCsv(): void {
    const logs = this.auditLogs();
    if (logs.length === 0) return;

    const headers = ['Fecha y Hora', 'Usuario', 'Rol', 'Acción', 'Tabla / Entidad', 'Registro ID'];
    const rows = logs.map(l => [
      l.performed_at,
      l.user?.full_name || 'Sistema / Trigger',
      l.user?.role || 'N/A',
      l.action,
      l.table_name,
      l.record_id
    ]);

    const filename = `Bitacora_Auditoria_BioLab_${new Date().toISOString().split('T')[0]}`;
    this.reportService.exportToCsv(filename, headers, rows);
    this.snackBar.open('Bitácora exportada exitosamente a CSV.', 'Cerrar', { duration: 3000 });
  }

  formatDateTime(iso: string): string {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('es-GT', {
      dateStyle: 'short',
      timeStyle: 'medium'
    });
  }

  getActionClass(action: string): string {
    switch (action) {
      case 'INSERT': return 'action-insert';
      case 'UPDATE': return 'action-update';
      case 'VALIDATE': return 'action-validate';
      case 'DELETE': return 'action-delete';
      case 'CANCEL': return 'action-cancel';
      default: return 'action-other';
    }
  }
}
