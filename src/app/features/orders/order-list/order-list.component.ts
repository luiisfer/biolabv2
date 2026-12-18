import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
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
import { ResultService } from '../../../core/services/result.service';
import { PdfService } from '../../../core/services/pdf.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SendEmailDialogComponent } from '../../../shared/components/send-email-dialog/send-email-dialog.component';
import { Order, TestStatus } from '../../../core/models';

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
          <h1 class="page-title">Órdenes Clínicas de Laboratorio</h1>
          <p class="page-subtitle">Programación de estudios a realizar, muestras requeridas y seguimiento del trabajo analítico</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button color="primary" routerLink="/orders/new" class="btn-new-order">
            <mat-icon>add_circle</mat-icon> Nueva Orden Clínica
          </button>
        </div>
      </div>

      <!-- Tarjetas de Métricas Clínicas (Trabajo de Laboratorio) -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon blue">
            <mat-icon>assignment</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ totalOrdersCount() }}</span>
            <span class="metric-label">Total Órdenes Clínicas</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon amber">
            <mat-icon>hourglass_top</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ pendingWorkCount() }}</span>
            <span class="metric-label">Pendientes de Procesar</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon indigo">
            <mat-icon>biotech</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ inProcessCount() }}</span>
            <span class="metric-label">En Proceso Analítico</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon green">
            <mat-icon>verified</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ completedOrdersCount() }}</span>
            <span class="metric-label">Completadas / Validadas</span>
          </div>
        </mat-card>
      </div>

      <!-- Barra de Filtros Clínicos -->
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

          <!-- Estado Clínico de Pruebas -->
          <mat-form-field appearance="outline" class="select-field" subscriptSizing="dynamic">
            <mat-label>Estado Clínico</mat-label>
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

      <!-- Tabla de Órdenes Clínicas -->
      <mat-card class="table-card">
        @if (isLoading()) {
          <div class="loading-overlay">
            <mat-progress-spinner diameter="48" mode="indeterminate"></mat-progress-spinner>
            <span>Cargando órdenes clínicas...</span>
          </div>
        }

        <div class="table-container desktop-only-table">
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
                    {{ ord.patient?.code }} • {{ calculateAge(ord.patient?.birth_date) }} años •
                    {{ ord.patient?.gender === 'M' ? 'Masc.' : 'Fem.' }}
                  </span>
                </div>
              </td>
            </ng-container>

            <!-- Estudios a Trabajar -->
            <ng-container matColumnDef="studies">
              <th mat-header-cell *matHeaderCellDef>Estudios a Trabajar</th>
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
                  <span class="tests-count-sub">{{ ord.tests?.length || 0 }} análisis</span>
                </div>
              </td>
            </ng-container>

            <!-- Muestras Requeridas -->
            <ng-container matColumnDef="samples">
              <th mat-header-cell *matHeaderCellDef>Muestras</th>
              <td mat-cell *matCellDef="let ord">
                <div class="samples-list">
                  @for (sample of getUniqueSamples(ord); track sample) {
                    <span class="sample-pill">
                      <mat-icon>science</mat-icon> {{ sample }}
                    </span>
                  }
                  @if (getUniqueSamples(ord).length === 0) {
                    <span class="muted-sample">--</span>
                  }
                </div>
              </td>
            </ng-container>

            <!-- Estado Clínico -->
            <ng-container matColumnDef="test_status">
              <th mat-header-cell *matHeaderCellDef class="text-center">Estado Clínico</th>
              <td mat-cell *matCellDef="let ord" class="text-center">
                <span class="status-badge" [ngClass]="getTestStatusClass(ord.test_status)">
                  {{ ord.test_status }}
                </span>
              </td>
            </ng-container>

            <!-- Acciones Clínicas -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Acciones</th>
              <td mat-cell *matCellDef="let ord" class="text-right actions-col">
                <a mat-icon-button color="primary" [routerLink]="['/orders', ord.id]" matTooltip="Ver ficha clínica de la orden">
                  <mat-icon>visibility</mat-icon>
                </a>

                <a mat-icon-button [routerLink]="['/results']" matTooltip="Ir a captura de resultados">
                  <mat-icon>biotech</mat-icon>
                </a>

                @if (ord.test_status === 'COMPLETADO' || ord.test_status === 'VALIDADO' || ord.test_status === 'ENTREGADO') {
                  <button mat-icon-button color="primary" (click)="downloadClinicalReport(ord)" matTooltip="Descargar Informe Clínico (PDF)">
                    <mat-icon>picture_as_pdf</mat-icon>
                  </button>
                  <button mat-icon-button color="primary" (click)="emailClinicalReport(ord)" matTooltip="Enviar Informe PDF por Correo">
                    <mat-icon>forward_to_inbox</mat-icon>
                  </button>
                }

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
                  <mat-icon>assignment</mat-icon>
                  <p class="empty-title">No se encontraron órdenes clínicas</p>
                  <p class="empty-desc">Intente ajustar los filtros de búsqueda o registre una nueva orden de trabajo.</p>
                  <button mat-stroked-button color="primary" routerLink="/orders/new">
                    <mat-icon>add</mat-icon> Crear Nueva Orden Clínica
                  </button>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Vista de Tarjetas Operativas para Móviles (100% Clínicas) -->
        <div class="mobile-cards-list">
          @if (orders().length === 0 && !isLoading()) {
            <div class="empty-state-box">
              <mat-icon>assignment</mat-icon>
              <p class="empty-title">No se encontraron órdenes clínicas</p>
              <p class="empty-desc">Intente ajustar los filtros de búsqueda o registre una nueva orden.</p>
              <button mat-stroked-button color="primary" routerLink="/orders/new">
                <mat-icon>add</mat-icon> Crear Nueva Orden Clínica
              </button>
            </div>
          }

          @for (ord of orders(); track ord.id) {
            <div class="mobile-data-card">
              <div class="m-card-header">
                <a [routerLink]="['/orders', ord.id]" class="order-number-link">
                  <span class="order-badge">{{ ord.order_number }}</span>
                </a>
                <span class="status-badge" [ngClass]="getTestStatusClass(ord.test_status)">
                  {{ ord.test_status }}
                </span>
              </div>

              <div class="m-card-body">
                <a [routerLink]="['/patients', ord.patient_id]" class="m-card-title">
                  {{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}
                </a>
                <span class="m-card-subtitle">
                  {{ ord.patient?.code }} • {{ calculateAge(ord.patient?.birth_date) }} años •
                  {{ ord.patient?.gender === 'M' ? 'Masc.' : 'Fem.' }} •
                  {{ ord.created_at | date:'dd/MM/yyyy HH:mm' }}
                </span>
              </div>

              @if (ord.items && ord.items.length > 0) {
                <div class="m-card-tags">
                  @for (item of ord.items; track item.id; let i = $index) {
                    @if (i < 3) {
                      <span class="item-tag" [ngClass]="item.item_type.toLowerCase()">
                        {{ item.item_name }}
                      </span>
                    }
                  }
                  @if (ord.items.length > 3) {
                    <span class="more-items-tag">+{{ ord.items.length - 3 }} más</span>
                  }
                </div>
              }

              <div class="m-card-grid">
                <div class="m-field">
                  <span class="m-label">Análisis a Procesar</span>
                  <span class="m-val">{{ ord.tests?.length || 0 }} estudios</span>
                </div>
                <div class="m-field">
                  <span class="m-label">Muestras</span>
                  <span class="m-val">{{ getUniqueSamples(ord).join(', ') || 'Estándar' }}</span>
                </div>
              </div>

              <div class="m-card-actions">
                <a mat-stroked-button color="primary" class="btn-m-grow" [routerLink]="['/orders', ord.id]">
                  <mat-icon>visibility</mat-icon> Ver Orden
                </a>
                <a mat-flat-button color="primary" class="btn-m-grow" routerLink="/results">
                  <mat-icon>biotech</mat-icon> Resultados
                </a>
                @if (isAdmin()) {
                  <button mat-icon-button color="warn" (click)="confirmDeleteOrder(ord)" aria-label="Eliminar orden">
                    <mat-icon>delete_outline</mat-icon>
                  </button>
                }
                <button mat-icon-button [matMenuTriggerFor]="orderMenu" [matMenuTriggerData]="{ order: ord }" aria-label="Más opciones">
                  <mat-icon>more_vert</mat-icon>
                </button>
              </div>
            </div>
          }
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
            <span>Ver Ficha de Orden Clínica</span>
          </button>
          <button mat-menu-item routerLink="/results">
            <mat-icon color="primary">biotech</mat-icon>
            <span>Ir a Cola de Resultados</span>
          </button>
          @if (order.test_status === 'COMPLETADO' || order.test_status === 'VALIDADO' || order.test_status === 'ENTREGADO') {
            <button mat-menu-item (click)="downloadClinicalReport(order)">
              <mat-icon>picture_as_pdf</mat-icon>
              <span>Descargar Informe Clínico (PDF)</span>
            </button>
            <button mat-menu-item (click)="emailClinicalReport(order)">
              <mat-icon color="primary">forward_to_inbox</mat-icon>
              <span>Enviar Informe PDF por Correo</span>
            </button>
          }
          <button mat-menu-item [routerLink]="['/patients', order.patient_id]">
            <mat-icon>person</mat-icon>
            <span>Ver Expediente del Paciente</span>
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
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;

      @media (max-width: 640px) {
        gap: 1rem;
      }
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

      .btn-new-order {
        height: 44px;
        font-weight: 600;
        font-size: 0.95rem;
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
        box-shadow: 0 1px 3px rgba(0,0,0,0.04);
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

          @media (max-width: 540px) {
            width: 38px;
            height: 38px;
          }

          mat-icon {
            font-size: 26px;
            width: 26px;
            height: 26px;
          }

          &.blue { background-color: #e0f2fe; color: #0284c7; }
          &.green { background-color: #dcfce7; color: #16a34a; }
          &.indigo { background-color: #e0e7ff; color: #4338ca; }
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
        .select-field { flex: 1 1 200px; min-width: 190px; }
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

      .table-container { overflow-x: auto; }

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
      .date-main { font-weight: 600; color: var(--biolab-text-main); }
      .date-sub { font-size: 0.75rem; color: var(--biolab-text-muted); }
    }

    .patient-cell {
      display: flex;
      flex-direction: column;

      .patient-link {
        color: var(--biolab-text-main);
        text-decoration: none;
        &:hover { color: #0284c7; text-decoration: underline; }
      }
      .patient-meta {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }

    .items-summary-cell {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.35rem;
      max-width: 280px;
    }

    .item-tag {
      font-size: 0.725rem;
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 500;
      white-space: nowrap;

      &.study {
        background-color: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;
      }
      &.profile {
        background-color: #ede9fe;
        color: #6d28d9;
        border: 1px solid #ddd6fe;
      }
    }

    .more-items-tag {
      font-size: 0.7rem;
      background-color: #f1f5f9;
      color: var(--biolab-text-muted);
      padding: 2px 5px;
      border-radius: 4px;
    }

    .tests-count-sub {
      font-size: 0.7rem;
      font-weight: 600;
      color: #0284c7;
    }

    .samples-list {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;

      .sample-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        font-size: 0.725rem;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        color: #334155;
        padding: 2px 6px;
        border-radius: 4px;
        white-space: nowrap;

        mat-icon {
          font-size: 13px;
          width: 13px;
          height: 13px;
          color: #0284c7;
        }
      }

      .muted-sample {
        color: #94a3b8;
        font-size: 0.75rem;
      }
    }

    .text-right { text-align: right; }
    .text-center { text-align: center; }

    .status-badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.3px;
      text-align: center;

      &.test-pendiente { background-color: #f1f5f9; color: #475569; }
      &.test-en-proceso { background-color: #e0e7ff; color: #4338ca; }
      &.test-completado { background-color: #e0f2fe; color: #0369a1; }
      &.test-validado { background-color: #dcfce7; color: #15803d; }
      &.test-entregado { background-color: #f3e8ff; color: #7e22ce; }
    }

    .actions-col { white-space: nowrap; }

    .empty-state-box {
      padding: 3rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      text-align: center;

      mat-icon { font-size: 48px; width: 48px; height: 48px; color: #94a3b8; }
      .empty-title { font-size: 1.1rem; font-weight: 700; color: var(--biolab-text-main); margin: 0.5rem 0 0; }
      .empty-desc { font-size: 0.85rem; color: var(--biolab-text-muted); margin: 0 0 1rem; }
    }

    .delete-menu-item mat-icon { color: #ef4444; }
    .text-warn { color: #ef4444; font-weight: 600; }
  `]
})
export class OrderListComponent implements OnInit {
  private orderService = inject(OrderService);
  private resultService = inject(ResultService);
  private pdfService = inject(PdfService);
  private supabase = inject(SupabaseService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isAdmin = this.authService.isAdmin;

  readonly displayedColumns: string[] = [
    'order_number',
    'date',
    'patient',
    'studies',
    'test_status',
    'actions'
  ];

  readonly orders = signal<Order[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly totalCount = signal<number>(0);

  // Métricas 100% clínicas
  readonly totalOrdersCount = signal<number>(0);
  readonly pendingWorkCount = signal<number>(0);
  readonly inProcessCount = signal<number>(0);
  readonly completedOrdersCount = signal<number>(0);

  pageSize = 10;
  currentPage = 0;

  readonly filterForm = new FormGroup({
    search: new FormControl(''),
    testStatus: new FormControl(''),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  ngOnInit(): void {
    this.loadOrders();
    this.filterForm.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)))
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
        testStatus: (f.testStatus as TestStatus) || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.pageSize,
        offset: this.currentPage * this.pageSize
      });

      this.orders.set(res.data);
      this.totalCount.set(res.count);
      this.totalOrdersCount.set(res.count);

      this.pendingWorkCount.set(res.data.filter(o => o.test_status === 'PENDIENTE').length);
      this.inProcessCount.set(res.data.filter(o => o.test_status === 'EN_PROCESO').length);
      this.completedOrdersCount.set(
        res.data.filter(o => o.test_status === 'COMPLETADO' || o.test_status === 'VALIDADO' || o.test_status === 'ENTREGADO').length
      );
    } catch (err: any) {
      this.snackBar.open('Error al cargar órdenes clínicas: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  calculateAge(birthDate?: string): number {
    return this.resultService.calculateAge(birthDate);
  }

  getUniqueSamples(order: Order): string[] {
    if (!order.tests || order.tests.length === 0) return [];
    const set = new Set<string>();
    for (const t of order.tests) {
      if (t.study?.sample_type) {
        set.add(t.study.sample_type);
      }
    }
    return Array.from(set);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadOrders();
  }

  resetFilters(): void {
    this.filterForm.reset({
      search: '',
      testStatus: '',
      startDate: '',
      endDate: ''
    });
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

  async downloadClinicalReport(order: Order): Promise<void> {
    try {
      const reportData = await this.resultService.getOrderResultsForReport(order.id);
      if (!reportData.order) {
        this.snackBar.open('No se pudo recuperar la información clínica de la orden.', 'Cerrar', { duration: 3000 });
        return;
      }
      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );
      doc.save(`Informe_Clinico_${reportData.order.order_number}.pdf`);
      this.snackBar.open(`Informe clínico ${reportData.order.order_number} descargado.`, 'OK', { duration: 2500 });
    } catch (err: any) {
      this.snackBar.open('Error generando informe clínico PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  emailClinicalReport(order: Order): void {
    const patient = order.patient;
    const patientName = patient ? `${patient.first_names} ${patient.last_names}` : 'Paciente';

    const dialogRef = this.dialog.open(SendEmailDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      data: {
        orderId: order.id,
        orderNumber: order.order_number,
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
        message: `¿Está seguro de que desea eliminar la orden ${order.order_number} (${patientName})? Esta acción removerá la orden del flujo de laboratorio.`,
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
