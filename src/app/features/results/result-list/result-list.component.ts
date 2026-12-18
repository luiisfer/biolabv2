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
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ResultService } from '../../../core/services/result.service';
import { PdfService } from '../../../core/services/pdf.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SendEmailDialogComponent } from '../../../shared/components/send-email-dialog/send-email-dialog.component';
import { TestStatus } from '../../../core/models';
import { ResultEntryDialogComponent } from '../result-entry-dialog/result-entry-dialog.component';
import { ResultValidateDialogComponent } from '../result-validate-dialog/result-validate-dialog.component';

@Component({
  selector: 'app-result-list',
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
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="results-page">
      <!-- Encabezado Principal -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Resultados y Validación de Laboratorio</h1>
          <p class="page-subtitle">Ingreso de parámetros analíticos, control de alertas y certificación médica</p>
        </div>
      </div>

      <!-- Tarjetas de Métricas -->
      <div class="metrics-grid">
        <mat-card class="metric-card">
          <div class="metric-icon gray">
            <mat-icon>hourglass_top</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ pendingCount() }}</span>
            <span class="metric-label">Pendientes de Muestra</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon indigo">
            <mat-icon>biotech</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ inProcessCount() }}</span>
            <span class="metric-label">En Proceso / Borrador</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon amber">
            <mat-icon>assignment_turned_in</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ readyToValidateCount() }}</span>
            <span class="metric-label">Listos para Validar</span>
          </div>
        </mat-card>

        <mat-card class="metric-card">
          <div class="metric-icon green">
            <mat-icon>verified</mat-icon>
          </div>
          <div class="metric-info">
            <span class="metric-value">{{ validatedCount() }}</span>
            <span class="metric-label">Validados y Certificados</span>
          </div>
        </mat-card>
      </div>

      <!-- Barra de Filtros y Estados -->
      <mat-card class="filter-card">
        <div class="filters-top-row">
          <div class="status-quick-pills">
            <button type="button" mat-stroked-button [class.active-pill]="activeStatusFilter() === ''" (click)="setStatusFilter('')">
              Todos
            </button>
            <button type="button" mat-stroked-button [class.active-pill]="activeStatusFilter() === 'PENDIENTE'" (click)="setStatusFilter('PENDIENTE')">
              Pendientes
            </button>
            <button type="button" mat-stroked-button [class.active-pill]="activeStatusFilter() === 'EN_PROCESO'" (click)="setStatusFilter('EN_PROCESO')">
              En Proceso
            </button>
            <button type="button" mat-stroked-button [class.active-pill]="activeStatusFilter() === 'COMPLETADO'" (click)="setStatusFilter('COMPLETADO')">
              Por Validar
            </button>
            <button type="button" mat-stroked-button [class.active-pill]="activeStatusFilter() === 'VALIDADO'" (click)="setStatusFilter('VALIDADO')">
              Validados
            </button>
          </div>
        </div>

        <form [formGroup]="filterForm" class="filter-fields-row">
          <mat-form-field appearance="outline" class="search-input" subscriptSizing="dynamic">
            <mat-label>Buscar orden o estudio</mat-label>
            <input matInput formControlName="search" placeholder="Ej. ORD-0001, Hemograma..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (filterForm.get('search')?.value) {
              <button mat-icon-button matSuffix (click)="filterForm.get('search')?.setValue('')" type="button">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="date-input" subscriptSizing="dynamic">
            <mat-label>Fecha Desde</mat-label>
            <input matInput type="date" formControlName="startDate" />
          </mat-form-field>

          <mat-form-field appearance="outline" class="date-input" subscriptSizing="dynamic">
            <mat-label>Fecha Hasta</mat-label>
            <input matInput type="date" formControlName="endDate" />
          </mat-form-field>

          <button mat-button color="warn" type="button" (click)="resetFilters()">
            <mat-icon>restart_alt</mat-icon> Limpiar
          </button>
        </form>
      </mat-card>

      <!-- Tabla de Estudios y Resultados -->
      <mat-card class="table-card">
        @if (isLoading()) {
          <div class="loading-overlay">
            <mat-progress-spinner diameter="40" mode="indeterminate"></mat-progress-spinner>
            <span>Cargando cola analítica...</span>
          </div>
        }

        <div class="table-container desktop-only-table">
          <table mat-table [dataSource]="orderTests()" class="results-table">
            <!-- N° Orden -->
            <ng-container matColumnDef="order">
              <th mat-header-cell *matHeaderCellDef class="col-order">N° Orden</th>
              <td mat-cell *matCellDef="let row" class="col-order">
                <a [routerLink]="['/orders', row.order_id]" class="order-link-pill">
                  {{ row.order?.order_number || '--' }}
                </a>
              </td>
            </ng-container>

            <!-- Fecha de Ingreso -->
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef class="col-date">Fecha Ingreso</th>
              <td mat-cell *matCellDef="let row" class="col-date">
                <div class="date-stack">
                  <span class="d-main">{{ row.order?.created_at | date:'dd/MM/yyyy' }}</span>
                  <span class="d-sub">{{ row.order?.created_at | date:'HH:mm' }}</span>
                </div>
              </td>
            </ng-container>

            <!-- Paciente -->
            <ng-container matColumnDef="patient">
              <th mat-header-cell *matHeaderCellDef class="col-patient">Paciente</th>
              <td mat-cell *matCellDef="let row" class="col-patient">
                <div class="patient-stack">
                  <strong>{{ row.order?.patient?.last_names }}, {{ row.order?.patient?.first_names }}</strong>
                  <span class="patient-meta">
                    {{ calculateAge(row.order?.patient?.birth_date) }} años •
                    {{ row.order?.patient?.gender === 'M' ? 'Masc.' : 'Fem.' }} •
                    {{ row.order?.patient?.code }}
                  </span>
                </div>
              </td>
            </ng-container>

            <!-- Estudio a Procesar -->
            <ng-container matColumnDef="study">
              <th mat-header-cell *matHeaderCellDef class="col-study">Estudio / Muestra</th>
              <td mat-cell *matCellDef="let row" class="col-study">
                <div class="study-stack">
                  <strong class="study-name">{{ row.study?.name }}</strong>
                  <span class="sample-tag">
                    <mat-icon>science</mat-icon> {{ row.study?.sample_type }}
                  </span>
                </div>
              </td>
            </ng-container>

            <!-- Estado del Análisis -->
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef class="col-status text-center">Estado Clínico</th>
              <td mat-cell *matCellDef="let row" class="col-status text-center">
                <span class="status-badge" [ngClass]="getStatusBadgeClass(row.status)">
                  {{ row.status }}
                </span>
              </td>
            </ng-container>

            <!-- Técnico / Validador -->
            <ng-container matColumnDef="staff">
              <th mat-header-cell *matHeaderCellDef class="col-staff">Trazabilidad</th>
              <td mat-cell *matCellDef="let row" class="col-staff">
                <div class="staff-stack">
                  @if (row.results?.[0]?.technician?.full_name) {
                    <span class="staff-row">
                      <mat-icon>person</mat-icon> Téc: {{ row.results?.[0]?.technician?.full_name }}
                    </span>
                  }
                  @if (row.validator?.full_name || row.results?.[0]?.validator?.full_name) {
                    <span class="staff-row text-green">
                      <mat-icon>verified</mat-icon> Val: {{ row.validator?.full_name || row.results?.[0]?.validator?.full_name }}
                    </span>
                  }
                  @if (row.results?.[0]?.version && row.results?.[0]?.version > 1) {
                    <span class="version-pill">v{{ row.results?.[0]?.version }}</span>
                  }
                  @if (!row.results?.[0]?.technician?.full_name && !row.validator?.full_name && !row.results?.[0]?.validator?.full_name) {
                    <span class="staff-empty">Sin procesar</span>
                  }
                </div>
              </td>
            </ng-container>

            <!-- Acciones -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="col-actions text-right">Acciones</th>
              <td mat-cell *matCellDef="let row" class="col-actions text-right">
                <div class="actions-group">
                  <!-- Botón de Ingreso de Resultados -->
                  @if (row.status === 'PENDIENTE' || row.status === 'EN_PROCESO') {
                    <button mat-flat-button color="primary" class="btn-action-primary" (click)="openResultEntry(row)">
                      <mat-icon>edit_note</mat-icon> Ingresar
                    </button>
                  } @else if (row.status === 'COMPLETADO') {
                    <button mat-flat-button color="accent" class="btn-action-accent" (click)="openValidateDialog(row)">
                      <mat-icon>verified</mat-icon> Validar
                    </button>
                    <button mat-icon-button (click)="openResultEntry(row)" matTooltip="Ver o Editar Valores">
                      <mat-icon>edit</mat-icon>
                    </button>
                  } @else if (row.status === 'VALIDADO') {
                    <button mat-stroked-button color="primary" class="btn-action-view" (click)="openResultEntry(row)" matTooltip="Ver o Corregir">
                      <mat-icon>visibility</mat-icon> Ver
                    </button>
                  }

                  <!-- Descarga y Envío de Informe PDF Oficial (solo para estados con resultados generados) -->
                  @if (row.status === 'COMPLETADO' || row.status === 'VALIDADO' || row.status === 'ENTREGADO') {
                    <button mat-icon-button color="primary" (click)="downloadReport(row)" matTooltip="Descargar Informe de Resultados (PDF)">
                      <mat-icon>picture_as_pdf</mat-icon>
                    </button>
                    <button mat-icon-button color="primary" (click)="emailReport(row)" matTooltip="Enviar Informe PDF por Correo">
                      <mat-icon>forward_to_inbox</mat-icon>
                    </button>
                    <button mat-icon-button (click)="printReport(row)" matTooltip="Imprimir Informe">
                      <mat-icon>print</mat-icon>
                    </button>
                  }

                  <!-- Botón Borrar Resultados (Solo Administrador) -->
                  @if (isAdmin() && row.status !== 'PENDIENTE') {
                    <button mat-icon-button color="warn" (click)="confirmDeleteResult(row)" matTooltip="Borrar resultados (Solo Administrador)">
                      <mat-icon>delete_sweep</mat-icon>
                    </button>
                  }
                </div>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="row-hover"></tr>

            <tr class="mat-row" *matNoDataRow>
              <td class="mat-cell empty-table" [attr.colspan]="displayedColumns.length">
                <div class="empty-state">
                  <mat-icon>biotech</mat-icon>
                  <p class="empty-title">No hay estudios en la cola de trabajo</p>
                  <p class="empty-sub">Ajuste los filtros de estado o busque por número de orden.</p>
                </div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Vista de Tarjetas Operativas para Móviles -->
        <div class="mobile-cards-list">
          @if (orderTests().length === 0 && !isLoading()) {
            <div class="empty-state">
              <mat-icon>biotech</mat-icon>
              <p class="empty-title">No hay estudios en la cola de trabajo</p>
              <p class="empty-sub">Ajuste los filtros de estado o busque por número de orden.</p>
            </div>
          }

          @for (row of orderTests(); track row.id) {
            <div class="mobile-data-card">
              <div class="m-card-header">
                <a [routerLink]="['/orders', row.order_id]" class="order-link-pill">
                  {{ row.order?.order_number || '--' }}
                </a>
                <span class="status-badge" [ngClass]="getStatusBadgeClass(row.status)">
                  {{ row.status }}
                </span>
              </div>

              <div class="m-card-body">
                <span class="m-card-title">{{ row.study?.name }}</span>
                <div class="m-card-subtitle">
                  <span class="sample-tag">
                    <mat-icon>science</mat-icon> {{ row.study?.sample_type }}
                  </span>
                  <span>• {{ row.order?.created_at | date:'dd/MM/yyyy HH:mm' }}</span>
                </div>
              </div>

              <div class="m-card-grid">
                <div class="m-field full-span">
                  <span class="m-label">Paciente</span>
                  <span class="m-val">
                    {{ row.order?.patient?.last_names }}, {{ row.order?.patient?.first_names }}
                    ({{ calculateAge(row.order?.patient?.birth_date) }}a • {{ row.order?.patient?.gender === 'M' ? 'M' : 'F' }})
                  </span>
                </div>
                <div class="m-field full-span">
                  <span class="m-label">Trazabilidad</span>
                  <span class="m-val">
                    @if (row.results?.[0]?.technician?.full_name) {
                      Téc: {{ row.results?.[0]?.technician?.full_name }}
                    }
                    @if (row.validator?.full_name || row.results?.[0]?.validator?.full_name) {
                      • Val: {{ row.validator?.full_name || row.results?.[0]?.validator?.full_name }}
                    }
                    @if (!row.results?.[0]?.technician?.full_name && !row.validator?.full_name && !row.results?.[0]?.validator?.full_name) {
                      <span class="staff-empty">Sin procesar</span>
                    }
                  </span>
                </div>
              </div>

              <div class="m-card-actions">
                @if (row.status === 'PENDIENTE' || row.status === 'EN_PROCESO') {
                  <button mat-flat-button color="primary" class="btn-m-grow" (click)="openResultEntry(row)">
                    <mat-icon>edit_note</mat-icon> Ingresar Resultado
                  </button>
                } @else if (row.status === 'COMPLETADO') {
                  <button mat-flat-button color="accent" class="btn-m-grow" (click)="openValidateDialog(row)">
                    <mat-icon>verified</mat-icon> Validar
                  </button>
                  <button mat-stroked-button (click)="openResultEntry(row)">
                    <mat-icon>edit</mat-icon> Editar
                  </button>
                } @else if (row.status === 'VALIDADO') {
                  <button mat-stroked-button color="primary" class="btn-m-grow" (click)="openResultEntry(row)">
                    <mat-icon>visibility</mat-icon> Ver / Corregir
                  </button>
                }

                @if (row.status === 'COMPLETADO' || row.status === 'VALIDADO' || row.status === 'ENTREGADO') {
                  <button mat-icon-button color="primary" (click)="downloadReport(row)" aria-label="Descargar PDF">
                    <mat-icon>picture_as_pdf</mat-icon>
                  </button>
                  <button mat-icon-button color="primary" (click)="emailReport(row)" aria-label="Enviar PDF por Correo">
                    <mat-icon>forward_to_inbox</mat-icon>
                  </button>
                  <button mat-icon-button (click)="printReport(row)" aria-label="Imprimir">
                    <mat-icon>print</mat-icon>
                  </button>
                }

                @if (isAdmin() && row.status !== 'PENDIENTE') {
                  <button mat-icon-button color="warn" (click)="confirmDeleteResult(row)" aria-label="Borrar resultados">
                    <mat-icon>delete_sweep</mat-icon>
                  </button>
                }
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
    .results-page {
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;

      @media (max-width: 640px) {
        gap: 1rem;
      }
    }

    .page-header {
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

          @media (max-width: 540px) {
            width: 38px;
            height: 38px;
          }

          mat-icon { font-size: 26px; width: 26px; height: 26px; }

          &.gray { background: #f1f5f9; color: #64748b; }
          &.indigo { background: #e0e7ff; color: #4338ca; }
          &.amber { background: #fef3c7; color: #d97706; }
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
      display: flex;
      flex-direction: column;
      gap: 0.85rem;

      .status-quick-pills {
        display: flex;
        gap: 0.35rem;
        flex-wrap: wrap;

        button {
          height: 36px;
          font-size: 0.8rem;
          font-weight: 600;

          &.active-pill {
            background: #0284c7;
            color: #ffffff;
          }
        }
      }

      .filter-fields-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.85rem;
        align-items: center;

        .search-input { flex: 2 1 260px; min-width: 240px; }
        .date-input { flex: 1 1 180px; min-width: 175px; }

        @media (max-width: 640px) {
          .search-input, .date-input {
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

      .results-table {
        width: 100%;
        border-collapse: collapse;

        th.mat-header-cell {
          background: #f8fafc;
          color: var(--biolab-text-main);
          font-weight: 700;
          font-size: 0.825rem;
          border-bottom: 2px solid var(--biolab-border);
          padding: 0.85rem 1rem;
          white-space: nowrap;
          vertical-align: middle;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        td.mat-cell {
          padding: 0.85rem 1rem;
          border-bottom: 1px solid #f1f5f9;
          font-size: 0.875rem;
          vertical-align: middle;
        }

        .col-order {
          width: 180px;
          min-width: 180px;
          white-space: nowrap;
        }

        .col-date {
          width: 120px;
          min-width: 110px;
          white-space: nowrap;
        }

        .col-patient {
          min-width: 190px;
        }

        .col-study {
          min-width: 170px;
        }

        .col-status {
          width: 130px;
          min-width: 125px;
          text-align: center;
        }

        .col-staff {
          width: 160px;
          min-width: 150px;
        }

        .col-actions {
          width: 200px;
          min-width: 190px;
          text-align: right;
        }

        .text-center {
          text-align: center;
        }

        .text-right {
          text-align: right;
        }

        .row-hover:hover {
          background-color: #f8fafc;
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
      letter-spacing: 0.02em;

      &:hover {
        background: #0284c7;
        color: #ffffff;
      }
    }

    .date-stack, .patient-stack, .study-stack, .staff-stack {
      display: flex;
      flex-direction: column;
      gap: 2px;

      .d-main, .study-name { font-weight: 600; color: var(--biolab-text-main); }
      .d-sub, .patient-meta { font-size: 0.75rem; color: var(--biolab-text-muted); }
    }

    .sample-tag {
      font-size: 0.725rem;
      background: #f1f5f9;
      color: #334155;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      width: fit-content;

      mat-icon { font-size: 13px; width: 13px; height: 13px; }
    }

    .staff-row {
      font-size: 0.725rem;
      color: var(--biolab-text-muted);
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      mat-icon { font-size: 13px; width: 13px; height: 13px; }

      &.text-green { color: #15803d; font-weight: 600; }
    }

    .staff-empty {
      font-size: 0.75rem;
      color: #94a3b8;
      font-style: italic;
    }

    .version-pill {
      font-size: 0.65rem;
      background: #e0e7ff;
      color: #4338ca;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: 3px;
      width: fit-content;
    }

    .status-badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      white-space: nowrap;

      &.st-pendiente { background: #f1f5f9; color: #475569; }
      &.st-en-proceso { background: #e0e7ff; color: #4338ca; }
      &.st-completado { background: #fef3c7; color: #b45309; }
      &.st-validado { background: #dcfce7; color: #15803d; }
      &.st-entregado { background: #f3e8ff; color: #7e22ce; }
    }

    .actions-col {
      white-space: nowrap;

      .actions-group {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.25rem;
        white-space: nowrap;
      }

      .btn-action-primary, .btn-action-accent, .btn-action-view {
        height: 32px;
        font-size: 0.775rem;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }
    }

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
export class ResultListComponent implements OnInit {
  private resultService = inject(ResultService);
  private pdfService = inject(PdfService);
  private supabase = inject(SupabaseService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isAdmin = this.authService.isAdmin;

  readonly displayedColumns: string[] = [
    'order',
    'date',
    'patient',
    'study',
    'status',
    'staff',
    'actions'
  ];

  readonly orderTests = signal<any[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly totalCount = signal<number>(0);

  pageSize = 10;
  currentPage = 0;

  // Métricas
  readonly pendingCount = signal<number>(0);
  readonly inProcessCount = signal<number>(0);
  readonly readyToValidateCount = signal<number>(0);
  readonly validatedCount = signal<number>(0);

  readonly activeStatusFilter = signal<TestStatus | ''>('');

  readonly filterForm = new FormGroup({
    search: new FormControl(''),
    startDate: new FormControl(''),
    endDate: new FormControl('')
  });

  ngOnInit(): void {
    this.loadTests();

    this.filterForm.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged((p, c) => JSON.stringify(p) === JSON.stringify(c)))
      .subscribe(() => {
        this.currentPage = 0;
        this.loadTests();
      });
  }

  async loadTests(): Promise<void> {
    this.isLoading.set(true);
    try {
      const f = this.filterForm.value;
      const res = await this.resultService.getOrderTests({
        status: (this.activeStatusFilter() as TestStatus) || undefined,
        search: f.search || undefined,
        startDate: f.startDate || undefined,
        endDate: f.endDate || undefined,
        limit: this.pageSize,
        offset: this.currentPage * this.pageSize
      });

      this.orderTests.set(res.data);
      this.totalCount.set(res.count);

      // Calcular métricas
      this.pendingCount.set(res.data.filter(t => t.status === 'PENDIENTE').length);
      this.inProcessCount.set(res.data.filter(t => t.status === 'EN_PROCESO').length);
      this.readyToValidateCount.set(res.data.filter(t => t.status === 'COMPLETADO').length);
      this.validatedCount.set(res.data.filter(t => t.status === 'VALIDADO').length);
    } catch (err: any) {
      this.snackBar.open('Error al consultar pruebas: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  setStatusFilter(status: TestStatus | ''): void {
    this.activeStatusFilter.set(status);
    this.currentPage = 0;
    this.loadTests();
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadTests();
  }

  resetFilters(): void {
    this.activeStatusFilter.set('');
    this.filterForm.reset({
      search: '',
      startDate: '',
      endDate: ''
    });
  }

  calculateAge(birthDate?: string): number {
    return this.resultService.calculateAge(birthDate);
  }

  openResultEntry(row: any): void {
    const dialogRef = this.dialog.open(ResultEntryDialogComponent, {
      width: '840px',
      data: { orderTestId: row.id }
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadTests();
      }
    });
  }

  openValidateDialog(row: any): void {
    const latestResult = row.results?.find((r: any) => r.is_latest) || row.results?.[0];
    if (!latestResult) {
      this.openResultEntry(row);
      return;
    }

    const dialogRef = this.dialog.open(ResultValidateDialogComponent, {
      width: '500px',
      data: {
        orderTestId: row.id,
        resultId: latestResult.id,
        studyName: row.study?.name,
        patientName: `${row.order?.patient?.last_names}, ${row.order?.patient?.first_names}`
      }
    });

    dialogRef.afterClosed().subscribe(res => {
      if (res?.success) {
        this.loadTests();
      }
    });
  }

  async downloadReport(row: any): Promise<void> {
    try {
      const reportData = await this.resultService.getOrderResultsForReport(row.order_id);
      if (!reportData.order) {
        this.snackBar.open('No se pudo recuperar la información de la orden.', 'Cerrar', { duration: 3000 });
        return;
      }

      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );

      doc.save(`Informe_Clinico_${reportData.order.order_number}.pdf`);
      this.snackBar.open('Informe clínico descargado exitosamente.', 'OK', { duration: 2500 });
    } catch (err: any) {
      this.snackBar.open('Error generando informe PDF: ' + err.message, 'Cerrar', { duration: 4000 });
    }
  }

  async printReport(row: any): Promise<void> {
    try {
      const reportData = await this.resultService.getOrderResultsForReport(row.order_id);
      if (!reportData.order) {
        this.snackBar.open('No se pudo recuperar la orden.', 'Cerrar', { duration: 3000 });
        return;
      }

      const doc = await this.pdfService.generateClinicalReportPdf(
        reportData.order,
        reportData.tests,
        reportData.tests[0]?.validator || this.supabase.currentUser()
      );

      const blobUrl = doc.output('bloburl');
      window.open(blobUrl, '_blank');
    } catch (err: any) {
      this.snackBar.open('Error al abrir vista de impresión.', 'Cerrar', { duration: 3000 });
    }
  }

  emailReport(row: any): void {
    const patient = row.order?.patient;
    const patientName = patient ? `${patient.first_names} ${patient.last_names}` : 'Paciente';

    const dialogRef = this.dialog.open(SendEmailDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      data: {
        orderId: row.order_id,
        orderNumber: row.order?.order_number || '',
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

  confirmDeleteResult(row: any): void {
    if (!this.isAdmin()) {
      this.snackBar.open('Solo los administradores tienen permiso para eliminar resultados.', 'Cerrar', { duration: 3000 });
      return;
    }

    const studyName = row.study?.name || 'Estudio';
    const orderNumber = row.order?.order_number || 'N/A';
    const patientName = row.order?.patient
      ? `${row.order.patient.last_names}, ${row.order.patient.first_names}`
      : 'Paciente';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: '¿Eliminar Resultados del Estudio?',
        message: `¿Está seguro de que desea eliminar los resultados registrados para "${studyName}" de la orden ${orderNumber} (${patientName})? Los valores serán eliminados y el estudio volverá al estado PENDIENTE.`,
        confirmText: 'Sí, Eliminar Resultados',
        cancelText: 'Cancelar',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.resultService.deleteResult(row.id);
        if (res.success) {
          this.snackBar.open(`Resultados de "${studyName}" eliminados. El estudio volvió a Pendiente.`, 'OK', { duration: 4000 });
          this.loadTests();
        } else {
          this.snackBar.open(`Error al eliminar resultados: ${res.error}`, 'Cerrar', { duration: 5000 });
        }
      }
    });
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'PENDIENTE': return 'st-pendiente';
      case 'EN_PROCESO': return 'st-en-proceso';
      case 'COMPLETADO': return 'st-completado';
      case 'VALIDADO': return 'st-validado';
      case 'ENTREGADO': return 'st-entregado';
      default: return 'st-pendiente';
    }
  }
}
