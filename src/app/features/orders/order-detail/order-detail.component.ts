import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { OrderService } from '../../../core/services/order.service';
import { PdfService } from '../../../core/services/pdf.service';
import { ResultService } from '../../../core/services/result.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Order, PaymentMethod, PaymentStatus, TestStatus } from '../../../core/models';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatChipsModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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
          <span>Cargando expediente de la orden clínica...</span>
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
        <!-- Encabezado de la Ficha -->
        <div class="page-header">
          <div class="header-left">
            <button mat-button routerLink="/orders" class="back-link">
              <mat-icon>arrow_back</mat-icon> Volver a Órdenes
            </button>
            <div class="title-row">
              <h1 class="page-title">Orden {{ order()!.order_number }}</h1>
              <span class="status-pill" [ngClass]="getPaymentStatusClass(order()!.payment_status)">
                {{ order()!.payment_status }}
              </span>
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
            @if (order()!.test_status === 'VALIDADO' || order()!.test_status === 'COMPLETADO') {
              <button mat-flat-button color="accent" (click)="downloadClinicalReport()">
                <mat-icon>assessment</mat-icon> Informe Clínico (PDF)
              </button>
            }
            <button mat-stroked-button color="primary" (click)="printReceipt()">
              <mat-icon>print</mat-icon> Imprimir
            </button>
            <button mat-flat-button color="primary" (click)="downloadReceipt()">
              <mat-icon>picture_as_pdf</mat-icon> Descargar Comprobante PDF
            </button>
            @if (isAdmin()) {
              <button mat-stroked-button color="warn" (click)="confirmDeleteOrder()" matTooltip="Eliminar orden (Solo Administrador)">
                <mat-icon>delete_forever</mat-icon> Eliminar Orden
              </button>
            }
          </div>
        </div>

        <div class="detail-grid">
          <!-- ===================================================================
               COLUMNA IZQUIERDA: DATOS PACIENTE Y CONCEPTOS FACTURADOS
               =================================================================== -->
          <div class="main-column">
            <!-- 1. TARJETA DE PACIENTE -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">person</mat-icon>
                  <h3>Información del Paciente</h3>
                </div>
                <a mat-button color="primary" [routerLink]="['/patients', order()!.patient_id]">
                  <mat-icon>open_in_new</mat-icon> Ver Historial Clínico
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
                      {{ order()!.patient?.age }} años ({{ order()!.patient?.gender === 'M' ? 'Masculino' : 'Femenino' }})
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

            <!-- 2. CONCEPTOS FACTURADOS (order_items) -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">receipt</mat-icon>
                  <h3>Conceptos Comerciales Facturados</h3>
                </div>
                <span class="items-count-badge">{{ order()!.items?.length || 0 }} items</span>
              </div>

              <div class="table-container">
                <table class="detail-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Concepto Solicitado</th>
                      <th>Tipo</th>
                      <th class="text-right">Precio Base</th>
                      <th class="text-right">Descuento</th>
                      <th class="text-right">Subtotal</th>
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
                            {{ item.item_type === 'PROFILE' ? 'Perfil Clínico' : 'Estudio Individual' }}
                          </span>
                        </td>
                        <td class="text-right">Q{{ item.charged_price | number:'1.2-2' }}</td>
                        <td class="text-right text-red">-Q{{ item.discount | number:'1.2-2' }}</td>
                        <td class="text-right strong">Q{{ item.total | number:'1.2-2' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </mat-card>

            <!-- 3. PRUEBAS ANALÍTICAS REALES EN LABORATORIO (order_tests) -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">biotech</mat-icon>
                  <h3>Pruebas Clínicas Programadas en Laboratorio</h3>
                </div>
                <span class="tests-count-badge">{{ order()!.tests?.length || 0 }} análisis</span>
              </div>
              <p class="section-hint">
                Desglose analítico real generado automáticamente para el área de toma de muestras y procesamiento analítico.
              </p>

              <div class="table-container">
                <table class="detail-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Prueba Clínica</th>
                      <th>Tipo de Muestra</th>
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
          </div>

          <!-- ===================================================================
               COLUMNA DERECHA: LIQUIDACIÓN FINANCIERA Y GESTIÓN DE PAGOS
               =================================================================== -->
          <div class="sidebar-column">
            <!-- 1. RESUMEN FINANCIERO -->
            <mat-card class="section-card financial-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">account_balance_wallet</mat-icon>
                  <h3>Resumen Financiero</h3>
                </div>
              </div>

              <div class="financial-summary-list">
                <div class="summary-line">
                  <span class="label">Subtotal</span>
                  <span class="val">Q{{ order()!.subtotal | number:'1.2-2' }}</span>
                </div>
                <div class="summary-line">
                  <span class="label">Descuentos autorizados</span>
                  <span class="val text-red">-Q{{ order()!.discount | number:'1.2-2' }}</span>
                </div>
                <mat-divider></mat-divider>
                <div class="summary-line total-line">
                  <span class="label">TOTAL DE LA ORDEN</span>
                  <span class="val total-amount">Q{{ order()!.total | number:'1.2-2' }}</span>
                </div>
                <div class="summary-line">
                  <span class="label">Total Pagado / Abonado</span>
                  <span class="val text-green">Q{{ order()!.amount_paid | number:'1.2-2' }}</span>
                </div>
                <div class="summary-line balance-line" [class.has-debt]="order()!.balance_due > 0">
                  <span class="label">SALDO PENDIENTE</span>
                  <span class="val balance-amount">Q{{ order()!.balance_due | number:'1.2-2' }}</span>
                </div>
              </div>

              <!-- Botón para Registrar Pago si hay saldo -->
              @if (order()!.balance_due > 0) {
                <div class="payment-action-box">
                  <button mat-flat-button color="primary" class="btn-pay-now" (click)="togglePaymentForm()">
                    <mat-icon>{{ showPaymentForm() ? 'close' : 'payments' }}</mat-icon>
                    {{ showPaymentForm() ? 'Cancelar Registro' : 'Registrar Pago / Abono' }}
                  </button>
                </div>
              } @else {
                <div class="fully-paid-banner">
                  <mat-icon>verified</mat-icon>
                  <span>Esta orden se encuentra completamente cancelada.</span>
                </div>
              }

              <!-- Formulario Desplegable para Registrar Pago Rápido -->
              @if (showPaymentForm()) {
                <div class="quick-payment-form">
                  <h4 class="form-title">Registrar Abono o Cancelación</h4>
                  <form [formGroup]="paymentForm" (ngSubmit)="submitPayment()">
                    <!-- Monto a pagar -->
                    <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                      <mat-label>Monto a Pagar</mat-label>
                      <input matInput type="number" formControlName="amount" min="0.01" [max]="order()!.balance_due" step="0.01" />
                      <span matPrefix>Q</span>
                    </mat-form-field>

                    <!-- Método de Pago -->
                    <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                      <mat-label>Método de Pago</mat-label>
                      <mat-select formControlName="payment_method">
                        <mat-option value="EFECTIVO">Efectivo</mat-option>
                        <mat-option value="TRANSFERENCIA">Transferencia Bancaria</mat-option>
                        <mat-option value="TARJETA">Tarjeta de Débito / Crédito</mat-option>
                        <mat-option value="OTROS">Otro Medio</mat-option>
                      </mat-select>
                    </mat-form-field>

                    <!-- Código o Referencia -->
                    <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                      <mat-label>No. Referencia / Boleta</mat-label>
                      <input matInput formControlName="reference_code" placeholder="Ej. Depósito 987654..." />
                    </mat-form-field>

                    <!-- Notas adicionales -->
                    <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                      <mat-label>Observaciones del Pago</mat-label>
                      <input matInput formControlName="notes" placeholder="Notas de recepción..." />
                    </mat-form-field>

                    <button mat-flat-button color="primary" type="submit" class="full-width btn-submit-pay" [disabled]="isSubmittingPayment() || paymentForm.invalid">
                      @if (isSubmittingPayment()) {
                        <mat-progress-spinner diameter="18" mode="indeterminate"></mat-progress-spinner>
                      } @else {
                        <span>Confirmar Pago de Q{{ paymentForm.get('amount')?.value | number:'1.2-2' }}</span>
                      }
                    </button>
                  </form>
                </div>
              }
            </mat-card>

            <!-- 2. HISTORIAL DE PAGOS / ABONOS -->
            <mat-card class="section-card">
              <div class="card-header-clean">
                <div class="title-icon">
                  <mat-icon color="primary">history</mat-icon>
                  <h3>Historial de Pagos</h3>
                </div>
              </div>

              @if (order()!.payments && order()!.payments!.length > 0) {
                <div class="payments-history-list">
                  @for (pay of order()!.payments; track pay.id) {
                    <div class="payment-history-item">
                      <div class="pay-item-top">
                        <span class="pay-method-badge">{{ pay.payment_method }}</span>
                        <strong class="pay-amount">Q{{ pay.amount | number:'1.2-2' }}</strong>
                      </div>
                      <div class="pay-item-bottom">
                        <span class="pay-date">{{ pay.payment_date | date:'dd/MM/yyyy HH:mm' }}</span>
                        @if (pay.reference_code) {
                          <span class="pay-ref">Ref: {{ pay.reference_code }}</span>
                        }
                      </div>
                      @if (pay.receiver?.full_name) {
                        <span class="pay-receiver">Recibió: {{ pay.receiver?.full_name }}</span>
                      }
                    </div>
                  }
                </div>
              } @else {
                <div class="no-payments-msg">
                  <mat-icon>hourglass_empty</mat-icon>
                  <span>No se han registrado pagos para esta orden.</span>
                </div>
              }
            </mat-card>

            <!-- 3. OBSERVACIONES CLÍNICAS -->
            @if (order()!.notes) {
              <mat-card class="section-card">
                <div class="card-header-clean">
                  <div class="title-icon">
                    <mat-icon color="primary">notes</mat-icon>
                    <h3>Observaciones Registradas</h3>
                  </div>
                </div>
                <p class="order-notes-text">{{ order()!.notes }}</p>
              </mat-card>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .order-detail-page {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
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
        gap: 0.75rem;
        align-items: center;
        flex-wrap: wrap;

        button {
          height: 42px;
          font-weight: 600;
        }
      }
    }

    .detail-grid {
      display: grid;
      grid-template-columns: 1fr 380px;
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

    /* Paciente */
    .patient-info-box {
      display: flex;
      gap: 1.25rem;
      align-items: center;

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

    /* Tablas */
    .table-container {
      overflow-x: auto;
    }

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

      .text-right { text-align: right; }
      .text-red { color: #dc2626; }
      .strong { font-weight: 700; }
      .font-mono { font-family: monospace; }
    }

    /* Badges */
    .status-pill {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.3px;

      &.payment-pagado { background: #dcfce7; color: #15803d; }
      &.payment-parcial { background: #fef3c7; color: #b45309; }
      &.payment-pendiente { background: #fee2e2; color: #b91c1c; }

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

    /* Columna Financiera */
    .financial-card {
      .financial-summary-list {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;

        .summary-line {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.875rem;

          .label { color: var(--biolab-text-muted); }
          .val { font-weight: 600; color: var(--biolab-text-main); }

          &.total-line {
            padding-top: 0.35rem;
            .label { font-weight: 700; color: var(--biolab-text-main); }
            .total-amount { font-size: 1.15rem; font-weight: 700; color: #0284c7; }
          }

          &.balance-line {
            padding: 0.5rem;
            background-color: #f8fafc;
            border-radius: 6px;

            .label { font-weight: 700; }
            .balance-amount { font-size: 1.15rem; font-weight: 700; color: #16a34a; }

            &.has-debt {
              background-color: #fee2e2;
              .label { color: #991b1b; }
              .balance-amount { color: #dc2626; }
            }
          }
        }
      }

      .payment-action-box {
        margin-top: 1.25rem;

        .btn-pay-now {
          width: 100%;
          height: 44px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
      }

      .fully-paid-banner {
        margin-top: 1.25rem;
        padding: 0.75rem;
        background: #dcfce7;
        color: #15803d;
        border-radius: 6px;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.825rem;
        font-weight: 600;
      }
    }

    .quick-payment-form {
      margin-top: 1.25rem;
      padding: 1rem;
      border: 1px dashed var(--biolab-border);
      border-radius: 8px;
      background: #fafafa;

      .form-title {
        font-size: 0.9rem;
        font-weight: 700;
        margin: 0 0 0.85rem;
        color: var(--biolab-text-main);
      }

      form {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;

        .full-width {
          width: 100%;
        }

        .btn-submit-pay {
          height: 42px;
          margin-top: 0.5rem;
          font-weight: 600;
        }
      }
    }

    /* Historial de Pagos */
    .payments-history-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;

      .payment-history-item {
        padding: 0.75rem;
        background: #f8fafc;
        border: 1px solid var(--biolab-border);
        border-radius: 6px;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;

        .pay-item-top {
          display: flex;
          justify-content: space-between;
          align-items: center;

          .pay-method-badge {
            font-size: 0.7rem;
            font-weight: 700;
            background: #e0f2fe;
            color: #0369a1;
            padding: 2px 6px;
            border-radius: 4px;
          }

          .pay-amount {
            font-size: 0.95rem;
            color: #15803d;
          }
        }

        .pay-item-bottom {
          display: flex;
          justify-content: space-between;
          font-size: 0.75rem;
          color: var(--biolab-text-muted);
        }

        .pay-receiver {
          font-size: 0.7rem;
          color: #64748b;
          font-style: italic;
        }
      }
    }

    .no-payments-msg {
      padding: 1.5rem 0.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      color: var(--biolab-text-muted);
      font-size: 0.85rem;
      text-align: center;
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
  `]
})
export class OrderDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private orderService = inject(OrderService);
  private pdfService = inject(PdfService);
  private resultService = inject(ResultService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isAdmin = this.authService.isAdmin;
  readonly order = signal<Order | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly showPaymentForm = signal<boolean>(false);
  readonly isSubmittingPayment = signal<boolean>(false);

  readonly paymentForm = new FormGroup({
    amount: new FormControl<number>(0, [Validators.required, Validators.min(0.01)]),
    payment_method: new FormControl<PaymentMethod>('EFECTIVO', [Validators.required]),
    reference_code: new FormControl(''),
    notes: new FormControl('')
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

      if (data && data.balance_due > 0) {
        this.paymentForm.get('amount')?.setValue(Number(data.balance_due));
      }
    } catch (err: any) {
      console.error('Error al cargar orden:', err);
      this.snackBar.open('Error al recuperar información de la orden: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  togglePaymentForm(): void {
    this.showPaymentForm.update(v => !v);
    if (this.showPaymentForm() && this.order()) {
      this.paymentForm.get('amount')?.setValue(Number(this.order()!.balance_due));
    }
  }

  async submitPayment(): Promise<void> {
    if (this.paymentForm.invalid || !this.order()) return;

    const currentOrder = this.order()!;
    const amountToPay = Number(this.paymentForm.value.amount);

    if (amountToPay > currentOrder.balance_due) {
      this.snackBar.open(`El monto no puede exceder el saldo pendiente de Q${currentOrder.balance_due.toFixed(2)}`, 'Cerrar', { duration: 4000 });
      return;
    }

    this.isSubmittingPayment.set(true);
    try {
      const res = await this.orderService.registerPayment({
        order_id: currentOrder.id,
        amount: amountToPay,
        payment_method: this.paymentForm.value.payment_method as PaymentMethod,
        reference_code: this.paymentForm.value.reference_code || undefined,
        notes: this.paymentForm.value.notes || undefined
      });

      if (!res.success) {
        this.snackBar.open('Error al registrar pago: ' + res.error, 'Cerrar', { duration: 5000 });
        return;
      }

      this.snackBar.open('¡Pago registrado con éxito!', 'OK', { duration: 3000 });
      this.showPaymentForm.set(false);
      this.paymentForm.reset({
        amount: 0,
        payment_method: 'EFECTIVO',
        reference_code: '',
        notes: ''
      });

      // Recargar orden actualizada con nuevo balance y nuevo pago en el historial
      await this.loadOrder(currentOrder.id);
    } catch (err: any) {
      console.error('Error al procesar pago:', err);
      this.snackBar.open('Error inesperado al procesar pago: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isSubmittingPayment.set(false);
    }
  }

  getPaymentStatusClass(status: PaymentStatus): string {
    switch (status) {
      case 'PAGADO': return 'payment-pagado';
      case 'PARCIAL': return 'payment-parcial';
      case 'PENDIENTE': return 'payment-pendiente';
      default: return '';
    }
  }

  getTestStatusClass(status: TestStatus): string {
    switch (status) {
      case 'PENDIENTE': return 'test-pendiente';
      case 'EN_PROCESO': return 'test-en-proceso';
      case 'COMPLETADO': return 'test-completado';
      case 'VALIDADO': return 'test-validado';
      case 'ENTREGADO': return 'test-entregado';
      default: return '';
    }
  }

  async downloadReceipt(): Promise<void> {
    if (!this.order()) return;
    try {
      const doc = await this.pdfService.generateOrderReceiptPdf(this.order()!);
      doc.save(`Comprobante_${this.order()!.order_number}.pdf`);
      this.snackBar.open('Comprobante descargado con éxito.', 'OK', { duration: 2500 });
    } catch (err: any) {
      console.error('Error al descargar comprobante:', err);
      this.snackBar.open('Error al generar el comprobante PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  async printReceipt(): Promise<void> {
    if (!this.order()) return;
    try {
      const doc = await this.pdfService.generateOrderReceiptPdf(this.order()!);
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
    } catch (err: any) {
      console.error('Error al imprimir comprobante:', err);
      this.snackBar.open('Error al abrir comprobante para imprimir.', 'Cerrar', { duration: 3000 });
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
        reportData.tests[0]?.validator
      );
      doc.save(`Informe_Clinico_${this.order()!.order_number}.pdf`);
      this.snackBar.open('Informe clínico descargado exitosamente.', 'OK', { duration: 2500 });
    } catch (err: any) {
      console.error('Error generando informe:', err);
      this.snackBar.open('Error al generar informe PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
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
        message: `¿Está seguro de que desea eliminar la orden ${ord.order_number} (${patientName})? Esta acción removerá la orden de todos los listados clínicos y financieros.`,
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
