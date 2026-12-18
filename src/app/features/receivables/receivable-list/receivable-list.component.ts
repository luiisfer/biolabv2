import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PaymentService } from '../../../core/services/payment.service';
import { OrderService } from '../../../core/services/order.service';
import { PdfService } from '../../../core/services/pdf.service';
import { Order, PaymentStatus } from '../../../core/models';
import { PaymentDialogComponent } from '../../payments/payment-dialog/payment-dialog.component';

@Component({
  selector: 'app-receivable-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="receivables-page">
      <!-- Encabezado Principal -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Cuentas y Saldos por Cobrar</h1>
          <p class="page-subtitle">Control financiero de saldos pendientes, registro de abonos y comprobantes de cobro</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button color="primary" routerLink="/payments" class="btn-secondary">
            <mat-icon>history</mat-icon> Ver Arqueo e Historial
          </a>
          <button mat-flat-button color="primary" class="btn-primary-pay" (click)="openPaymentDialog()">
            <mat-icon>add_card</mat-icon> Registrar Cobro / Abono
          </button>
        </div>
      </div>

      <!-- Tarjetas KPI de Cartera por Cobrar -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon red">
            <mat-icon>account_balance_wallet</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value text-red">Q{{ totalReceivableAmount() | number:'1.2-2' }}</span>
            <span class="metric-label">Saldo Total por Cobrar</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon amber">
            <mat-icon>pending_actions</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ pendingAccountsCount() }}</span>
            <span class="metric-label">Cuentas con Saldo Pendiente</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon blue">
            <mat-icon>donut_large</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ partialAccountsCount() }}</span>
            <span class="metric-label">Con Abono Parcial</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon green">
            <mat-icon>point_of_sale</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ todayCollectedAmount() | number:'1.2-2' }}</span>
            <span class="metric-label">Recuperado / Cobrado Hoy</span>
          </div>
        </mat-card>
      </div>

      <!-- Barra de Filtros -->
      <mat-card class="filter-card">
        <form [formGroup]="filterForm" class="filter-form">
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar cuenta, N° orden o paciente</mat-label>
            <input matInput formControlName="search" placeholder="Ej. ORD-0001, Juan Pérez..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (filterForm.get('search')?.value) {
              <button mat-icon-button matSuffix (click)="filterForm.get('search')?.setValue('')" type="button">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="select-field" subscriptSizing="dynamic">
            <mat-label>Estado de Cuenta</mat-label>
            <mat-select formControlName="statusFilter">
              <mat-option value="CON_SALDO">Todas con saldo pendiente</mat-option>
              <mat-option value="PENDIENTE">Sin abonos (Pendiente total)</mat-option>
              <mat-option value="PARCIAL">Con abono parcial</mat-option>
              <mat-option value="PAGADO">Cuentas ya liquidadas</mat-option>
              <mat-option value="TODAS">Todas las cuentas</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="date-field" subscriptSizing="dynamic">
            <mat-label>Fecha Desde</mat-label>
            <input matInput type="date" formControlName="startDate" />
          </mat-form-field>

          <mat-form-field appearance="outline" class="date-field" subscriptSizing="dynamic">
            <mat-label>Fecha Hasta</mat-label>
            <input matInput type="date" formControlName="endDate" />
          </mat-form-field>

          <button mat-button color="warn" type="button" class="btn-clear" (click)="resetFilters()">
            <mat-icon>restart_alt</mat-icon> Limpiar
          </button>
        </form>
      </mat-card>

      <!-- Tabla de Cuentas por Cobrar -->
      <mat-card class="table-card">
        @if (isLoading()) {
          <div class="loading-overlay">
            <mat-progress-spinner diameter="44" mode="indeterminate"></mat-progress-spinner>
            <span>Cargando cartera de cuentas por cobrar...</span>
          </div>
        }

        <div class="table-container desktop-only-table">
          <table mat-table [dataSource]="receivables()" class="receivables-table">
            <!-- N° Orden / Referencia -->
            <ng-container matColumnDef="order_number">
              <th mat-header-cell *matHeaderCellDef>N° Orden</th>
              <td mat-cell *matCellDef="let ord">
                <a [routerLink]="['/orders', ord.id]" class="order-link-pill" matTooltip="Ver orden clínica asociada">
                  {{ ord.order_number }}
                </a>
              </td>
            </ng-container>

            <!-- Fecha Emisión -->
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef>Fecha Emisión</th>
              <td mat-cell *matCellDef="let ord">
                <div class="date-stack">
                  <span class="d-main">{{ ord.created_at | date:'dd/MM/yyyy' }}</span>
                  <span class="d-sub">{{ ord.created_at | date:'HH:mm' }}</span>
                </div>
              </td>
            </ng-container>

            <!-- Paciente y Contacto -->
            <ng-container matColumnDef="patient">
              <th mat-header-cell *matHeaderCellDef>Paciente / Contacto</th>
              <td mat-cell *matCellDef="let ord">
                <div class="patient-stack">
                  <a [routerLink]="['/patients', ord.patient_id]" class="patient-link">
                    <strong>{{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}</strong>
                  </a>
                  <span class="patient-sub">
                    {{ ord.patient?.code }} • Tel: {{ ord.patient?.phone || 'Sin teléfono' }}
                  </span>
                </div>
              </td>
            </ng-container>

            <!-- Total Facturado -->
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef class="text-right">Total Orden</th>
              <td mat-cell *matCellDef="let ord" class="text-right">
                <span class="money-total">Q{{ ord.total | number:'1.2-2' }}</span>
              </td>
            </ng-container>

            <!-- Abonado -->
            <ng-container matColumnDef="amount_paid">
              <th mat-header-cell *matHeaderCellDef class="text-right">Abonado</th>
              <td mat-cell *matCellDef="let ord" class="text-right">
                <span class="money-paid">Q{{ ord.amount_paid | number:'1.2-2' }}</span>
              </td>
            </ng-container>

            <!-- Saldo por Cobrar -->
            <ng-container matColumnDef="balance_due">
              <th mat-header-cell *matHeaderCellDef class="text-right">Saldo por Cobrar</th>
              <td mat-cell *matCellDef="let ord" class="text-right">
                <strong class="money-balance" [ngClass]="ord.balance_due > 0 ? 'debt' : 'cleared'">
                  Q{{ ord.balance_due | number:'1.2-2' }}
                </strong>
              </td>
            </ng-container>

            <!-- Estado de Pago -->
            <ng-container matColumnDef="payment_status">
              <th mat-header-cell *matHeaderCellDef class="text-center">Estado Pago</th>
              <td mat-cell *matCellDef="let ord" class="text-center">
                <span class="payment-pill" [ngClass]="getPaymentStatusClass(ord.payment_status)">
                  {{ ord.payment_status }}
                </span>
              </td>
            </ng-container>

            <!-- Acciones Financieras -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Acciones de Cobro</th>
              <td mat-cell *matCellDef="let ord" class="text-right actions-col">
                <div class="actions-group">
                  @if (ord.balance_due > 0) {
                    <button mat-flat-button color="primary" class="btn-collect" (click)="openPaymentDialog(ord)">
                      <mat-icon>payments</mat-icon> Cobrar
                    </button>
                  } @else {
                    <span class="paid-check-label">
                      <mat-icon>verified</mat-icon> Liquidada
                    </span>
                  }
                  <button mat-icon-button color="primary" (click)="downloadReceipt(ord)" matTooltip="Descargar Comprobante Financiero (PDF)">
                    <mat-icon>picture_as_pdf</mat-icon>
                  </button>
                  <button mat-icon-button (click)="printReceipt(ord)" matTooltip="Imprimir Comprobante">
                    <mat-icon>print</mat-icon>
                  </button>
                </div>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="row-hover"></tr>

            <tr class="mat-row" *matNoDataRow>
              <td class="mat-cell" [attr.colspan]="displayedColumns.length">
                <div class="empty-state">
                  <mat-icon>verified</mat-icon>
                  <p class="empty-title">No hay cuentas por cobrar con los filtros seleccionados</p>
                  <p class="empty-sub">Todas las cuentas activas están al día o ajuste el filtro de estado.</p>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Tarjetas Operativas para Móviles -->
        <div class="mobile-cards-list">
          @if (receivables().length === 0 && !isLoading()) {
            <div class="empty-state">
              <mat-icon>verified</mat-icon>
              <p class="empty-title">No hay cuentas por cobrar</p>
              <p class="empty-sub">Todas las cuentas activas están al día.</p>
            </div>
          }

          @for (ord of receivables(); track ord.id) {
            <div class="mobile-data-card">
              <div class="m-card-header">
                <a [routerLink]="['/orders', ord.id]" class="order-link-pill">
                  {{ ord.order_number }}
                </a>
                <span class="payment-pill" [ngClass]="getPaymentStatusClass(ord.payment_status)">
                  {{ ord.payment_status }}
                </span>
              </div>

              <div class="m-card-body">
                <a [routerLink]="['/patients', ord.patient_id]" class="m-card-title">
                  {{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}
                </a>
                <span class="m-card-subtitle">
                  {{ ord.patient?.code }} • Tel: {{ ord.patient?.phone || 'Sin teléfono' }} • {{ ord.created_at | date:'dd/MM/yyyy HH:mm' }}
                </span>
              </div>

              <div class="m-card-grid">
                <div class="m-field">
                  <span class="m-label">Total / Abonado</span>
                  <span class="m-val">
                    Q{{ ord.total | number:'1.2-2' }} / <span class="money-paid">Q{{ ord.amount_paid | number:'1.2-2' }}</span>
                  </span>
                </div>
                <div class="m-field">
                  <span class="m-label">Saldo por Cobrar</span>
                  <span class="m-val money-balance" [ngClass]="ord.balance_due > 0 ? 'debt' : 'cleared'">
                    Q{{ ord.balance_due | number:'1.2-2' }}
                  </span>
                </div>
              </div>

              <div class="m-card-actions">
                @if (ord.balance_due > 0) {
                  <button mat-flat-button color="primary" class="btn-m-grow" (click)="openPaymentDialog(ord)">
                    <mat-icon>payments</mat-icon> Cobrar Saldo
                  </button>
                }
                <button mat-stroked-button color="primary" (click)="downloadReceipt(ord)">
                  <mat-icon>picture_as_pdf</mat-icon> PDF
                </button>
                <button mat-icon-button (click)="printReceipt(ord)" aria-label="Imprimir">
                  <mat-icon>print</mat-icon>
                </button>
              </div>
            </div>
          }
        </div>

        <mat-paginator
          [length]="totalCount()"
          [pageSize]="pageSize"
          [pageSizeOptions]="[10, 25, 50]"
          (page)="onPageChange($event)"
          showFirstLastButtons>
        </mat-paginator>
      </mat-card>
    </div>
  `,
  styles: [`
    .receivables-page {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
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

        @media (max-width: 640px) {
          font-size: 1.35rem;
        }
      }

      .page-subtitle {
        font-size: 0.9rem;
        color: var(--biolab-text-muted);
        margin: 0.25rem 0 0;

        @media (max-width: 640px) {
          font-size: 0.8rem;
        }
      }

      .header-actions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;

        @media (max-width: 540px) {
          width: 100%;
          button, a {
            flex: 1 1 auto;
            justify-content: center;
          }
        }

        .btn-primary-pay, .btn-secondary {
          height: 44px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
        }
      }
    }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;

      @media (max-width: 540px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem;
      }

      .metric-card {
        padding: 1.15rem;
        display: flex;
        align-items: center;
        gap: 1rem;
        border: 1px solid var(--biolab-border);
        background: #ffffff;

        @media (max-width: 540px) {
          padding: 0.85rem;
          gap: 0.65rem;
        }

        .metric-icon {
          width: 48px;
          height: 48px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;

          mat-icon { font-size: 26px; width: 26px; height: 26px; }

          &.red { background: #fee2e2; color: #dc2626; }
          &.amber { background: #fef3c7; color: #d97706; }
          &.blue { background: #e0f2fe; color: #0284c7; }
          &.green { background: #dcfce7; color: #16a34a; }
        }

        .metric-info {
          display: flex;
          flex-direction: column;

          .metric-value {
            font-size: 1.45rem;
            font-weight: 700;
            color: var(--biolab-text-main);
            line-height: 1.2;

            &.text-red { color: #dc2626; }
          }
          .metric-label {
            font-size: 0.775rem;
            color: var(--biolab-text-muted);
            margin-top: 2px;
          }
        }
      }
    }

    .filter-card {
      padding: 1rem 1.25rem;
      border: 1px solid var(--biolab-border);
      background: #ffffff;

      .filter-form {
        display: flex;
        flex-wrap: wrap;
        gap: 0.85rem;
        align-items: center;

        .search-field { flex: 2 1 260px; min-width: 240px; }
        .select-field { flex: 1 1 210px; min-width: 195px; }
        .date-field { flex: 1 1 180px; min-width: 175px; }
        .btn-clear { height: 48px; }

        @media (max-width: 640px) {
          .search-field, .select-field, .date-field {
            flex: 1 1 100%;
            min-width: 0;
            width: 100%;
          }
          .btn-clear { width: 100%; }
        }
      }
    }

    .table-card {
      border: 1px solid var(--biolab-border);
      background: #ffffff;
      overflow: hidden;
      position: relative;

      .loading-overlay {
        position: absolute;
        inset: 0;
        background: rgba(255, 255, 255, 0.78);
        z-index: 10;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        color: var(--biolab-text-muted);
      }

      .table-container { overflow-x: auto; }

      .receivables-table {
        width: 100%;

        th.mat-header-cell {
          background: #f8fafc;
          color: var(--biolab-text-main);
          font-weight: 700;
          font-size: 0.825rem;
          border-bottom: 2px solid var(--biolab-border);
          padding: 0.85rem 1rem;
          white-space: nowrap;
          vertical-align: middle;
        }

        td.mat-cell {
          padding: 0.8rem 1rem;
          border-bottom: 1px solid #f1f5f9;
          font-size: 0.875rem;
          vertical-align: middle;
        }

        .row-hover:hover {
          background: #f8fafc;
        }
      }
    }

    .order-link-pill {
      display: inline-block;
      white-space: nowrap;
      font-family: monospace;
      font-weight: 700;
      color: #0284c7;
      text-decoration: none;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      padding: 4px 8px;
      border-radius: 6px;
      font-size: 0.85rem;

      &:hover {
        background: #0284c7;
        color: #ffffff;
      }
    }

    .date-stack, .patient-stack {
      display: flex;
      flex-direction: column;
      gap: 2px;

      .d-main { font-weight: 600; color: var(--biolab-text-main); }
      .d-sub, .patient-sub { font-size: 0.75rem; color: var(--biolab-text-muted); }
      .patient-link {
        color: var(--biolab-text-main);
        text-decoration: none;
        &:hover { color: #0284c7; text-decoration: underline; }
      }
    }

    .money-total { font-weight: 600; color: var(--biolab-text-main); }
    .money-paid { font-weight: 600; color: #16a34a; }
    .money-balance {
      font-size: 0.975rem;
      font-weight: 700;
      &.debt { color: #dc2626; }
      &.cleared { color: #16a34a; }
    }

    .payment-pill {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 700;
      white-space: nowrap;

      &.payment-pagado { background: #dcfce7; color: #15803d; }
      &.payment-parcial { background: #fef3c7; color: #b45309; }
      &.payment-pendiente { background: #fee2e2; color: #b91c1c; }
    }

    .actions-col {
      white-space: nowrap;

      .actions-group {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.3rem;
      }

      .btn-collect {
        height: 34px;
        font-size: 0.8rem;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
      }

      .paid-check-label {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        font-size: 0.78rem;
        font-weight: 700;
        color: #15803d;
        margin-right: 0.35rem;
        mat-icon { font-size: 16px; width: 16px; height: 16px; }
      }
    }

    .text-right { text-align: right; }
    .text-center { text-align: center; }

    .empty-state {
      padding: 3rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.4rem;
      text-align: center;

      mat-icon { font-size: 46px; width: 46px; height: 46px; color: #10b981; }
      .empty-title { font-weight: 700; font-size: 1rem; color: var(--biolab-text-main); margin: 0.35rem 0 0; }
      .empty-sub { font-size: 0.85rem; color: var(--biolab-text-muted); margin: 0; }
    }
  `]
})
export class ReceivableListComponent implements OnInit {
  private paymentService = inject(PaymentService);
  private orderService = inject(OrderService);
  private pdfService = inject(PdfService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private route = inject(ActivatedRoute);

  readonly displayedColumns: string[] = [
    'order_number',
    'date',
    'patient',
    'total',
    'amount_paid',
    'balance_due',
    'payment_status',
    'actions'
  ];

  readonly receivables = signal<Order[]>([]);
  readonly totalCount = signal<number>(0);
  readonly isLoading = signal<boolean>(false);

  // KPIs
  readonly totalReceivableAmount = signal<number>(0);
  readonly pendingAccountsCount = signal<number>(0);
  readonly partialAccountsCount = signal<number>(0);
  readonly todayCollectedAmount = signal<number>(0);

  pageSize = 10;
  currentPage = 0;

  readonly filterForm = new FormGroup({
    search: new FormControl(''),
    statusFilter: new FormControl<'CON_SALDO' | 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'TODAS'>('CON_SALDO'),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  ngOnInit(): void {
    const preSearch = this.route.snapshot.queryParams['search'];
    if (preSearch) {
      this.filterForm.patchValue({ search: preSearch, statusFilter: 'TODAS' }, { emitEvent: false });
    }

    this.loadPortfolioMetrics();
    this.loadReceivables();

    this.filterForm.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)))
      .subscribe(() => {
        this.currentPage = 0;
        this.loadReceivables();
      });
  }

  async loadPortfolioMetrics(): Promise<void> {
    const [finMetrics, allOpen] = await Promise.all([
      this.paymentService.getFinancialMetrics(),
      this.paymentService.getPendingReceivables({ statusFilter: 'CON_SALDO', limit: 500 })
    ]);

    this.totalReceivableAmount.set(finMetrics.totalReceivable);
    this.pendingAccountsCount.set(finMetrics.pendingOrdersCount);
    this.todayCollectedAmount.set(finMetrics.todayTotal);
    this.partialAccountsCount.set(allOpen.data.filter(o => o.payment_status === 'PARCIAL').length);
  }

  async loadReceivables(): Promise<void> {
    this.isLoading.set(true);
    try {
      const f = this.filterForm.value;
      const res = await this.paymentService.getPendingReceivables({
        search: f.search || undefined,
        statusFilter: f.statusFilter || 'CON_SALDO',
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.pageSize,
        offset: this.currentPage * this.pageSize
      });

      this.receivables.set(res.data);
      this.totalCount.set(res.count);
    } catch (err: any) {
      this.snackBar.open('Error cargando cuentas por cobrar: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadReceivables();
  }

  resetFilters(): void {
    this.filterForm.reset({
      search: '',
      statusFilter: 'CON_SALDO',
      startDate: '',
      endDate: ''
    });
  }

  getPaymentStatusClass(status: PaymentStatus): string {
    switch (status) {
      case 'PAGADO': return 'payment-pagado';
      case 'PARCIAL': return 'payment-parcial';
      case 'PENDIENTE': return 'payment-pendiente';
      default: return '';
    }
  }

  openPaymentDialog(order?: Order): void {
    const dialogRef = this.dialog.open(PaymentDialogComponent, {
      width: '560px',
      data: order ? { order } : {}
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadPortfolioMetrics();
        this.loadReceivables();
      }
    });
  }

  async downloadReceipt(order: Order): Promise<void> {
    try {
      const fullOrder = await this.orderService.getOrderById(order.id);
      if (!fullOrder) {
        this.snackBar.open('No se pudo recuperar el detalle de la cuenta.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generateOrderReceiptPdf(fullOrder);
      doc.save(`Estado_Cuenta_${fullOrder.order_number}.pdf`);
      this.snackBar.open(`Comprobante ${fullOrder.order_number} descargado.`, 'OK', { duration: 2500 });
    } catch (err: any) {
      this.snackBar.open('Error al generar comprobante PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  async printReceipt(order: Order): Promise<void> {
    try {
      const fullOrder = await this.orderService.getOrderById(order.id);
      if (!fullOrder) return;
      const doc = await this.pdfService.generateOrderReceiptPdf(fullOrder);
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
    } catch {
      this.snackBar.open('Error al abrir vista de impresión.', 'Cerrar', { duration: 3000 });
    }
  }
}
