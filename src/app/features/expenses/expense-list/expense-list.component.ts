import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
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
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ExpenseService, ExpenseMetrics } from '../../../core/services/expense.service';
import { Expense, ExpenseCategory } from '../../../core/models';
import { ExpenseFormDialogComponent } from '../expense-form-dialog/expense-form-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    CommonModule,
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
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="expenses-page">
      <!-- Encabezado Principal -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Gastos Operativos del Laboratorio</h1>
          <p class="page-subtitle">Registro de compras de reactivos, insumos médicos y costos operativos</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button color="primary" class="btn-new-expense" (click)="openExpenseModal()">
            <mat-icon>add_circle</mat-icon> Registrar Gasto
          </button>
        </div>
      </div>

      <!-- Tarjetas de Métricas -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon red">
            <mat-icon>account_balance_wallet</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().totalMonth | number:'1.2-2' }}</span>
            <span class="metric-label">Total Gastos del Mes ({{ metrics().totalCount }} registros)</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon purple">
            <mat-icon>science</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().byCategory.REACTIVOS | number:'1.2-2' }}</span>
            <span class="metric-label">Reactivos Clínicos</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon amber">
            <mat-icon>medication</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().byCategory.MATERIAL_MEDICO | number:'1.2-2' }}</span>
            <span class="metric-label">Material Médico / Insumos</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon blue">
            <mat-icon>today</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">Q{{ metrics().totalToday | number:'1.2-2' }}</span>
            <span class="metric-label">Gastos Registrados Hoy</span>
          </div>
        </mat-card>
      </div>

      <!-- Barra de Filtros -->
      <mat-card class="filter-card">
        <form [formGroup]="filterForm" class="filter-form">
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar gasto o factura</mat-label>
            <input matInput formControlName="search" placeholder="Buscar reactivo, factura..." />
            <mat-icon matPrefix>search</mat-icon>
          </mat-form-field>

          <mat-form-field appearance="outline" class="select-field" subscriptSizing="dynamic">
            <mat-label>Categoría</mat-label>
            <mat-select formControlName="category">
              <mat-option value="">Todas las categorías</mat-option>
              <mat-option value="REACTIVOS">Reactivos</mat-option>
              <mat-option value="MATERIAL_MEDICO">Material Médico</mat-option>
              <mat-option value="MANTENIMIENTO">Mantenimiento</mat-option>
              <mat-option value="ALQUILER">Alquiler</mat-option>
              <mat-option value="SERVICIOS_BASICOS">Servicios Básicos</mat-option>
              <mat-option value="SALARIOS">Salarios</mat-option>
              <mat-option value="OTROS">Otros</mat-option>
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

          <button mat-button color="warn" type="button" (click)="resetFilters()">
            <mat-icon>restart_alt</mat-icon> Limpiar
          </button>
        </form>
      </mat-card>

      <!-- Tabla de Gastos -->
      <mat-card class="table-card">
        @if (isLoading()) {
          <div class="loading-overlay">
            <mat-progress-spinner diameter="40" mode="indeterminate"></mat-progress-spinner>
            <span>Cargando gastos operativos...</span>
          </div>
        }

        <div class="table-container desktop-only-table">
          <table mat-table [dataSource]="expenses()" class="expenses-table">
            <!-- Fecha -->
            <ng-container matColumnDef="expense_date">
              <th mat-header-cell *matHeaderCellDef>Fecha</th>
              <td mat-cell *matCellDef="let exp">
                <span class="font-semibold">{{ exp.expense_date | date:'dd/MM/yyyy' }}</span>
              </td>
            </ng-container>

            <!-- Categoría -->
            <ng-container matColumnDef="category">
              <th mat-header-cell *matHeaderCellDef>Categoría</th>
              <td mat-cell *matCellDef="let exp">
                <span class="category-badge" [ngClass]="getCategoryClass(exp.category)">
                  {{ formatCategory(exp.category) }}
                </span>
              </td>
            </ng-container>

            <!-- Descripción -->
            <ng-container matColumnDef="description">
              <th mat-header-cell *matHeaderCellDef>Descripción del Gasto</th>
              <td mat-cell *matCellDef="let exp">
                <div class="desc-box">
                  <strong>{{ exp.description }}</strong>
                  @if (exp.notes) {
                    <span class="desc-notes">{{ exp.notes }}</span>
                  }
                </div>
              </td>
            </ng-container>

            <!-- Monto -->
            <ng-container matColumnDef="amount">
              <th mat-header-cell *matHeaderCellDef class="text-right">Monto</th>
              <td mat-cell *matCellDef="let exp" class="text-right">
                <strong class="expense-amount">Q{{ exp.amount | number:'1.2-2' }}</strong>
              </td>
            </ng-container>

            <!-- Registrado por -->
            <ng-container matColumnDef="registered_by">
              <th mat-header-cell *matHeaderCellDef>Registrado por</th>
              <td mat-cell *matCellDef="let exp">
                <span class="user-name">{{ exp.user?.full_name || 'Admin' }}</span>
              </td>
            </ng-container>

            <!-- Acciones -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-center">Acciones</th>
              <td mat-cell *matCellDef="let exp" class="text-center">
                <button mat-icon-button color="primary" (click)="openExpenseModal(exp)" matTooltip="Editar gasto">
                  <mat-icon>edit</mat-icon>
                </button>
                <button mat-icon-button color="warn" (click)="confirmDelete(exp)" matTooltip="Eliminar gasto">
                  <mat-icon>delete_outline</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="expense-row-hover"></tr>

            <tr class="mat-row" *matNoDataRow>
              <td class="mat-cell empty-table" [attr.colspan]="displayedColumns.length">
                <div class="empty-state">
                  <mat-icon>receipt_long</mat-icon>
                  <p class="empty-title">No hay gastos operativos registrados</p>
                  <p class="empty-sub">Utilice el botón "Registrar Gasto" para agregar desembolsos.</p>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Tarjetas Operativas para Móviles -->
        <div class="mobile-cards-list">
          @if (expenses().length === 0 && !isLoading()) {
            <div class="empty-state">
              <mat-icon>receipt_long</mat-icon>
              <p class="empty-title">No hay gastos operativos registrados</p>
              <p class="empty-sub">Utilice el botón "Registrar Gasto" para agregar desembolsos.</p>
            </div>
          }

          @for (exp of expenses(); track exp.id) {
            <div class="mobile-data-card">
              <div class="m-card-header">
                <span class="category-badge" [ngClass]="getCategoryClass(exp.category)">
                  {{ formatCategory(exp.category) }}
                </span>
                <span class="m-card-subtitle">{{ exp.expense_date | date:'dd/MM/yyyy' }}</span>
              </div>

              <div class="m-card-body">
                <span class="m-card-title">{{ exp.description }}</span>
                @if (exp.notes) {
                  <span class="m-card-subtitle">{{ exp.notes }}</span>
                }
              </div>

              <div class="m-card-grid">
                <div class="m-field">
                  <span class="m-label">Monto</span>
                  <span class="m-val expense-amount">Q{{ exp.amount | number:'1.2-2' }}</span>
                </div>
                <div class="m-field">
                  <span class="m-label">Registrado por</span>
                  <span class="m-val">{{ exp.user?.full_name || 'Admin' }}</span>
                </div>
              </div>

              <div class="m-card-actions">
                <button mat-stroked-button color="primary" class="btn-m-grow" (click)="openExpenseModal(exp)">
                  <mat-icon>edit</mat-icon> Editar
                </button>
                <button mat-icon-button color="warn" (click)="confirmDelete(exp)" aria-label="Eliminar gasto">
                  <mat-icon>delete_outline</mat-icon>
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
    .expenses-page {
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
        @media (max-width: 540px) {
          width: 100%;
        }
      }

      .btn-new-expense {
        height: 44px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;

        @media (max-width: 540px) {
          width: 100%;
        }
      }
    }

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
        background: #ffffff;

        .metric-icon {
          width: 48px;
          height: 48px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;

          mat-icon { font-size: 26px; width: 26px; height: 26px; }

          &.red { background: #fee2e2; color: #dc2626; }
          &.purple { background: #ede9fe; color: #7c3aed; }
          &.amber { background: #fef3c7; color: #d97706; }
          &.blue { background: #e0f2fe; color: #0284c7; }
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

    .filter-card {
      padding: 1rem 1.25rem;
      border: 1px solid var(--biolab-border);
      background: #ffffff;

      .filter-form {
        display: flex;
        flex-wrap: wrap;
        gap: 0.85rem;
        align-items: center;

        .search-field { flex: 2 1 250px; min-width: 230px; }
        .select-field { flex: 1 1 200px; min-width: 190px; }
        .date-field { flex: 1 1 180px; min-width: 175px; }

        @media (max-width: 640px) {
          .search-field, .select-field, .date-field {
            flex: 1 1 100%;
            min-width: 0;
            width: 100%;
          }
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
        top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(255, 255, 255, 0.75);
        z-index: 5;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        color: var(--biolab-text-muted);
      }

      .table-container { overflow-x: auto; }

      .expenses-table {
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

        .expense-row-hover:hover {
          background-color: #f8fafc;
        }
      }
    }

    .category-badge {
      font-size: 0.725rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;

      &.cat-reactivos { background: #ede9fe; color: #6d28d9; }
      &.cat-material { background: #fef3c7; color: #b45309; }
      &.cat-mantenimiento { background: #e0f2fe; color: #0369a1; }
      &.cat-alquiler { background: #fee2e2; color: #b91c1c; }
      &.cat-servicios { background: #dcfce7; color: #15803d; }
      &.cat-salarios { background: #f3e8ff; color: #7e22ce; }
      &.cat-otros { background: #f1f5f9; color: #475569; }
    }

    .desc-box {
      display: flex;
      flex-direction: column;
      .desc-notes {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }

    .expense-amount {
      font-size: 0.95rem;
      color: #b91c1c;
    }

    .user-name {
      font-size: 0.8rem;
      color: var(--biolab-text-muted);
    }

    .font-semibold { font-weight: 600; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }

    .empty-state {
      padding: 3rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.35rem;
      text-align: center;

      mat-icon { font-size: 44px; width: 44px; height: 44px; color: #94a3b8; }
      .empty-title { font-weight: 700; font-size: 1rem; color: var(--biolab-text-main); margin: 0.5rem 0 0; }
      .empty-sub { font-size: 0.85rem; color: var(--biolab-text-muted); margin: 0; }
    }
  `]
})
export class ExpenseListComponent implements OnInit {
  private expenseService = inject(ExpenseService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly displayedColumns: string[] = [
    'expense_date',
    'category',
    'description',
    'amount',
    'registered_by',
    'actions'
  ];

  readonly expenses = signal<Expense[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly totalCount = signal<number>(0);

  pageSize = 10;
  currentPage = 0;

  readonly metrics = signal<ExpenseMetrics>({
    totalMonth: 0,
    totalToday: 0,
    totalCount: 0,
    byCategory: {
      REACTIVOS: 0,
      MATERIAL_MEDICO: 0,
      MANTENIMIENTO: 0,
      ALQUILER: 0,
      SERVICIOS_BASICOS: 0,
      SALARIOS: 0,
      OTROS: 0
    }
  });

  readonly filterForm = new FormGroup({
    search: new FormControl(''),
    category: new FormControl<ExpenseCategory | ''>(''),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  ngOnInit(): void {
    this.loadMetrics();
    this.loadExpenses();

    this.filterForm.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged((p, c) => JSON.stringify(p) === JSON.stringify(c)))
      .subscribe(() => {
        this.currentPage = 0;
        this.loadExpenses();
      });
  }

  async loadMetrics(): Promise<void> {
    const data = await this.expenseService.getExpenseMetrics();
    this.metrics.set(data);
  }

  async loadExpenses(): Promise<void> {
    this.isLoading.set(true);
    try {
      const f = this.filterForm.value;
      const res = await this.expenseService.getExpenses({
        search: f.search || undefined,
        category: (f.category as ExpenseCategory) || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.pageSize,
        offset: this.currentPage * this.pageSize
      });
      this.expenses.set(res.data);
      this.totalCount.set(res.count);
    } finally {
      this.isLoading.set(false);
    }
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadExpenses();
  }

  resetFilters(): void {
    this.filterForm.reset({
      search: '',
      category: '',
      startDate: '',
      endDate: ''
    });
  }

  openExpenseModal(expense?: Expense): void {
    const dialogRef = this.dialog.open(ExpenseFormDialogComponent, {
      width: '520px',
      data: { expense }
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadMetrics();
        this.loadExpenses();
      }
    });
  }

  confirmDelete(expense: Expense): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: '¿Eliminar Gasto Operativo?',
        message: `¿Está seguro de eliminar el gasto "${expense.description}" por valor de Q${Number(expense.amount).toFixed(2)}? Esta acción es irreversible.`,
        confirmText: 'Sí, Eliminar',
        cancelText: 'Cancelar',
        color: 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.expenseService.deleteExpense(expense.id);
        if (res.success) {
          this.snackBar.open('Gasto eliminado exitosamente.', 'OK', { duration: 3000 });
          this.loadMetrics();
          this.loadExpenses();
        } else {
          this.snackBar.open('Error al eliminar gasto: ' + res.error, 'Cerrar', { duration: 4000 });
        }
      }
    });
  }

  getCategoryClass(cat: ExpenseCategory): string {
    switch (cat) {
      case 'REACTIVOS': return 'cat-reactivos';
      case 'MATERIAL_MEDICO': return 'cat-material';
      case 'MANTENIMIENTO': return 'cat-mantenimiento';
      case 'ALQUILER': return 'cat-alquiler';
      case 'SERVICIOS_BASICOS': return 'cat-servicios';
      case 'SALARIOS': return 'cat-salarios';
      default: return 'cat-otros';
    }
  }

  formatCategory(cat: ExpenseCategory): string {
    switch (cat) {
      case 'REACTIVOS': return 'Reactivos';
      case 'MATERIAL_MEDICO': return 'Material Médico';
      case 'MANTENIMIENTO': return 'Mantenimiento';
      case 'ALQUILER': return 'Alquiler';
      case 'SERVICIOS_BASICOS': return 'Servicios';
      case 'SALARIOS': return 'Salarios';
      case 'OTROS': return 'Otros';
      default: return cat;
    }
  }
}
