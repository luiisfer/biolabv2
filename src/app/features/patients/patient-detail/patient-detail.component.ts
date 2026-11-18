import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PatientService, PatientFinancialSummary } from '../../../core/services/patient.service';
import { Patient, Order, Payment } from '../../../core/models';
import { PatientFormDialogComponent } from '../patient-form-dialog/patient-form-dialog.component';

@Component({
  selector: 'app-patient-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatTableModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="patient-detail-page">
      <!-- Barra superior de navegación y acciones -->
      <div class="top-nav-bar">
        <button mat-button routerLink="/patients" class="back-button">
          <mat-icon>arrow_back</mat-icon> Volver al Listado
        </button>
        <div class="actions-group">
          <button mat-stroked-button color="primary" (click)="openEditDialog()" [disabled]="!patient()">
            <mat-icon>edit</mat-icon> Editar Datos
          </button>
          <button mat-flat-button color="primary" routerLink="/orders/new" [queryParams]="{ patientId: patient()?.id }">
            <mat-icon>add_shopping_cart</mat-icon> Nueva Orden
          </button>
        </div>
      </div>

      @if (isLoading()) {
        <div class="loading-state">
          <mat-progress-spinner mode="indeterminate" diameter="48"></mat-progress-spinner>
          <p>Cargando información clínica del paciente...</p>
        </div>
      } @else if (patient()) {
        <!-- Cabecera del Paciente -->
        <div class="patient-header-card medical-card">
          <div class="patient-profile-summary">
            <div class="avatar-box" [ngClass]="patient()!.gender === 'M' ? 'male' : 'female'">
              <mat-icon>{{ patient()!.gender === 'M' ? 'face' : 'face_3' }}</mat-icon>
            </div>
            <div class="profile-text">
              <div class="name-row">
                <h1 class="patient-full-name">{{ patient()!.last_names }}, {{ patient()!.first_names }}</h1>
                <span class="status-badge" [ngClass]="patient()!.is_active ? 'status-validado' : 'status-borrador'">
                  {{ patient()!.is_active ? 'Activo' : 'Inactivo' }}
                </span>
              </div>
              <div class="meta-row">
                <span class="meta-item"><mat-icon>tag</mat-icon> <strong>{{ patient()!.code }}</strong></span>
                <span class="meta-item"><mat-icon>badge</mat-icon> {{ patient()!.identification_document || 'Sin DPI' }}</span>
                <span class="meta-item"><mat-icon>cake</mat-icon> {{ patient()!.birth_date }} ({{ patient()!.age }} años)</span>
                <span class="meta-item">
                  <mat-icon>{{ patient()!.gender === 'M' ? 'male' : 'female' }}</mat-icon>
                  {{ patient()!.gender === 'M' ? 'Masculino' : 'Femenino' }}
                </span>
                @if (patient()!.phone) {
                  <span class="meta-item"><mat-icon>phone</mat-icon> {{ patient()!.phone }}</span>
                }
                @if (patient()!.email) {
                  <span class="meta-item"><mat-icon>email</mat-icon> {{ patient()!.email }}</span>
                }
              </div>
            </div>
          </div>
        </div>

        <!-- Tarjetas de Resumen Financiero del Paciente -->
        <div class="financial-grid">
          <div class="kpi-card">
            <div class="kpi-icon bg-blue"><mat-icon>receipt_long</mat-icon></div>
            <div class="kpi-data">
              <span class="kpi-label">Total Órdenes</span>
              <span class="kpi-value">{{ financialSummary()?.totalOrdersCount || 0 }}</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon bg-indigo"><mat-icon>point_of_sale</mat-icon></div>
            <div class="kpi-data">
              <span class="kpi-label">Total Facturado</span>
              <span class="kpi-value">Q{{ (financialSummary()?.totalBilled || 0) | number:'1.2-2' }}</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon bg-emerald"><mat-icon>paid</mat-icon></div>
            <div class="kpi-data">
              <span class="kpi-label">Total Abonado</span>
              <span class="kpi-value">Q{{ (financialSummary()?.totalPaid || 0) | number:'1.2-2' }}</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon" [ngClass]="(financialSummary()?.totalBalanceDue || 0) > 0 ? 'bg-rose' : 'bg-slate'">
              <mat-icon>account_balance_wallet</mat-icon>
            </div>
            <div class="kpi-data">
              <span class="kpi-label">Saldo Pendiente</span>
              <span class="kpi-value" [ngClass]="(financialSummary()?.totalBalanceDue || 0) > 0 ? 'text-danger' : ''">
                Q{{ (financialSummary()?.totalBalanceDue || 0) | number:'1.2-2' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Pestañas de Historial Clínico y Financiero -->
        <mat-card class="detail-tabs-card">
          <mat-tab-group animationDuration="200ms">
            <!-- PESTAÑA 1: HISTORIAL DE ÓRDENES -->
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="tab-icon">receipt_long</mat-icon>
                Historial de Órdenes ({{ orders().length }})
              </ng-template>
              <div class="tab-content">
                @if (orders().length === 0) {
                  <div class="empty-tab-state">
                    <mat-icon>description</mat-icon>
                    <p>El paciente aún no cuenta con órdenes registradas.</p>
                  </div>
                } @else {
                  <div class="biolab-table-container">
                    <table mat-table [dataSource]="orders()" class="mat-elevation-z0">
                      <!-- Número de Orden -->
                      <ng-container matColumnDef="order_number">
                        <th mat-header-cell *matHeaderCellDef>No. Orden</th>
                        <td mat-cell *matCellDef="let ord">
                          <strong>{{ ord.order_number }}</strong>
                        </td>
                      </ng-container>

                      <!-- Fecha -->
                      <ng-container matColumnDef="created_at">
                        <th mat-header-cell *matHeaderCellDef>Fecha de Ingreso</th>
                        <td mat-cell *matCellDef="let ord">{{ ord.created_at | date:'dd/MM/yyyy HH:mm' }}</td>
                      </ng-container>

                      <!-- Estado Clínico -->
                      <ng-container matColumnDef="test_status">
                        <th mat-header-cell *matHeaderCellDef>Estado Clínico</th>
                        <td mat-cell *matCellDef="let ord">
                          <span class="status-badge" [ngClass]="'status-' + ord.test_status.toLowerCase().replace('_', '-')">
                            {{ ord.test_status }}
                          </span>
                        </td>
                      </ng-container>

                      <!-- Total y Saldo -->
                      <ng-container matColumnDef="total">
                        <th mat-header-cell *matHeaderCellDef>Total</th>
                        <td mat-cell *matCellDef="let ord">Q{{ ord.total | number:'1.2-2' }}</td>
                      </ng-container>

                      <ng-container matColumnDef="balance_due">
                        <th mat-header-cell *matHeaderCellDef>Saldo</th>
                        <td mat-cell *matCellDef="let ord">
                          <span [style.color]="ord.balance_due > 0 ? '#b91c1c' : '#15803d'">
                            Q{{ ord.balance_due | number:'1.2-2' }}
                          </span>
                        </td>
                      </ng-container>

                      <!-- Estado Pago -->
                      <ng-container matColumnDef="payment_status">
                        <th mat-header-cell *matHeaderCellDef>Estado Pago</th>
                        <td mat-cell *matCellDef="let ord">
                          <span class="status-badge" [ngClass]="'status-' + ord.payment_status.toLowerCase()">
                            {{ ord.payment_status }}
                          </span>
                        </td>
                      </ng-container>

                      <!-- Acciones -->
                      <ng-container matColumnDef="actions">
                        <th mat-header-cell *matHeaderCellDef>Acción</th>
                        <td mat-cell *matCellDef="let ord">
                          <button mat-icon-button color="primary" [routerLink]="['/orders', ord.id]">
                            <mat-icon>visibility</mat-icon>
                          </button>
                        </td>
                      </ng-container>

                      <tr mat-header-row *matHeaderRowDef="orderColumns"></tr>
                      <tr mat-row *matRowDef="let row; columns: orderColumns;"></tr>
                    </table>
                  </div>
                }
              </div>
            </mat-tab>

            <!-- PESTAÑA 2: HISTORIAL DE PAGOS Y ABONOS -->
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="tab-icon">payments</mat-icon>
                Historial de Pagos ({{ payments().length }})
              </ng-template>
              <div class="tab-content">
                @if (payments().length === 0) {
                  <div class="empty-tab-state">
                    <mat-icon>point_of_sale</mat-icon>
                    <p>No se registran pagos o abonos para este paciente.</p>
                  </div>
                } @else {
                  <div class="biolab-table-container">
                    <table mat-table [dataSource]="payments()" class="mat-elevation-z0">
                      <ng-container matColumnDef="payment_date">
                        <th mat-header-cell *matHeaderCellDef>Fecha y Hora</th>
                        <td mat-cell *matCellDef="let pay">{{ pay.payment_date | date:'dd/MM/yyyy HH:mm' }}</td>
                      </ng-container>

                      <ng-container matColumnDef="order_number">
                        <th mat-header-cell *matHeaderCellDef>Orden Aplicada</th>
                        <td mat-cell *matCellDef="let pay">{{ pay.order?.order_number || '--' }}</td>
                      </ng-container>

                      <ng-container matColumnDef="payment_method">
                        <th mat-header-cell *matHeaderCellDef>Método</th>
                        <td mat-cell *matCellDef="let pay">
                          <span class="status-badge status-en-proceso">{{ pay.payment_method }}</span>
                        </td>
                      </ng-container>

                      <ng-container matColumnDef="reference_code">
                        <th mat-header-cell *matHeaderCellDef>No. Referencia</th>
                        <td mat-cell *matCellDef="let pay">{{ pay.reference_code || 'N/A' }}</td>
                      </ng-container>

                      <ng-container matColumnDef="amount">
                        <th mat-header-cell *matHeaderCellDef>Monto Abonado</th>
                        <td mat-cell *matCellDef="let pay">
                          <strong style="color: #047857;">Q{{ pay.amount | number:'1.2-2' }}</strong>
                        </td>
                      </ng-container>

                      <ng-container matColumnDef="received_by">
                        <th mat-header-cell *matHeaderCellDef>Receptor</th>
                        <td mat-cell *matCellDef="let pay">{{ pay.receiver?.full_name || 'Caja' }}</td>
                      </ng-container>

                      <tr mat-header-row *matHeaderRowDef="paymentColumns"></tr>
                      <tr mat-row *matRowDef="let row; columns: paymentColumns;"></tr>
                    </table>
                  </div>
                }
              </div>
            </mat-tab>

            <!-- PESTAÑA 3: OBSERVACIONES Y DOMICILIO -->
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="tab-icon">info</mat-icon>
                Información Demográfica y Notas
              </ng-template>
              <div class="tab-content notes-section">
                <div class="info-group">
                  <h3>Dirección Domiciliar</h3>
                  <p>{{ patient()!.address || 'No registrada' }}</p>
                </div>
                <mat-divider></mat-divider>
                <div class="info-group">
                  <h3>Observaciones Clínicas / Antecedentes</h3>
                  <p>{{ patient()!.notes || 'Sin observaciones registradas para este paciente.' }}</p>
                </div>
              </div>
            </mat-tab>
          </mat-tab-group>
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .patient-detail-page {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }
    .top-nav-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      .back-button {
        color: var(--biolab-text-muted);
      }
      .actions-group {
        display: flex;
        gap: 0.75rem;
      }
    }
    .loading-state {
      text-align: center;
      padding: 3rem;
      color: var(--biolab-text-muted);
    }
    .patient-header-card {
      .patient-profile-summary {
        display: flex;
        align-items: center;
        gap: 1.5rem;
        flex-wrap: wrap;

        .avatar-box {
          width: 72px;
          height: 72px;
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;

          mat-icon {
            font-size: 40px;
            width: 40px;
            height: 40px;
          }

          &.male {
            background-color: #e0f2fe;
            color: #0284c7;
          }
          &.female {
            background-color: #fce7f3;
            color: #db2777;
          }
        }

        .profile-text {
          flex: 1;

          .name-row {
            display: flex;
            align-items: center;
            gap: 1rem;
            margin-bottom: 0.5rem;

            .patient-full-name {
              font-size: 1.5rem;
              font-weight: 700;
              margin: 0;
              color: var(--biolab-text-main);
            }
          }

          .meta-row {
            display: flex;
            flex-wrap: wrap;
            gap: 1.25rem;
            font-size: 0.85rem;
            color: var(--biolab-text-muted);

            .meta-item {
              display: flex;
              align-items: center;
              gap: 0.3rem;

              mat-icon {
                font-size: 16px;
                width: 16px;
                height: 16px;
              }
            }
          }
        }
      }
    }

    .financial-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;

      .kpi-card {
        background: #ffffff;
        border: 1px solid var(--biolab-border);
        border-radius: 8px;
        padding: 1rem;
        display: flex;
        align-items: center;
        gap: 0.85rem;

        .kpi-icon {
          width: 42px;
          height: 42px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;

          mat-icon {
            font-size: 22px;
            color: #ffffff;
          }

          &.bg-blue { background-color: #0284c7; }
          &.bg-indigo { background-color: #6366f1; }
          &.bg-emerald { background-color: #10b981; }
          &.bg-rose { background-color: #ef4444; }
          &.bg-slate { background-color: #64748b; }
        }

        .kpi-data {
          display: flex;
          flex-direction: column;

          .kpi-label {
            font-size: 0.75rem;
            font-weight: 600;
            color: var(--biolab-text-muted);
            text-transform: uppercase;
          }
          .kpi-value {
            font-size: 1.25rem;
            font-weight: 700;
            color: var(--biolab-text-main);

            &.text-danger {
              color: #b91c1c;
            }
          }
        }
      }
    }

    .detail-tabs-card {
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      overflow: hidden;

      .tab-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        margin-right: 0.35rem;
      }

      .tab-content {
        padding: 1.5rem;

        .empty-tab-state {
          text-align: center;
          padding: 2.5rem 1rem;
          color: var(--biolab-text-muted);

          mat-icon {
            font-size: 40px;
            width: 40px;
            height: 40px;
            opacity: 0.4;
          }
        }
      }

      .notes-section {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;

        .info-group {
          h3 {
            font-size: 0.9rem;
            font-weight: 600;
            color: var(--biolab-text-main);
            margin: 0 0 0.5rem;
          }
          p {
            font-size: 0.875rem;
            color: var(--biolab-text-muted);
            margin: 0;
            line-height: 1.5;
          }
        }
      }
    }
  `]
})
export class PatientDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private patientService = inject(PatientService);
  private dialog = inject(MatDialog);

  readonly patientId = signal<string | null>(null);
  readonly patient = signal<Patient | null>(null);
  readonly financialSummary = signal<PatientFinancialSummary | null>(null);
  readonly orders = signal<Order[]>([]);
  readonly payments = signal<Payment[]>([]);
  readonly isLoading = signal<boolean>(true);

  readonly orderColumns: string[] = ['order_number', 'created_at', 'test_status', 'total', 'balance_due', 'payment_status', 'actions'];
  readonly paymentColumns: string[] = ['payment_date', 'order_number', 'payment_method', 'reference_code', 'amount', 'received_by'];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.patientId.set(id);
      this.loadPatientData(id);
    }
  }

  async loadPatientData(id: string): Promise<void> {
    this.isLoading.set(true);
    const [patientRes, summary, ords, pays] = await Promise.all([
      this.patientService.getPatientById(id),
      this.patientService.getPatientFinancialSummary(id),
      this.patientService.getPatientOrders(id),
      this.patientService.getPatientPayments(id)
    ]);

    this.isLoading.set(false);
    if (patientRes.data) {
      this.patient.set(patientRes.data);
      this.financialSummary.set(summary);
      this.orders.set(ords);
      this.payments.set(pays);
    }
  }

  openEditDialog(): void {
    const current = this.patient();
    if (!current) return;

    const dialogRef = this.dialog.open(PatientFormDialogComponent, {
      width: '680px',
      data: { patient: current }
    });

    dialogRef.afterClosed().subscribe((updated: Patient | null) => {
      if (updated) {
        this.patient.set(updated);
      }
    });
  }
}
