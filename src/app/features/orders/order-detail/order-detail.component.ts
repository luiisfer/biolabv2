import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { OrderService } from '../../../core/services/order.service';
import { PdfService } from '../../../core/services/pdf.service';
import { ResultService } from '../../../core/services/result.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SendEmailDialogComponent } from '../../../shared/components/send-email-dialog/send-email-dialog.component';
import { Order, TestStatus } from '../../../core/models';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatChipsModule,
    MatDividerModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatTooltipModule
  ],
  template: `
    <div class="order-detail-page">
      @if (isLoading()) {
        <div class="loading-state">
          <mat-progress-spinner diameter="48" mode="indeterminate"></mat-progress-spinner>
          <span>Cargando expediente clínico de la orden...</span>
        </div>
      } @else if (!order()) {
        <div class="error-state">
          <mat-icon>error_outline</mat-icon>
          <h2>Orden no encontrada</h2>
          <p>La orden clínica solicitada no existe o fue eliminada.</p>
          <button mat-flat-button color="primary" routerLink="/orders">
            <mat-icon>arrow_back</mat-icon> Volver al Listado
          </button>
        </div>
      } @else {
        <!-- Encabezado de la Ficha Clínica -->
        <div class="page-header">
          <div class="header-left">
            <button mat-button routerLink="/orders" class="back-link">
              <mat-icon>arrow_back</mat-icon> Volver a Órdenes Clínicas
            </button>
            <div class="title-row">
              <h1 class="page-title">Orden {{ order()!.order_number }}</h1>
              <span class="status-pill" [ngClass]="getTestStatusClass(order()!.test_status)">
                {{ order()!.test_status }}
              </span>
            </div>
            <p class="page-subtitle">
              Ingresada el {{ order()!.created_at | date:'dd/MM/yyyy HH:mm' }} •
              Registrada por: <strong>{{ order()!.creator?.full_name || 'Recepción' }}</strong>
            </p>
          </div>

          <div class="header-actions">
            <a mat-stroked-button color="primary" routerLink="/results">
              <mat-icon>biotech</mat-icon> Ir a Captura de Resultados
            </a>
            @if (order()!.test_status === 'VALIDADO' || order()!.test_status === 'COMPLETADO' || order()!.test_status === 'ENTREGADO') {
              <button mat-flat-button color="primary" (click)="downloadClinicalReport()">
                <mat-icon>assessment</mat-icon> Informe Clínico (PDF)
              </button>
              <button mat-stroked-button color="primary" (click)="emailClinicalReport()">
                <mat-icon>forward_to_inbox</mat-icon> Enviar por Correo
              </button>
            }
            @if (isAdmin()) {
              <button mat-stroked-button color="warn" (click)="confirmDeleteOrder()" matTooltip="Eliminar orden (Solo Administrador)">
                <mat-icon>delete_forever</mat-icon> Eliminar Orden
              </button>
            }
          </div>
        </div>

        <div class="detail-grid">
          <!-- ===================================================================
               COLUMNA IZQUIERDA: DATOS DEL PACIENTE Y PRUEBAS A TRABAJAR
               =================================================================== -->
          <div class="main-column">
            <!-- 1. TARJETA DE PACIENTE -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">person</mat-icon>
                  <h3>Información Clínica del Paciente</h3>
                </div>
                <a mat-button color="primary" [routerLink]="['/patients', order()!.patient_id]">
                  <mat-icon>open_in_new</mat-icon> Ver Expediente del Paciente
                </a>
              </div>

              <div class="patient-info-box">
                <div class="patient-avatar" [ngClass]="order()!.patient?.gender === 'M' ? 'male' : 'female'">
                  <mat-icon>{{ order()!.patient?.gender === 'M' ? 'male' : 'female' }}</mat-icon>
                </div>
                <div class="patient-data-grid">
                  <div class="info-group">
                    <span class="label">Nombre Completo</span>
                    <span class="value strong">{{ order()!.patient?.last_names }}, {{ order()!.patient?.first_names }}</span>
                  </div>
                  <div class="info-group">
                    <span class="label">Código de Paciente</span>
                    <span class="value font-mono">{{ order()!.patient?.code }}</span>
                  </div>
                  <div class="info-group">
                    <span class="label">DPI / Identificación</span>
                    <span class="value">{{ order()!.patient?.identification_document || 'Sin registro' }}</span>
                  </div>
                  <div class="info-group">
                    <span class="label">Edad y Sexo</span>
                    <span class="value">
                      {{ patientAge() }} años ({{ order()!.patient?.gender === 'M' ? 'Masculino' : 'Femenino' }})
                    </span>
                  </div>
                  <div class="info-group">
                    <span class="label">Teléfono de Contacto</span>
                    <span class="value">{{ order()!.patient?.phone || 'No registrado' }}</span>
                  </div>
                  <div class="info-group">
                    <span class="label">Correo Electrónico</span>
                    <span class="value">{{ order()!.patient?.email || 'No registrado' }}</span>
                  </div>
                </div>
              </div>
            </mat-card>

            <!-- 2. PRUEBAS ANALÍTICAS A TRABAJAR EN LABORATORIO (order_tests) -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">biotech</mat-icon>
                  <h3>Estudios y Análisis a Trabajar en Laboratorio</h3>
                </div>
                <span class="tests-count-badge">{{ order()!.tests?.length || 0 }} análisis</span>
              </div>
              <p class="section-hint">
                Listado técnico de pruebas individuales para toma de muestra, procesamiento analítico y validación.
              </p>

              <div class="table-container">
                <table class="detail-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Prueba Clínica</th>
                      <th>Muestra Biológica</th>
                      <th>Estado del Análisis</th>
                      <th>Fecha Validación</th>
                      @if (isAdmin()) {
                        <th class="text-center">Acciones</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (test of order()!.tests; track test.id) {
                      <tr>
                        <td class="font-mono">{{ test.study?.code }}</td>
                        <td>
                          <strong>{{ test.study?.name }}</strong>
                        </td>
                        <td>
                          <span class="sample-tag">{{ test.study?.sample_type }}</span>
                        </td>
                        <td>
                          <span class="status-pill" [ngClass]="getTestStatusClass(test.status)">
                            {{ test.status }}
                          </span>
                        </td>
                        <td>
                          {{ test.validated_at ? (test.validated_at | date:'dd/MM/yyyy HH:mm') : 'Pendiente' }}
                        </td>
                        @if (isAdmin()) {
                          <td class="text-center">
                            @if (test.status !== 'PENDIENTE') {
                              <button
                                mat-icon-button
                                color="warn"
                                (click)="confirmDeleteTestResult(test)"
                                matTooltip="Borrar resultados de este estudio (Solo Administrador)">
                                <mat-icon>delete_sweep</mat-icon>
                              </button>
                            }
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </mat-card>

            <!-- 3. SOLICITUD DE ESTUDIOS / PERFILES AGRUPADOS -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">checklist</mat-icon>
                  <h3>Estudios y Perfiles Solicitados</h3>
                </div>
                <span class="items-count-badge">{{ order()!.items?.length || 0 }} solicitudes</span>
              </div>

              <div class="table-container">
                <table class="detail-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Estudio o Perfil Solicitado</th>
                      <th>Modalidad Clínica</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of order()!.items; track item.id; let idx = $index) {
                      <tr>
                        <td>{{ idx + 1 }}</td>
                        <td>
                          <strong>{{ item.item_name }}</strong>
                        </td>
                        <td>
                          <span class="type-pill" [ngClass]="item.item_type.toLowerCase()">
                            {{ item.item_type === 'PROFILE' ? 'Perfil Multianálisis' : 'Estudio Individual' }}
                          </span>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </mat-card>
          </div>

          <!-- ===================================================================
               COLUMNA DERECHA: RESUMEN DE TRABAJO ANALÍTICO Y MUESTRAS
               =================================================================== -->
          <div class="sidebar-column">
            <!-- 1. RESUMEN DE AVANCE DE LABORATORIO -->
            <mat-card class="section-card work-summary-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">science</mat-icon>
                  <h3>Resumen de Trabajo Clínico</h3>
                </div>
              </div>

              <div class="work-stats-list">
                <div class="work-line">
                  <span class="label">Total de pruebas a trabajar</span>
                  <strong class="val">{{ totalTestsCount() }}</strong>
                </div>
                <div class="work-line">
                  <span class="label">Pendientes / En proceso</span>
                  <strong class="val text-amber">{{ pendingTestsCount() }}</strong>
                </div>
                <div class="work-line">
                  <span class="label">Completadas / Validadas</span>
                  <strong class="val text-green">{{ completedTestsCount() }}</strong>
                </div>
              </div>

              <mat-divider class="my-divider"></mat-divider>

              <!-- Muestras requeridas para toma de muestra -->
              <div class="samples-box">
                <span class="samples-title">Muestras Biológicas Requeridas:</span>
                <div class="samples-chips">
                  @for (sample of requiredSamples(); track sample) {
                    <span class="sample-chip">
                      <mat-icon>colorize</mat-icon> {{ sample }}
                    </span>
                  }
                  @if (requiredSamples().length === 0) {
                    <span class="muted-text">No especificadas</span>
                  }
                </div>
              </div>
            </mat-card>

            <!-- 2. OBSERVACIONES CLÍNICAS / INDICACIONES -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">notes</mat-icon>
                  <h3>Observaciones Clínicas</h3>
                </div>
              </div>
              @if (order()!.notes) {
                <p class="order-notes-text">{{ order()!.notes }}</p>
              } @else {
                <p class="no-notes-msg">Sin indicaciones médicas u observaciones adicionales registradas.</p>
              }
            </mat-card>

            <!-- 3. ENLACE SEPARADO A CUENTAS POR COBRAR (Solo Admin / Recepción) -->
            @if (canAccessBilling()) {
              <mat-card class="section-card billing-redirect-card">
                <div class="redirect-info">
                  <mat-icon>request_quote</mat-icon>
                  <div>
                    <strong>Gestión Financiera Separada</strong>
                    <p>Los cobros, saldos y comprobantes de pago de esta orden se administran en Cuentas por Cobrar.</p>
                  </div>
                </div>
                <a
                  mat-stroked-button
                  color="primary"
                  class="full-width"
                  [routerLink]="['/receivables']"
                  [queryParams]="{ search: order()!.order_number }">
                  <mat-icon>open_in_new</mat-icon> Ver en Cuentas por Cobrar
                </a>
              </mat-card>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .order-detail-page {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .loading-state, .error-state {
      padding: 4rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      color: var(--biolab-text-muted);
      text-align: center;

      mat-icon {
        font-size: 54px;
        width: 54px;
        height: 54px;
        color: #ef4444;
      }
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 1rem;

      .header-left {
        .back-link {
          margin-bottom: 0.25rem;
          color: var(--biolab-text-muted);
        }

        .title-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;

          .page-title {
            font-size: 1.85rem;
            font-weight: 700;
            color: var(--biolab-text-main);
            margin: 0;
            font-family: monospace;

            @media (max-width: 640px) {
              font-size: 1.35rem;
            }
          }
        }

        .page-subtitle {
          font-size: 0.875rem;
          color: var(--biolab-text-muted);
          margin: 0.25rem 0 0;
        }
      }

      .header-actions {
        display: flex;
        gap: 0.65rem;
        align-items: center;
        flex-wrap: wrap;

        @media (max-width: 640px) {
          width: 100%;
          button, a {
            flex: 1 1 auto;
            justify-content: center;
          }
        }

        button, a {
          height: 42px;
          font-weight: 600;
        }
      }
    }

    .detail-grid {
      display: grid;
      grid-template-columns: 1fr 360px;
      gap: 1.5rem;

      @media (max-width: 1024px) {
        grid-template-columns: 1fr;
      }
    }

    .main-column, .sidebar-column {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .section-card {
      padding: 1.25rem;
      border: 1px solid var(--biolab-border);
      background: #ffffff;

      .card-header-clean {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-bottom: 1rem;

        .title-icon {
          display: flex;
          align-items: center;
          gap: 0.5rem;

          h3 {
            font-size: 1.05rem;
            font-weight: 700;
            color: var(--biolab-text-main);
            margin: 0;
          }
        }
      }

      .section-hint {
        font-size: 0.8rem;
        color: var(--biolab-text-muted);
        margin: -0.5rem 0 0.85rem;
      }
    }

    .patient-info-box {
      display: flex;
      gap: 1.25rem;
      align-items: center;

      @media (max-width: 600px) {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.85rem;
      }

      .patient-avatar {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;

        mat-icon {
          font-size: 36px;
          width: 36px;
          height: 36px;
        }

        &.male { background-color: #e0f2fe; color: #0284c7; }
        &.female { background-color: #fce7f3; color: #db2777; }
      }

      .patient-data-grid {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 0.75rem 1rem;

        .info-group {
          display: flex;
          flex-direction: column;

          .label {
            font-size: 0.725rem;
            color: var(--biolab-text-muted);
            text-transform: uppercase;
            font-weight: 600;
          }
          .value {
            font-size: 0.875rem;
            color: var(--biolab-text-main);
            &.strong { font-weight: 700; }
          }
        }
      }
    }

    .table-container { overflow-x: auto; }

    .detail-table {
      width: 100%;
      border-collapse: collapse;

      th {
        font-size: 0.775rem;
        font-weight: 700;
        color: var(--biolab-text-muted);
        text-transform: uppercase;
        background-color: #f8fafc;
        padding: 0.65rem 0.75rem;
        border-bottom: 2px solid var(--biolab-border);
        text-align: left;
      }

      td {
        padding: 0.75rem;
        font-size: 0.85rem;
        color: var(--biolab-text-main);
        border-bottom: 1px solid #f1f5f9;
      }

      .text-center { text-align: center; }
      .font-mono { font-family: monospace; }
    }

    .status-pill {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.3px;

      &.test-pendiente { background: #f1f5f9; color: #475569; }
      &.test-en-proceso { background: #e0e7ff; color: #4338ca; }
      &.test-completado { background: #e0f2fe; color: #0369a1; }
      &.test-validado { background: #dcfce7; color: #15803d; }
      &.test-entregado { background: #f3e8ff; color: #7e22ce; }
    }

    .type-pill {
      font-size: 0.725rem;
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 600;

      &.profile { background: #ede9fe; color: #6d28d9; }
      &.study { background: #f1f5f9; color: #475569; }
    }

    .sample-tag {
      font-size: 0.725rem;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      color: #334155;
    }

    .items-count-badge, .tests-count-badge {
      font-size: 0.75rem;
      background: #e0f2fe;
      color: #0284c7;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 10px;
    }

    .work-stats-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;

      .work-line {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.875rem;

        .label { color: var(--biolab-text-muted); }
        .val { font-size: 1rem; color: var(--biolab-text-main); }
        .text-amber { color: #d97706; }
        .text-green { color: #15803d; }
      }
    }

    .my-divider { margin: 1rem 0; }

    .samples-box {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      .samples-title {
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        color: var(--biolab-text-muted);
      }

      .samples-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }

      .sample-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        background: #f0f9ff;
        border: 1px solid #bae6fd;
        color: #0369a1;
        font-size: 0.775rem;
        font-weight: 600;
        padding: 0.25rem 0.55rem;
        border-radius: 6px;

        mat-icon { font-size: 15px; width: 15px; height: 15px; }
      }

      .muted-text { font-size: 0.8rem; color: #94a3b8; font-style: italic; }
    }

    .order-notes-text {
      font-size: 0.85rem;
      color: var(--biolab-text-main);
      background: #f8fafc;
      padding: 0.75rem;
      border-radius: 6px;
      margin: 0;
      white-space: pre-wrap;
    }

    .no-notes-msg {
      font-size: 0.825rem;
      color: #94a3b8;
      font-style: italic;
      margin: 0;
    }

    .billing-redirect-card {
      background: #f8fafc !important;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;

      .redirect-info {
        display: flex;
        align-items: flex-start;
        gap: 0.65rem;

        mat-icon {
          color: #0284c7;
          flex-shrink: 0;
        }

        strong {
          font-size: 0.85rem;
          color: var(--biolab-text-main);
          display: block;
        }

        p {
          font-size: 0.775rem;
          color: var(--biolab-text-muted);
          margin: 0.2rem 0 0;
          line-height: 1.35;
        }
      }

      .full-width { width: 100%; }
    }
  `]
})
export class OrderDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private orderService = inject(OrderService);
  private pdfService = inject(PdfService);
  private resultService = inject(ResultService);
  private supabase = inject(SupabaseService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isAdmin = this.authService.isAdmin;
  readonly order = signal<Order | null>(null);
  readonly isLoading = signal<boolean>(true);

  readonly patientAge = computed(() => {
    return this.resultService.calculateAge(this.order()?.patient?.birth_date);
  });

  readonly totalTestsCount = computed(() => this.order()?.tests?.length || 0);

  readonly completedTestsCount = computed(() => {
    const tests = this.order()?.tests || [];
    return tests.filter(t => t.status === 'COMPLETADO' || t.status === 'VALIDADO' || t.status === 'ENTREGADO').length;
  });

  readonly pendingTestsCount = computed(() => {
    return Math.max(0, this.totalTestsCount() - this.completedTestsCount());
  });

  readonly requiredSamples = computed(() => {
    const tests = this.order()?.tests || [];
    const set = new Set<string>();
    for (const t of tests) {
      if (t.study?.sample_type) set.add(t.study.sample_type);
    }
    return Array.from(set);
  });

  readonly canAccessBilling = computed(() => {
    const role = this.supabase.currentRole();
    return role === 'ADMIN' || role === 'RECEPCIONISTA';
  });

  ngOnInit(): void {
    const orderId = this.route.snapshot.paramMap.get('id');
    if (orderId) {
      this.loadOrder(orderId);
    } else {
      this.isLoading.set(false);
    }
  }

  async loadOrder(orderId: string): Promise<void> {
    this.isLoading.set(true);
    try {
      const data = await this.orderService.getOrderById(orderId);
      this.order.set(data);
    } catch (err: any) {
      this.snackBar.open('Error al recuperar información de la orden: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  getTestStatusClass(status: TestStatus): string {
    switch (status) {
      case 'PENDIENTE': return 'test-pendiente';
      case 'EN_PROCESO': return 'test-en-proceso';
      case 'COMPLETADO': return 'test-completado';
      case 'VALIDADO': return 'test-validado';
      case 'ENTREGADO': return 'test-entregado';
      default: return 'test-pendiente';
    }
  }

  async downloadClinicalReport(): Promise<void> {
    if (!this.order()) return;
    try {
      const reportData = await this.resultService.getOrderResultsForReport(this.order()!.id);
      if (!reportData.order) {
        this.snackBar.open('No se pudo recuperar la información de resultados.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );
      doc.save(`Informe_Clinico_${this.order()!.order_number}.pdf`);
      this.snackBar.open('Informe clínico descargado exitosamente.', 'OK', { duration: 2500 });
    } catch (err: any) {
      this.snackBar.open('Error al generar informe PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  emailClinicalReport(): void {
    const ord = this.order();
    if (!ord) return;
    const patient = ord.patient;
    const patientName = patient ? `${patient.first_names} ${patient.last_names}` : 'Paciente';

    const dialogRef = this.dialog.open(SendEmailDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      data: {
        orderId: ord.id,
        orderNumber: ord.order_number,
        patientId: patient?.id,
        patientName,
        patientEmail: patient?.email || ''
      }
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.sent && patient && res.email) {
        patient.email = res.email;
      }
    });
  }

  confirmDeleteOrder(): void {
    if (!this.isAdmin() || !this.order()) {
      this.snackBar.open('Solo los administradores tienen permiso para eliminar órdenes.', 'Cerrar', { duration: 3000 });
      return;
    }

    const ord = this.order()!;
    const patientName = ord.patient
      ? `${ord.patient.last_names}, ${ord.patient.first_names}`
      : 'Paciente no especificado';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: '¿Eliminar Orden Clínica?',
        message: `¿Está seguro de que desea eliminar la orden ${ord.order_number} (${patientName})? Esta acción removerá la orden del flujo de laboratorio.`,
        confirmText: 'Sí, Eliminar Orden',
        cancelText: 'Cancelar',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.orderService.deleteOrder(ord.id);
        if (res.success) {
          this.snackBar.open(`Orden ${ord.order_number} eliminada correctamente.`, 'OK', { duration: 3500 });
          this.router.navigate(['/orders']);
        } else {
          this.snackBar.open(`Error al eliminar orden: ${res.error}`, 'Cerrar', { duration: 5000 });
        }
      }
    });
  }

  confirmDeleteTestResult(test: any): void {
    if (!this.isAdmin()) return;

    const studyName = test.study?.name || 'Estudio';
    const orderNumber = this.order()?.order_number || 'N/A';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: '¿Eliminar Resultados del Estudio?',
        message: `¿Está seguro de que desea eliminar los resultados registrados para "${studyName}" en la orden ${orderNumber}? El análisis volverá al estado PENDIENTE y se eliminarán sus valores reportados.`,
        confirmText: 'Sí, Eliminar Resultados',
        cancelText: 'Cancelar',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.resultService.deleteResult(test.id);
        if (res.success) {
          this.snackBar.open(`Resultados de "${studyName}" eliminados correctamente.`, 'OK', { duration: 3500 });
          await this.loadOrder(this.order()!.id);
        } else {
          this.snackBar.open(`Error al eliminar resultados: ${res.error}`, 'Cerrar', { duration: 5000 });
        }
      }
    });
  }
}
