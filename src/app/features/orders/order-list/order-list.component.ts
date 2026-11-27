import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { OrderService } from '../../../core/services/order.service';
import { PdfService } from '../../../core/services/pdf.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { Order, PaymentStatus, TestStatus } from '../../../core/models';

@Component({
  selector: 'app-order-list',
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
    MatChipsModule,
    MatTooltipModule,
    MatMenuModule,
    MatDividerModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="orders-page">
      <!-- Encabezado Principal -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Órdenes de Laboratorio Clínico</h1>
          <p class="page-subtitle">Gestión de ingresos de pacientes, seguimiento analítico y emisión de comprobantes</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button color="primary" routerLink="/orders/new" class="btn-new-order">
            <mat-icon>add_circle</mat-icon> Nueva Orden
          </button>
        </div>
      </div>

      <!-- Tarjetas de Métricas Rápidas -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon blue">
            <mat-icon>receipt_long</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ totalOrdersCount() }}</span>
            <span class="metric-label">Total Órdenes Registradas</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon green">
            <mat-icon>check_circle</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ paidOrdersCount() }}</span>
            <span class="metric-label">Órdenes Pagadas</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon red">
            <mat-icon>pending_actions</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ pendingBalanceCount() }}</span>
            <span class="metric-label">Con Saldo Pendiente</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon amber">
            <mat-icon>payments</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ totalBalanceDue() | number:'1.2-2' }}</span>
            <span class="metric-label">Saldo Total por Cobrar</span>
          </div>
        </mat-card>
      </div>

      <!-- Barra de Filtros y Búsqueda -->
      <mat-card class="filter-card">
        <form [formGroup]="filterForm" class="filter-form">
          <!-- Búsqueda por texto -->
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar orden o paciente</mat-label>
            <input matInput formControlName="search" placeholder="Ej. ORD-0001, Juan Pérez..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (filterForm.get('search')?.value) {
              <button mat-icon-button matSuffix (click)="filterForm.get('search')?.setValue('')" type="button">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <!-- Estado de Pago -->
          <mat-form-field appearance="outline" class="select-field" subscriptSizing="dynamic">
            <mat-label>Estado de Pago</mat-label>
            <mat-select formControlName="paymentStatus">
              <mat-option value="">Todos los pagos</mat-option>
              <mat-option value="PENDIENTE">Pendiente</mat-option>
              <mat-option value="PARCIAL">Abono Parcial</mat-option>
              <mat-option value="PAGADO">Totalmente Pagado</mat-option>
            </mat-select>
          </mat-form-field>

          <!-- Estado de Estudios -->
          <mat-form-field appearance="outline" class="select-field" subscriptSizing="dynamic">
            <mat-label>Estado de Pruebas</mat-label>
            <mat-select formControlName="testStatus">
              <mat-option value="">Todos los estados</mat-option>
              <mat-option value="PENDIENTE">Pendiente</mat-option>
              <mat-option value="EN_PROCESO">En Proceso</mat-option>
              <mat-option value="COMPLETADO">Completado</mat-option>
              <mat-option value="VALIDADO">Validado</mat-option>
              <mat-option value="ENTREGADO">Entregado</mat-option>
            </mat-select>
          </mat-form-field>

          <!-- Fecha Desde -->
          <mat-form-field appearance="outline" class="date-field" subscriptSizing="dynamic">
            <mat-label>Fecha Desde</mat-label>
            <input matInput type="date" formControlName="startDate" />
          </mat-form-field>

          <!-- Fecha Hasta -->
          <mat-form-field appearance="outline" class="date-field" subscriptSizing="dynamic">
            <mat-label>Fecha Hasta</mat-label>
            <input matInput type="date" formControlName="endDate" />
          </mat-form-field>

          <!-- Botón Limpiar Filtros -->
          <button mat-button color="warn" type="button" class="btn-clear" (click)="resetFilters()" matTooltip="Restablecer filtros">
            <mat-icon>restart_alt</mat-icon> Limpiar
          </button>
        </form>
      </mat-card>

      <!-- Tabla de Órdenes -->
      <mat-card class="table-card">
        @if (isLoading()) {
          <div class="loading-overlay">
            <mat-progress-spinner diameter="48" mode="indeterminate"></mat-progress-spinner>
            <span>Cargando órdenes de laboratorio...</span>
          </div>
        }

        <div class="table-container">
          <table mat-table [dataSource]="orders()" class="orders-table">
            <!-- N° de Orden -->
            <ng-container matColumnDef="order_number">
              <th mat-header-cell *matHeaderCellDef>N° Orden</th>
              <td mat-cell *matCellDef="let ord">
                <a [routerLink]="['/orders', ord.id]" class="order-number-link">
                  <span class="order-badge">{{ ord.order_number }}</span>
                </a>
              </td>
            </ng-container>

            <!-- Fecha y Hora -->
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef>Fecha / Hora</th>
              <td mat-cell *matCellDef="let ord">
                <div class="date-cell">
                  <span class="date-main">{{ ord.created_at | date:'dd/MM/yyyy' }}</span>
                  <span class="date-sub">{{ ord.created_at | date:'HH:mm' }}</span>
                </div>
              </td>
            </ng-container>

            <!-- Paciente -->
            <ng-container matColumnDef="patient">
              <th mat-header-cell *matHeaderCellDef>Paciente</th>
              <td mat-cell *matCellDef="let ord">
                <div class="patient-cell">
                  <a [routerLink]="['/patients', ord.patient_id]" class="patient-link">
                    <strong>{{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}</strong>
                  </a>
                  <span class="patient-meta">
                    {{ ord.patient?.code }} • {{ ord.patient?.age }} años •
                    {{ ord.patient?.gender === 'M' ? 'Masc.' : 'Fem.' }}
                  </span>
                </div>
              </td>
            </ng-container>

            <!-- Conceptos Solicitados -->
            <ng-container matColumnDef="items">
              <th mat-header-cell *matHeaderCellDef>Conceptos Facturados</th>
              <td mat-cell *matCellDef="let ord">
                <div class="items-summary-cell">
                  @for (item of ord.items; track item.id; let i = $index) {
                    @if (i < 2) {
                      <span class="item-tag" [ngClass]="item.item_type.toLowerCase()">
                        {{ item.item_name }}
                      </span>
                    }
                  }
                  @if (ord.items && ord.items.length > 2) {
                    <span class="more-items-tag">+{{ ord.items.length - 2 }} más</span>
                  }
                </div>
              </td>
            </ng-container>

            <!-- Total de la Orden -->
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef class="text-right">Total</th>
              <td mat-cell *matCellDef="let ord" class="text-right">
                <span class="money-total">Q{{ ord.total | number:'1.2-2' }}</span>
              </td>
            </ng-container>

            <!-- Saldo Pendiente -->
            <ng-container matColumnDef="balance_due">
              <th mat-header-cell *matHeaderCellDef class="text-right">Saldo Pendiente</th>
              <td mat-cell *matCellDef="let ord" class="text-right">
                <span class="money-balance" [ngClass]="ord.balance_due > 0 ? 'debt' : 'cleared'">
                  Q{{ ord.balance_due | number:'1.2-2' }}
                </span>
              </td>
            </ng-container>

            <!-- Estado de Pago -->
            <ng-container matColumnDef="payment_status">
              <th mat-header-cell *matHeaderCellDef>Pago</th>
              <td mat-cell *matCellDef="let ord">
                <span class="status-badge" [ngClass]="getPaymentStatusClass(ord.payment_status)">
                  {{ ord.payment_status }}
                </span>
              </td>
            </ng-container>

            <!-- Estado de Pruebas -->
            <ng-container matColumnDef="test_status">
              <th mat-header-cell *matHeaderCellDef>Estado Clínico</th>
              <td mat-cell *matCellDef="let ord">
                <span class="status-badge" [ngClass]="getTestStatusClass(ord.test_status)">
                  {{ ord.test_status }}
                </span>
              </td>
            </ng-container>

            <!-- Acciones -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-center">Acciones</th>
              <td mat-cell *matCellDef="let ord" class="text-center actions-col">
                <!-- Botón Ver Ficha -->
                <button mat-icon-button color="primary" [routerLink]="['/orders', ord.id]" matTooltip="Ver detalle de la orden">
                  <mat-icon>visibility</mat-icon>
                </button>

                <!-- Botón Imprimir / PDF -->
                <button mat-icon-button color="accent" (click)="downloadReceipt(ord)" matTooltip="Descargar Comprobante PDF">
                  <mat-icon>picture_as_pdf</mat-icon>
                </button>

                <!-- Botón Eliminar Orden (Exclusivo Administrador) -->
                @if (isAdmin()) {
                  <button mat-icon-button color="warn" (click)="confirmDeleteOrder(ord)" matTooltip="Eliminar orden (Solo Administrador)">
                    <mat-icon>delete_outline</mat-icon>
                  </button>
                }

                <button mat-icon-button [matMenuTriggerFor]="orderMenu" [matMenuTriggerData]="{ order: ord }" matTooltip="Más opciones">
                  <mat-icon>more_vert</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="order-table-row"></tr>

            <!-- Fila cuando no hay registros -->
            <tr class="mat-row" *matNoDataRow>
              <td class="mat-cell empty-table-cell" [attr.colspan]="displayedColumns.length">
                <div class="empty-state-box">
                  <mat-icon>receipt</mat-icon>
                  <p class="empty-title">No se encontraron órdenes clínicas</p>
                  <p class="empty-desc">Intente ajustar los filtros de búsqueda o registre una nueva orden.</p>
                  <button mat-stroked-button color="primary" routerLink="/orders/new">
                    <mat-icon>add</mat-icon> Crear Nueva Orden
                  </button>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Paginador -->
        <mat-paginator
          [length]="totalCount()"
          [pageSize]="pageSize"
          [pageSizeOptions]="[10, 25, 50]"
          (page)="onPageChange($event)"
          showFirstLastButtons>
        </mat-paginator>
      </mat-card>

      <!-- Menú contextual desplegable por orden -->
      <mat-menu #orderMenu="matMenu">
        <ng-template matMenuContent let-order="order">
          <button mat-menu-item [routerLink]="['/orders', order.id]">
            <mat-icon color="primary">visibility</mat-icon>
            <span>Ver Ficha Completa</span>
          </button>
          <button mat-menu-item (click)="printReceipt(order)">
            <mat-icon>print</mat-icon>
            <span>Imprimir Comprobante</span>
          </button>
          <button mat-menu-item (click)="downloadReceipt(order)">
            <mat-icon>download</mat-icon>
            <span>Descargar Comprobante (PDF)</span>
          </button>
          <button mat-menu-item [routerLink]="['/patients', order.patient_id]">
            <mat-icon>person</mat-icon>
            <span>Ver Paciente</span>
          </button>
          @if (isAdmin()) {
            <mat-divider></mat-divider>
            <button mat-menu-item (click)="confirmDeleteOrder(order)" class="delete-menu-item">
              <mat-icon color="warn">delete_forever</mat-icon>
              <span class="text-warn">Eliminar Orden</span>
            </button>
          }
        </ng-template>
      </mat-menu>
    </div>
  `,
  styles: [`
    .orders-page {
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

      .btn-new-order {
        height: 44px;
        font-weight: 600;
        font-size: 0.95rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
    }

    /* Tarjetas de Métricas */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;

      .metric-card {
        padding: 1.15rem;
        display: flex;
        align-items: center;
        gap: 1rem;
        border: 1px solid var(--biolab-border);
        box-shadow: 0 1px 3px rgba(0,0,0,0.04);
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

          &.blue { background-color: #e0f2fe; color: #0284c7; }
          &.green { background-color: #dcfce7; color: #16a34a; }
          &.red { background-color: #fee2e2; color: #dc2626; }
          &.amber { background-color: #fef3c7; color: #d97706; }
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
      }
    }

    /* Barra de Filtros */
    .filter-card {
      padding: 1rem 1.25rem;
      border: 1px solid var(--biolab-border);
      background: #ffffff;

      .filter-form {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: center;

        .search-field {
          flex: 2 1 320px;
          min-width: 280px;
        }

        .select-field {
          flex: 1 1 190px;
          min-width: 180px;
        }

        .date-field {
          flex: 1 1 160px;
          min-width: 150px;
        }

        .btn-clear {
          height: 48px;
        }
      }
    }

    /* Tabla y Contenedores */
    .table-card {
      border: 1px solid var(--biolab-border);
      background: #ffffff;
      overflow: hidden;
      position: relative;

      .loading-overlay {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(255, 255, 255, 0.75);
        z-index: 10;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        color: var(--biolab-text-muted);
        font-size: 0.9rem;
      }

      .table-container {
        overflow-x: auto;
      }

      .orders-table {
        width: 100%;

        th.mat-header-cell {
          font-weight: 700;
          color: var(--biolab-text-main);
          font-size: 0.85rem;
          background: #f8fafc;
          border-bottom: 2px solid var(--biolab-border);
          padding: 0.85rem 1rem;
          white-space: nowrap;
          vertical-align: middle;
        }

        td.mat-cell {
          padding: 0.75rem 1rem;
          color: var(--biolab-text-main);
          font-size: 0.875rem;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: middle;
        }

        .order-table-row:hover {
          background-color: #f8fafc;
        }
      }
    }

    .order-number-link {
      text-decoration: none;
      display: inline-block;

      .order-badge {
        font-family: monospace;
        font-weight: 700;
        font-size: 0.9rem;
        color: #0284c7;
        background-color: #e0f2fe;
        padding: 4px 8px;
        border-radius: 6px;
        border: 1px solid #bae6fd;
        transition: all 0.2s;
        white-space: nowrap;
        display: inline-block;

        &:hover {
          background-color: #0284c7;
          color: #ffffff;
        }
      }
    }

    .date-cell {
      display: flex;
      flex-direction: column;

      .date-main {
        font-weight: 600;
        color: var(--biolab-text-main);
      }
      .date-sub {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }

    .patient-cell {
      display: flex;
      flex-direction: column;

      .patient-link {
        color: var(--biolab-text-main);
        text-decoration: none;
        font-size: 0.9rem;

        &:hover {
          color: #0284c7;
          text-decoration: underline;
        }
      }

      .patient-meta {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
        margin-top: 2px;
      }
    }

    .items-summary-cell {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 260px;

      .item-tag {
        font-size: 0.725rem;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 500;
        white-space: nowrap;
        text-overflow: ellipsis;
        overflow: hidden;
        max-width: 180px;

        &.profile {
          background-color: #ede9fe;
          color: #6d28d9;
          border: 1px solid #ddd6fe;
        }
        &.study {
          background-color: #f1f5f9;
          color: #475569;
          border: 1px solid #e2e8f0;
        }
      }

      .more-items-tag {
        font-size: 0.7rem;
        background-color: #f1f5f9;
        color: var(--biolab-text-muted);
        padding: 2px 4px;
        border-radius: 4px;
      }
    }

    .text-right {
      text-align: right;
    }
    .text-center {
      text-align: center;
    }

    .money-total {
      font-weight: 700;
      color: var(--biolab-text-main);
    }

    .money-balance {
      font-weight: 700;

      &.debt {
        color: #dc2626;
      }
      &.cleared {
        color: #16a34a;
      }
    }

    /* Badges de Estado */
    .status-badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.3px;
      text-align: center;

      &.payment-pagado {
        background-color: #dcfce7;
        color: #15803d;
      }
      &.payment-parcial {
        background-color: #fef3c7;
        color: #b45309;
      }
      &.payment-pendiente {
        background-color: #fee2e2;
        color: #b91c1c;
      }

      &.test-pendiente {
        background-color: #f1f5f9;
        color: #475569;
      }
      &.test-en-proceso {
        background-color: #e0e7ff;
        color: #4338ca;
      }
      &.test-completado {
        background-color: #e0f2fe;
        color: #0369a1;
      }
      &.test-validado {
        background-color: #dcfce7;
        color: #15803d;
      }
      &.test-entregado {
        background-color: #f3e8ff;
        color: #7e22ce;
      }
    }

    .actions-col {
      white-space: nowrap;
    }

    .empty-state-box {
      padding: 3rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      text-align: center;

      mat-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        color: #94a3b8;
      }

      .empty-title {
        font-size: 1.1rem;
        font-weight: 700;
        color: var(--biolab-text-main);
        margin: 0.5rem 0 0;
      }

      .empty-desc {
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
        margin: 0 0 1rem;
      }
    }

    .delete-menu-item {
      mat-icon {
        color: #ef4444;
      }
    }
    .text-warn {
      color: #ef4444;
      font-weight: 600;
    }
  `]
})
export class OrderListComponent implements OnInit {
  private orderService = inject(OrderService);
  private pdfService = inject(PdfService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isAdmin = this.authService.isAdmin;

  readonly displayedColumns: string[] = [
    'order_number',
    'date',
    'patient',
    'items',
    'total',
    'balance_due',
    'payment_status',
    'test_status',
    'actions'
  ];

  readonly orders = signal<Order[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly totalCount = signal<number>(0);

  // Métricas
  readonly totalOrdersCount = signal<number>(0);
  readonly paidOrdersCount = signal<number>(0);
  readonly pendingBalanceCount = signal<number>(0);
  readonly totalBalanceDue = signal<number>(0);

  // Paginación
  pageSize = 10;
  currentPage = 0;

  readonly filterForm = new FormGroup({
    search: new FormControl(''),
    paymentStatus: new FormControl(''),
    testStatus: new FormControl(''),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  ngOnInit(): void {
    this.loadOrders();
    this.setupFilterListeners();
  }

  private setupFilterListeners(): void {
    this.filterForm.valueChanges
      .pipe(
        debounceTime(350),
        distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr))
      )
      .subscribe(() => {
        this.currentPage = 0;
        this.loadOrders();
      });
  }

  async loadOrders(): Promise<void> {
    this.isLoading.set(true);
    try {
      const f = this.filterForm.value;
      const res = await this.orderService.getOrders({
        search: f.search || undefined,
        paymentStatus: (f.paymentStatus as PaymentStatus) || undefined,
        testStatus: (f.testStatus as TestStatus) || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.pageSize,
        offset: this.currentPage * this.pageSize
      });

      this.orders.set(res.data);
      this.totalCount.set(res.count);

      // Calcular métricas rápidas basadas en el set de datos cargado
      this.totalOrdersCount.set(res.count);
      const paid = res.data.filter(o => o.payment_status === 'PAGADO').length;
      const debt = res.data.filter(o => Number(o.balance_due) > 0).length;
      const sumDebt = res.data.reduce((acc, o) => acc + Number(o.balance_due || 0), 0);

      this.paidOrdersCount.set(paid);
      this.pendingBalanceCount.set(debt);
      this.totalBalanceDue.set(sumDebt);
    } catch (err: any) {
      console.error('Error al cargar órdenes:', err);
      this.snackBar.open('Error al cargar órdenes clínicas: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadOrders();
  }

  resetFilters(): void {
    this.filterForm.reset({
      search: '',
      paymentStatus: '',
      testStatus: '',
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

  async downloadReceipt(order: Order): Promise<void> {
    try {
      const fullOrder = await this.orderService.getOrderById(order.id);
      if (!fullOrder) {
        this.snackBar.open('No se pudo recuperar la información completa de la orden.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generateOrderReceiptPdf(fullOrder);
      doc.save(`Comprobante_${fullOrder.order_number}.pdf`);
      this.snackBar.open(`Comprobante ${fullOrder.order_number} descargado.`, 'OK', { duration: 2500 });
    } catch (err: any) {
      console.error('Error al generar PDF:', err);
      this.snackBar.open('Fallo generando el comprobante PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  async printReceipt(order: Order): Promise<void> {
    try {
      const fullOrder = await this.orderService.getOrderById(order.id);
      if (!fullOrder) {
        this.snackBar.open('No se pudo recuperar la información de la orden.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generateOrderReceiptPdf(fullOrder);
      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
    } catch (err: any) {
      console.error('Error al imprimir comprobante:', err);
      this.snackBar.open('Fallo abriendo la vista de impresión.', 'Cerrar', { duration: 3000 });
    }
  }

  confirmDeleteOrder(order: Order): void {
    if (!this.isAdmin()) {
      this.snackBar.open('Solo los administradores tienen permiso para eliminar órdenes.', 'Cerrar', { duration: 3000 });
      return;
    }

    const patientName = order.patient
      ? `${order.patient.last_names}, ${order.patient.first_names}`
      : 'Paciente no especificado';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: '¿Eliminar Orden Clínica?',
        message: `¿Está seguro de que desea eliminar la orden ${order.order_number} (${patientName})? Esta acción removerá la orden de todos los listados clínicos y financieros.`,
        confirmText: 'Sí, Eliminar Orden',
        cancelText: 'Cancelar',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.orderService.deleteOrder(order.id);
        if (res.success) {
          this.snackBar.open(`Orden ${order.order_number} eliminada correctamente.`, 'OK', { duration: 3500 });
          this.loadOrders();
        } else {
          this.snackBar.open(`Error al eliminar orden: ${res.error}`, 'Cerrar', { duration: 5000 });
        }
      }
    });
  }
}
