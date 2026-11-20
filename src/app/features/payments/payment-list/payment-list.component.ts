import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PaymentService, PaymentFinancialMetrics } from '../../../core/services/payment.service';
import { PdfService } from '../../../core/services/pdf.service';
import { Payment, Order, PaymentMethod } from '../../../core/models';
import { PaymentDialogComponent } from '../payment-dialog/payment-dialog.component';

@Component({
  selector: 'app-payment-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTabsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="payments-page">
      <!-- Encabezado Principal -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Control Financiero y Cuentas por Cobrar</h1>
          <p class="page-subtitle">Arqueo de caja, registro de abonos y seguimiento de saldos pendientes</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button color="primary" class="btn-new-payment" (click)="openPaymentDialog()">
            <mat-icon>add_circle</mat-icon> Registrar Cobro / Abono
          </button>
        </div>
      </div>

      <!-- Tarjetas de Métricas Financieras -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon green">
            <mat-icon>point_of_sale</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().todayTotal | number:'1.2-2' }}</span>
            <span class="metric-label">Cobros del Día (Hoy)</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon blue">
            <mat-icon>calendar_month</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().monthTotal | number:'1.2-2' }}</span>
            <span class="metric-label">Cobros del Mes en Curso</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon red">
            <mat-icon>pending_actions</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().totalReceivable | number:'1.2-2' }}</span>
            <span class="metric-label">Cuentas por Cobrar ({{ metrics().pendingOrdersCount }} órdenes)</span>
          </div>
        </mat-card>

        <mat-card class="metric-card methods-breakdown-card">
          <div class="methods-breakdown">
            <div class="method-subitem">
              <span class="m-lbl">Efectivo:</span>
              <strong class="m-val">Q{{ metrics().byMethod.efectivo | number:'1.2-2' }}</strong>
            </div>
            <div class="method-subitem">
              <span class="m-lbl">Transf:</span>
              <strong class="m-val">Q{{ metrics().byMethod.transferencia | number:'1.2-2' }}</strong>
            </div>
            <div class="method-subitem">
              <span class="m-lbl">Tarjeta:</span>
              <strong class="m-val">Q{{ metrics().byMethod.tarjeta | number:'1.2-2' }}</strong>
            </div>
          </div>
          <span class="metric-label align-right">Desglose Mensual por Método</span>
        </mat-card>
      </div>

      <!-- Pestañas Principales: Historial de Cobros vs Cuentas por Cobrar -->
      <mat-card class="tabs-wrapper-card">
        <mat-tab-group animationDuration="200ms" (selectedTabChange)="onTabChange($event.index)">
          <!-- =================================================================
               PESTAÑA 1: HISTORIAL DE PAGOS / ARQUEO DE CAJA
               ================================================================= -->
          <mat-tab>
            <ng-template mat-tab-label>
              <mat-icon class="tab-icon">payments</mat-icon>
              Historial de Cobros / Arqueo ({{ paymentsTotalCount() }})
            </ng-template>

            <div class="tab-pane-content">
              <!-- Filtros de Pagos -->
              <div class="filters-bar">
                <form [formGroup]="paymentFilterForm" class="filter-form">
                  <!-- Botones de rango rápido -->
                  <div class="quick-presets">
                    <button type="button" mat-stroked-button [class.active-preset]="activePreset() === 'today'" (click)="setPreset('today')">
                      Hoy
                    </button>
                    <button type="button" mat-stroked-button [class.active-preset]="activePreset() === 'month'" (click)="setPreset('month')">
                      Este Mes
                    </button>
                    <button type="button" mat-stroked-button [class.active-preset]="activePreset() === 'all'" (click)="setPreset('all')">
                      Todos
                    </button>
                  </div>

                  <!-- Buscador de texto -->
                  <mat-form-field appearance="outline" class="search-input" subscriptSizing="dynamic">
                    <mat-label>Buscar por paciente, orden o ref.</mat-label>
                    <input matInput formControlName="search" placeholder="Ej. ORD-0001, Carlos..." />
                    <mat-icon matPrefix>search</mat-icon>
                  </mat-form-field>

                  <!-- Método de pago -->
                  <mat-form-field appearance="outline" class="select-input" subscriptSizing="dynamic">
                    <mat-label>Método de Pago</mat-label>
                    <mat-select formControlName="method">
                      <mat-option value="">Todos los métodos</mat-option>
                      <mat-option value="EFECTIVO">Efectivo</mat-option>
                      <mat-option value="TRANSFERENCIA">Transferencia</mat-option>
                      <mat-option value="TARJETA">Tarjeta</mat-option>
                      <mat-option value="OTROS">Otros</mat-option>
                    </mat-select>
                  </mat-form-field>

                  <!-- Rango de Fechas -->
                  <mat-form-field appearance="outline" class="date-input" subscriptSizing="dynamic">
                    <mat-label>Desde</mat-label>
                    <input matInput type="date" formControlName="startDate" />
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="date-input" subscriptSizing="dynamic">
                    <mat-label>Hasta</mat-label>
                    <input matInput type="date" formControlName="endDate" />
                  </mat-form-field>

                  <button mat-button color="warn" type="button" (click)="resetPaymentFilters()">
                    <mat-icon>restart_alt</mat-icon> Limpiar
                  </button>
                </form>
              </div>

              <!-- Tabla de Pagos -->
              <div class="table-container">
                @if (isLoadingPayments()) {
                  <div class="loading-shade">
                    <mat-progress-spinner diameter="40" mode="indeterminate"></mat-progress-spinner>
                    <span>Cargando transacciones de caja...</span>
                  </div>
                }

                <table mat-table [dataSource]="paymentsList()" class="financial-table">
                  <!-- Fecha y Hora -->
                  <ng-container matColumnDef="date">
                    <th mat-header-cell *matHeaderCellDef>Fecha y Hora</th>
                    <td mat-cell *matCellDef="let pay">
                      <div class="date-stack">
                        <span class="d-main">{{ pay.payment_date | date:'dd/MM/yyyy' }}</span>
                        <span class="d-sub">{{ pay.payment_date | date:'HH:mm' }}</span>
                      </div>
                    </td>
                  </ng-container>

                  <!-- N° de Recibo -->
                  <ng-container matColumnDef="receipt_no">
                    <th mat-header-cell *matHeaderCellDef>No. Recibo</th>
                    <td mat-cell *matCellDef="let pay">
                      <span class="receipt-code">REC-{{ (pay.id || '').substring(0, 8).toUpperCase() }}</span>
                    </td>
                  </ng-container>

                  <!-- N° de Orden -->
                  <ng-container matColumnDef="order">
                    <th mat-header-cell *matHeaderCellDef>Orden Aplicada</th>
                    <td mat-cell *matCellDef="let pay">
                      <a [routerLink]="['/orders', pay.order_id]" class="order-link-pill">
                        {{ pay.order?.order_number || '--' }}
                      </a>
                    </td>
                  </ng-container>

                  <!-- Paciente -->
                  <ng-container matColumnDef="patient">
                    <th mat-header-cell *matHeaderCellDef>Paciente</th>
                    <td mat-cell *matCellDef="let pay">
                      <div class="patient-stack">
                        <strong>{{ pay.patient?.last_names }}, {{ pay.patient?.first_names }}</strong>
                        <span class="patient-sub">{{ pay.patient?.code }}</span>
                      </div>
                    </td>
                  </ng-container>

                  <!-- Método de Pago -->
                  <ng-container matColumnDef="method">
                    <th mat-header-cell *matHeaderCellDef>Método</th>
                    <td mat-cell *matCellDef="let pay">
                      <span class="method-tag" [ngClass]="pay.payment_method.toLowerCase()">
                        {{ pay.payment_method }}
                      </span>
                    </td>
                  </ng-container>

                  <!-- Referencia -->
                  <ng-container matColumnDef="reference">
                    <th mat-header-cell *matHeaderCellDef>Referencia / Doc</th>
                    <td mat-cell *matCellDef="let pay">
                      <span class="ref-text">{{ pay.reference_code || 'N/A' }}</span>
                    </td>
                  </ng-container>

                  <!-- Monto Cobrado -->
                  <ng-container matColumnDef="amount">
                    <th mat-header-cell *matHeaderCellDef class="text-right">Monto Cobrado</th>
                    <td mat-cell *matCellDef="let pay" class="text-right">
                      <span class="amount-val">Q{{ pay.amount | number:'1.2-2' }}</span>
                    </td>
                  </ng-container>

                  <!-- Cajero -->
                  <ng-container matColumnDef="receiver">
                    <th mat-header-cell *matHeaderCellDef>Receptor</th>
                    <td mat-cell *matCellDef="let pay">
                      <span class="cashier-text">{{ pay.receiver?.full_name || 'Caja' }}</span>
                    </td>
                  </ng-container>

                  <!-- Acciones -->
                  <ng-container matColumnDef="actions">
                    <th mat-header-cell *matHeaderCellDef class="text-center">Comprobante</th>
                    <td mat-cell *matCellDef="let pay" class="text-center">
                      <button mat-icon-button color="primary" (click)="downloadReceipt(pay)" matTooltip="Descargar Recibo Oficial (PDF)">
                        <mat-icon>picture_as_pdf</mat-icon>
                      </button>
                      <button mat-icon-button (click)="printReceipt(pay)" matTooltip="Imprimir Recibo">
                        <mat-icon>print</mat-icon>
                      </button>
                    </td>
                  </ng-container>

                  <tr mat-header-row *matHeaderRowDef="paymentsColumns"></tr>
                  <tr mat-row *matRowDef="let row; columns: paymentsColumns;" class="table-row-hover"></tr>

                  <tr class="mat-row" *matNoDataRow>
                    <td class="mat-cell empty-table" [attr.colspan]="paymentsColumns.length">
                      <div class="empty-state">
                        <mat-icon>point_of_sale</mat-icon>
                        <p class="empty-title">No hay transacciones de pago registradas</p>
                        <p class="empty-sub">Ajuste los filtros o registre un nuevo abono.</p>
                      </div>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Paginador de Pagos -->
              <mat-paginator
                [length]="paymentsTotalCount()"
                [pageSize]="paymentsPageSize"
                [pageSizeOptions]="[10, 25, 50]"
                (page)="onPaymentsPageChange($event)"
                showFirstLastButtons>
              </mat-paginator>
            </div>
          </mat-tab>

          <!-- =================================================================
               PESTAÑA 2: CUENTAS POR COBRAR (SALDOS PENDIENTES)
               ================================================================= -->
          <mat-tab>
            <ng-template mat-tab-label>
              <mat-icon class="tab-icon">pending_actions</mat-icon>
              Cuentas por Cobrar ({{ receivablesTotalCount() }})
            </ng-template>

            <div class="tab-pane-content">
              <!-- Filtro de Cuentas por Cobrar -->
              <div class="filters-bar">
                <mat-form-field appearance="outline" class="search-input" subscriptSizing="dynamic">
                  <mat-label>Buscar orden o paciente con saldo pendiente</mat-label>
                  <input matInput [formControl]="receivablesSearchControl" placeholder="Buscar por código, nombre o N° orden..." />
                  <mat-icon matPrefix>search</mat-icon>
                </mat-form-field>
              </div>

              <!-- Tabla de Cuentas por Cobrar -->
              <div class="table-container">
                @if (isLoadingReceivables()) {
                  <div class="loading-shade">
                    <mat-progress-spinner diameter="40" mode="indeterminate"></mat-progress-spinner>
                    <span>Cargando cuentas por cobrar...</span>
                  </div>
                }

                <table mat-table [dataSource]="receivablesList()" class="financial-table">
                  <!-- N° de Orden -->
                  <ng-container matColumnDef="order_number">
                    <th mat-header-cell *matHeaderCellDef>N° Orden</th>
                    <td mat-cell *matCellDef="let ord">
                      <a [routerLink]="['/orders', ord.id]" class="order-link-pill">
                        {{ ord.order_number }}
                      </a>
                    </td>
                  </ng-container>

                  <!-- Fecha de Emisión -->
                  <ng-container matColumnDef="created_at">
                    <th mat-header-cell *matHeaderCellDef>Fecha Ingreso</th>
                    <td mat-cell *matCellDef="let ord">
                      {{ ord.created_at | date:'dd/MM/yyyy HH:mm' }}
                    </td>
                  </ng-container>

                  <!-- Paciente -->
                  <ng-container matColumnDef="patient">
                    <th mat-header-cell *matHeaderCellDef>Paciente</th>
                    <td mat-cell *matCellDef="let ord">
                      <div class="patient-stack">
                        <a [routerLink]="['/patients', ord.patient_id]" class="patient-name-link">
                          <strong>{{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}</strong>
                        </a>
                        <span class="patient-sub">{{ ord.patient?.code }} • Tel: {{ ord.patient?.phone || 'S/T' }}</span>
                      </div>
                    </td>
                  </ng-container>

                  <!-- Total de la Orden -->
                  <ng-container matColumnDef="total">
                    <th mat-header-cell *matHeaderCellDef class="text-right">Total Orden</th>
                    <td mat-cell *matCellDef="let ord" class="text-right">
                      Q{{ ord.total | number:'1.2-2' }}
                    </td>
                  </ng-container>

                  <!-- Total Abonado -->
                  <ng-container matColumnDef="amount_paid">
                    <th mat-header-cell *matHeaderCellDef class="text-right">Abonado</th>
                    <td mat-cell *matCellDef="let ord" class="text-right">
                      <span class="text-green">Q{{ ord.amount_paid | number:'1.2-2' }}</span>
                    </td>
                  </ng-container>

                  <!-- Saldo Pendiente -->
                  <ng-container matColumnDef="balance_due">
                    <th mat-header-cell *matHeaderCellDef class="text-right">Saldo Pendiente</th>
                    <td mat-cell *matCellDef="let ord" class="text-right">
                      <strong class="text-red font-lg">Q{{ ord.balance_due | number:'1.2-2' }}</strong>
                    </td>
                  </ng-container>

                  <!-- Acciones de Cobro -->
                  <ng-container matColumnDef="actions">
                    <th mat-header-cell *matHeaderCellDef class="text-center">Acciones</th>
                    <td mat-cell *matCellDef="let ord" class="text-center">
                      <button mat-flat-button color="primary" class="btn-pay-row" (click)="openPaymentDialogForOrder(ord)">
                        <mat-icon>payments</mat-icon> Cobrar Saldo
                      </button>
                    </td>
                  </ng-container>

                  <tr mat-header-row *matHeaderRowDef="receivablesColumns"></tr>
                  <tr mat-row *matRowDef="let row; columns: receivablesColumns;" class="table-row-hover"></tr>

                  <tr class="mat-row" *matNoDataRow>
                    <td class="mat-cell empty-table" [attr.colspan]="receivablesColumns.length">
                      <div class="empty-state">
                        <mat-icon>verified</mat-icon>
                        <p class="empty-title">¡Excelente! No hay saldos pendientes</p>
                        <p class="empty-sub">Todas las órdenes clínicas activas se encuentran totalmente pagadas.</p>
                      </div>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Paginador de Cuentas por Cobrar -->
              <mat-paginator
                [length]="receivablesTotalCount()"
                [pageSize]="receivablesPageSize"
                [pageSizeOptions]="[10, 25, 50]"
                (page)="onReceivablesPageChange($event)"
                showFirstLastButtons>
              </mat-paginator>
            </div>
          </mat-tab>
        </mat-tab-group>
      </mat-card>
    </div>
  `,
  styles: [`
    .payments-page {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;

      .page-title {
        font-size: 1.75rem;
        font-weight: 700;
        color: var(--biolab-text-main);
        margin: 0;
      }
      .page-subtitle {
        font-size: 0.9rem;
        color: var(--biolab-text-muted);
        margin: 0.25rem 0 0;
      }

      .btn-new-payment {
        height: 44px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
    }

    /* Tarjetas de Métricas */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 1rem;

      .metric-card {
        padding: 1.15rem;
        display: flex;
        align-items: center;
        gap: 1rem;
        border: 1px solid var(--biolab-border);
        background: #ffffff;

        .metric-icon {
          width: 48px;
          height: 48px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;

          mat-icon {
            font-size: 26px;
            width: 26px;
            height: 26px;
          }

          &.green { background: #dcfce7; color: #16a34a; }
          &.blue { background: #e0f2fe; color: #0284c7; }
          &.red { background: #fee2e2; color: #dc2626; }
        }

        .metric-info {
          display: flex;
          flex-direction: column;

          .metric-value {
            font-size: 1.45rem;
            font-weight: 700;
            color: var(--biolab-text-main);
            line-height: 1.2;
          }
          .metric-label {
            font-size: 0.775rem;
            color: var(--biolab-text-muted);
            margin-top: 2px;
          }
        }

        &.methods-breakdown-card {
          flex-direction: column;
          align-items: stretch;
          justify-content: center;
          gap: 0.5rem;

          .methods-breakdown {
            display: flex;
            justify-content: space-between;

            .method-subitem {
              display: flex;
              flex-direction: column;
              .m-lbl { font-size: 0.7rem; color: var(--biolab-text-muted); }
              .m-val { font-size: 0.85rem; color: var(--biolab-text-main); }
            }
          }
          .align-right { text-align: right; }
        }
      }
    }

    /* Pestañas y Contenedor */
    .tabs-wrapper-card {
      border: 1px solid var(--biolab-border);
      background: #ffffff;
      overflow: hidden;

      .tab-pane-content {
        padding: 1.25rem 0 0;
      }
    }

    .filters-bar {
      padding: 0 1.25rem 1rem;

      .filter-form {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: center;

        .quick-presets {
          display: flex;
          gap: 0.35rem;

          button {
            height: 48px;
            font-size: 0.85rem;
            &.active-preset {
              background: #0284c7;
              color: #ffffff;
            }
          }
        }

        .search-input {
          flex: 1 1 240px;
          min-width: 200px;
        }

        .select-input {
          flex: 1 1 160px;
          min-width: 140px;
        }

        .date-input {
          flex: 1 1 140px;
          min-width: 125px;
        }
      }
    }

    /* Tablas */
    .table-container {
      overflow-x: auto;
      position: relative;
      min-height: 200px;

      .loading-shade {
        position: absolute;
        top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(255, 255, 255, 0.75);
        z-index: 5;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        color: var(--biolab-text-muted);
        font-size: 0.85rem;
      }

      .financial-table {
        width: 100%;

        th.mat-header-cell {
          background: #f8fafc;
          color: var(--biolab-text-main);
          font-weight: 700;
          font-size: 0.825rem;
          border-bottom: 2px solid var(--biolab-border);
          padding: 0.75rem 1rem;
        }

        td.mat-cell {
          padding: 0.75rem 1rem;
          border-bottom: 1px solid #f1f5f9;
          font-size: 0.875rem;
        }

        .table-row-hover:hover {
          background-color: #f8fafc;
        }
      }
    }

    .date-stack, .patient-stack {
      display: flex;
      flex-direction: column;
      .d-main { font-weight: 600; color: var(--biolab-text-main); }
      .d-sub, .patient-sub { font-size: 0.75rem; color: var(--biolab-text-muted); }
    }

    .receipt-code {
      font-family: monospace;
      font-weight: 700;
      color: #0369a1;
      background: #e0f2fe;
      padding: 3px 6px;
      border-radius: 4px;
      font-size: 0.8rem;
    }

    .order-link-pill {
      font-family: monospace;
      font-weight: 700;
      color: #0284c7;
      text-decoration: none;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      padding: 3px 6px;
      border-radius: 4px;

      &:hover {
        background: #0284c7;
        color: #ffffff;
      }
    }

    .patient-name-link {
      color: var(--biolab-text-main);
      text-decoration: none;
      &:hover { color: #0284c7; text-decoration: underline; }
    }

    .method-tag {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      text-transform: uppercase;

      &.efectivo { background: #dcfce7; color: #15803d; }
      &.transferencia { background: #e0e7ff; color: #4338ca; }
      &.tarjeta { background: #fef3c7; color: #b45309; }
      &.otros { background: #f1f5f9; color: #475569; }
    }

    .ref-text, .cashier-text {
      font-size: 0.8rem;
      color: var(--biolab-text-muted);
    }

    .amount-val {
      font-size: 0.95rem;
      font-weight: 700;
      color: #15803d;
    }

    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .text-green { color: #16a34a; }
    .text-red { color: #dc2626; }
    .font-lg { font-size: 1rem; }

    .btn-pay-row {
      height: 34px;
      font-size: 0.8rem;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }

    .empty-state {
      padding: 3rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.35rem;
      text-align: center;

      mat-icon {
        font-size: 44px;
        width: 44px;
        height: 44px;
        color: #94a3b8;
      }
      .empty-title {
        font-weight: 700;
        font-size: 1rem;
        color: var(--biolab-text-main);
        margin: 0.5rem 0 0;
      }
      .empty-sub {
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
        margin: 0;
      }
    }
  `]
})
export class PaymentListComponent implements OnInit {
  private paymentService = inject(PaymentService);
  private pdfService = inject(PdfService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  // Métricas
  readonly metrics = signal<PaymentFinancialMetrics>({
    totalCollected: 0,
    totalTransactions: 0,
    byMethod: { efectivo: 0, transferencia: 0, tarjeta: 0, otros: 0 },
    todayTotal: 0,
    monthTotal: 0,
    totalReceivable: 0,
    pendingOrdersCount: 0
  });

  // Pestaña 1: Pagos
  readonly paymentsList = signal<Payment[]>([]);
  readonly isLoadingPayments = signal<boolean>(false);
  readonly paymentsTotalCount = signal<number>(0);
  paymentsPageSize = 10;
  paymentsCurrentPage = 0;
  activePreset = signal<'today' | 'month' | 'all'>('month');

  readonly paymentsColumns: string[] = [
    'date',
    'receipt_no',
    'order',
    'patient',
    'method',
    'reference',
    'amount',
    'receiver',
    'actions'
  ];

  readonly paymentFilterForm = new FormGroup({
    search: new FormControl(''),
    method: new FormControl<PaymentMethod | ''>(''),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  // Pestaña 2: Cuentas por Cobrar
  readonly receivablesList = signal<Order[]>([]);
  readonly isLoadingReceivables = signal<boolean>(false);
  readonly receivablesTotalCount = signal<number>(0);
  receivablesPageSize = 10;
  receivablesCurrentPage = 0;

  readonly receivablesColumns: string[] = [
    'order_number',
    'created_at',
    'patient',
    'total',
    'amount_paid',
    'balance_due',
    'actions'
  ];

  readonly receivablesSearchControl = new FormControl('');

  ngOnInit(): void {
    // Establecer preset inicial de "Este Mes"
    this.setPreset('month', false);
    this.loadMetrics();
    this.loadPayments();
    this.loadReceivables();

    // Listeners reactivos
    this.paymentFilterForm.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged((p, c) => JSON.stringify(p) === JSON.stringify(c)))
      .subscribe(() => {
        this.paymentsCurrentPage = 0;
        this.loadPayments();
      });

    this.receivablesSearchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => {
        this.receivablesCurrentPage = 0;
        this.loadReceivables();
      });
  }

  async loadMetrics(): Promise<void> {
    const data = await this.paymentService.getFinancialMetrics();
    this.metrics.set(data);
  }

  async loadPayments(): Promise<void> {
    this.isLoadingPayments.set(true);
    try {
      const f = this.paymentFilterForm.value;
      const res = await this.paymentService.getPayments({
        search: f.search || undefined,
        method: (f.method as PaymentMethod) || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.paymentsPageSize,
        offset: this.paymentsCurrentPage * this.paymentsPageSize
      });
      this.paymentsList.set(res.data);
      this.paymentsTotalCount.set(res.count);
    } finally {
      this.isLoadingPayments.set(false);
    }
  }

  async loadReceivables(): Promise<void> {
    this.isLoadingReceivables.set(true);
    try {
      const res = await this.paymentService.getPendingReceivables({
        search: this.receivablesSearchControl.value || undefined,
        limit: this.receivablesPageSize,
        offset: this.receivablesCurrentPage * this.receivablesPageSize
      });
      this.receivablesList.set(res.data);
      this.receivablesTotalCount.set(res.count);
    } finally {
      this.isLoadingReceivables.set(false);
    }
  }

  onTabChange(index: number): void {
    if (index === 0) {
      this.loadPayments();
    } else {
      this.loadReceivables();
    }
    this.loadMetrics();
  }

  setPreset(preset: 'today' | 'month' | 'all', reload = true): void {
    this.activePreset.set(preset);
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (preset === 'today') {
      this.paymentFilterForm.patchValue({ startDate: todayStr, endDate: todayStr }, { emitEvent: reload });
    } else if (preset === 'month') {
      const monthStartStr = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      this.paymentFilterForm.patchValue({ startDate: monthStartStr, endDate: todayStr }, { emitEvent: reload });
    } else {
      this.paymentFilterForm.patchValue({ startDate: '', endDate: '' }, { emitEvent: reload });
    }
  }

  resetPaymentFilters(): void {
    this.activePreset.set('all');
    this.paymentFilterForm.reset({
      search: '',
      method: '',
      startDate: '',
      endDate: ''
    });
  }

  onPaymentsPageChange(event: PageEvent): void {
    this.paymentsCurrentPage = event.pageIndex;
    this.paymentsPageSize = event.pageSize;
    this.loadPayments();
  }

  onReceivablesPageChange(event: PageEvent): void {
    this.receivablesCurrentPage = event.pageIndex;
    this.receivablesPageSize = event.pageSize;
    this.loadReceivables();
  }

  openPaymentDialog(): void {
    const dialogRef = this.dialog.open(PaymentDialogComponent, {
      width: '560px',
      data: {}
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadMetrics();
        this.loadPayments();
        this.loadReceivables();
      }
    });
  }

  openPaymentDialogForOrder(order: Order): void {
    const dialogRef = this.dialog.open(PaymentDialogComponent, {
      width: '560px',
      data: { order }
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadMetrics();
        this.loadPayments();
        this.loadReceivables();
      }
    });
  }

  async downloadReceipt(pay: Payment): Promise<void> {
    try {
      const fullPayment = await this.paymentService.getPaymentById(pay.id);
      if (!fullPayment) {
        this.snackBar.open('No se pudo recuperar la información del pago.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generatePaymentVoucherPdf(fullPayment);
      doc.save(`Recibo_REC_${fullPayment.id.substring(0, 8).toUpperCase()}.pdf`);
      this.snackBar.open('Recibo de caja descargado.', 'OK', { duration: 2500 });
    } catch (err: any) {
      this.snackBar.open('Error al generar el recibo PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  async printReceipt(pay: Payment): Promise<void> {
    try {
      const fullPayment = await this.paymentService.getPaymentById(pay.id);
      if (!fullPayment) {
        this.snackBar.open('No se pudo recuperar la información del pago.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generatePaymentVoucherPdf(fullPayment);
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
    } catch (err: any) {
      this.snackBar.open('Error al abrir la vista de impresión.', 'Cerrar', { duration: 3000 });
    }
  }
}
