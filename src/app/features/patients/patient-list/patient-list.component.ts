import { Component, inject, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { PatientService } from '../../../core/services/patient.service';
import { Patient } from '../../../core/models';
import { PatientFormDialogComponent } from '../patient-form-dialog/patient-form-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-patient-list',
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
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatMenuModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  template: `
    <div class="patients-page">
      <!-- Encabezado de Página -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Gestión de Pacientes</h1>
          <p class="page-subtitle">Registro, edición y consulta de historial clínico de pacientes</p>
        </div>
        <button mat-flat-button color="primary" (click)="openCreateDialog()" class="add-button">
          <mat-icon>person_add</mat-icon>
          <span>Nuevo Paciente</span>
        </button>
      </div>

      <!-- Filtros y Búsqueda -->
      <div class="filters-card medical-card">
        <div class="filters-container">
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar paciente (nombre o DPI)</mat-label>
            <input matInput [formControl]="searchControl" placeholder="Ej: Juan, PAC-0001, 2541..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (searchControl.value) {
              <button mat-icon-button matSuffix (click)="searchControl.setValue('')" aria-label="Limpiar">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <div class="toggle-container">
            <mat-slide-toggle [formControl]="activeOnlyControl" color="primary">
              Solo Activos
            </mat-slide-toggle>
          </div>
        </div>
      </div>

      <!-- Tabla de Pacientes -->
      <div class="table-card medical-card">
        @if (isLoading()) {
          <div class="table-loading">
            <mat-progress-spinner mode="indeterminate" diameter="40"></mat-progress-spinner>
            <span>Cargando pacientes...</span>
          </div>
        } @else if (patients().length === 0) {
          <div class="empty-state">
            <div class="empty-icon-box">
              <mat-icon>people_outline</mat-icon>
            </div>
            <h3>No se encontraron pacientes</h3>
            <p>No hay pacientes registrados con los criterios de búsqueda especificados.</p>
            <button mat-stroked-button color="primary" (click)="openCreateDialog()">
              <mat-icon>add</mat-icon> Registrar Primer Paciente
            </button>
          </div>
        } @else {
          <div class="biolab-table-container desktop-only-table">
            <table mat-table [dataSource]="patients()">
              <!-- Código -->
              <ng-container matColumnDef="code">
                <th mat-header-cell *matHeaderCellDef>Código</th>
                <td mat-cell *matCellDef="let p">
                  <span class="patient-code">{{ p.code }}</span>
                </td>
              </ng-container>

              <!-- Nombre y Apellidos -->
              <ng-container matColumnDef="fullName">
                <th mat-header-cell *matHeaderCellDef>Paciente</th>
                <td mat-cell *matCellDef="let p">
                  <div class="patient-name-cell">
                    <span class="name-bold">{{ p.last_names }}, {{ p.first_names }}</span>
                    @if (p.identification_document) {
                      <span class="dpi-text">DPI: {{ p.identification_document }}</span>
                    }
                  </div>
                </td>
              </ng-container>

              <!-- Sexo -->
              <ng-container matColumnDef="gender">
                <th mat-header-cell *matHeaderCellDef>Sexo</th>
                <td mat-cell *matCellDef="let p">
                  <span class="gender-pill" [ngClass]="p.gender === 'M' ? 'male' : 'female'">
                    <mat-icon>{{ p.gender === 'M' ? 'male' : 'female' }}</mat-icon>
                    {{ p.gender === 'M' ? 'Masc' : 'Fem' }}
                  </span>
                </td>
              </ng-container>

              <!-- Edad -->
              <ng-container matColumnDef="age">
                <th mat-header-cell *matHeaderCellDef>Edad</th>
                <td mat-cell *matCellDef="let p">
                  <span class="age-text">{{ p.age }} años</span>
                </td>
              </ng-container>

              <!-- Contacto -->
              <ng-container matColumnDef="contact">
                <th mat-header-cell *matHeaderCellDef>Contacto</th>
                <td mat-cell *matCellDef="let p">
                  <div class="contact-cell">
                    @if (p.phone) {
                      <span><mat-icon>phone</mat-icon> {{ p.phone }}</span>
                    }
                    @if (p.email) {
                      <span><mat-icon>email</mat-icon> {{ p.email }}</span>
                    }
                    @if (!p.phone && !p.email) {
                      <span class="muted-text">Sin registrar</span>
                    }
                  </div>
                </td>
              </ng-container>

              <!-- Estado -->
              <ng-container matColumnDef="is_active">
                <th mat-header-cell *matHeaderCellDef>Estado</th>
                <td mat-cell *matCellDef="let p">
                  <span class="status-badge" [ngClass]="p.is_active ? 'status-validado' : 'status-borrador'">
                    {{ p.is_active ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
              </ng-container>

              <!-- Acciones -->
              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef class="actions-header">Acciones</th>
                <td mat-cell *matCellDef="let p" class="actions-cell">
                  <button mat-icon-button [routerLink]="['/patients', p.id]" matTooltip="Ver Ficha e Historial" color="primary">
                    <mat-icon>visibility</mat-icon>
                  </button>

                  <button mat-icon-button (click)="openEditDialog(p)" matTooltip="Editar Paciente">
                    <mat-icon>edit</mat-icon>
                  </button>

                  <button mat-icon-button [matMenuTriggerFor]="patientMenu" aria-label="Más opciones">
                    <mat-icon>more_vert</mat-icon>
                  </button>

                  <mat-menu #patientMenu="matMenu">
                    <button mat-menu-item [routerLink]="['/orders/new']" [queryParams]="{ patientId: p.id }">
                      <mat-icon color="primary">add_shopping_cart</mat-icon>
                      <span>Crear Orden Clínica</span>
                    </button>
                    <mat-divider></mat-divider>
                    @if (p.is_active) {
                      <button mat-menu-item (click)="confirmToggleStatus(p, false)">
                        <mat-icon color="warn">person_off</mat-icon>
                        <span>Desactivar Paciente</span>
                      </button>
                    } @else {
                      <button mat-menu-item (click)="confirmToggleStatus(p, true)">
                        <mat-icon color="primary">how_to_reg</mat-icon>
                        <span>Activar Paciente</span>
                      </button>
                    }
                  </mat-menu>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
            </table>
          </div>

          <!-- Vista de Tarjetas Operativas para Móviles -->
          <div class="mobile-cards-list">
            @for (p of patients(); track p.id) {
              <div class="mobile-data-card">
                <div class="m-card-header">
                  <span class="patient-code">{{ p.code }}</span>
                  <div class="m-card-badges">
                    <span class="gender-pill" [ngClass]="p.gender === 'M' ? 'male' : 'female'">
                      <mat-icon>{{ p.gender === 'M' ? 'male' : 'female' }}</mat-icon>
                      {{ p.gender === 'M' ? 'Masc' : 'Fem' }}
                    </span>
                    <span class="status-badge" [ngClass]="p.is_active ? 'status-validado' : 'status-borrador'">
                      {{ p.is_active ? 'Activo' : 'Inactivo' }}
                    </span>
                  </div>
                </div>

                <div class="m-card-body">
                  <a [routerLink]="['/patients', p.id]" class="m-card-title">
                    {{ p.last_names }}, {{ p.first_names }}
                  </a>
                  <span class="m-card-subtitle">
                    {{ p.age }} años
                    @if (p.identification_document) {
                      • DPI: {{ p.identification_document }}
                    }
                  </span>
                </div>

                <div class="m-card-grid">
                  <div class="m-field">
                    <span class="m-label">Teléfono</span>
                    <span class="m-val">{{ p.phone || 'Sin registrar' }}</span>
                  </div>
                  <div class="m-field">
                    <span class="m-label">Correo</span>
                    <span class="m-val">{{ p.email || 'Sin registrar' }}</span>
                  </div>
                </div>

                <div class="m-card-actions">
                  <a mat-stroked-button color="primary" class="btn-m-grow" [routerLink]="['/patients', p.id]">
                    <mat-icon>visibility</mat-icon> Historial
                  </a>
                  <a mat-flat-button color="primary" class="btn-m-grow" [routerLink]="['/orders/new']" [queryParams]="{ patientId: p.id }">
                    <mat-icon>add_shopping_cart</mat-icon> Nueva Orden
                  </a>
                  <button mat-icon-button (click)="openEditDialog(p)" aria-label="Editar">
                    <mat-icon>edit</mat-icon>
                  </button>
                </div>
              </div>
            }
          </div>

          <mat-paginator 
            [length]="totalCount()" 
            [pageSize]="pageSize" 
            [pageSizeOptions]="[10, 20, 50]" 
            (page)="onPageChange($event)"
            showFirstLastButtons>
          </mat-paginator>
        }
      </div>
    </div>
  `,
  styles: [`
    .patients-page {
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
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }
      .page-subtitle {
        font-size: 0.875rem;
        color: var(--biolab-text-muted);
        margin: 0.25rem 0 0;
      }
      .add-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        background-color: #0284c7 !important;

        @media (max-width: 540px) {
          width: 100%;
          height: 44px;
        }
      }
    }

    .filters-card {
      padding: 1rem 1.25rem !important;

      .filters-container {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        flex-wrap: wrap;

        .search-field {
          flex: 1 1 240px;
          min-width: 0;
        }

        @media (max-width: 600px) {
          gap: 0.75rem;
          .search-field {
            flex: 1 1 100%;
            width: 100%;
          }
        }

        .toggle-container {
          display: flex;
          align-items: center;
        }
      }
    }

    .table-card {
      padding: 0 !important;
      overflow: hidden;
    }

    .table-loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      padding: 3rem;
      color: var(--biolab-text-muted);
    }

    .empty-state {
      text-align: center;
      padding: 3.5rem 1.5rem;

      .empty-icon-box {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        background-color: #f1f5f9;
        color: #94a3b8;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 1rem;

        mat-icon {
          font-size: 32px;
          width: 32px;
          height: 32px;
        }
      }

      h3 {
        font-size: 1.15rem;
        font-weight: 600;
        margin: 0 0 0.25rem;
      }

      p {
        font-size: 0.875rem;
        color: var(--biolab-text-muted);
        margin: 0 0 1.25rem;
      }
    }

    .patient-code {
      font-weight: 700;
      font-family: monospace;
      color: #0284c7;
      background-color: #e0f2fe;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
    }

    .patient-name-cell {
      display: flex;
      flex-direction: column;

      .name-bold {
        font-weight: 600;
        color: var(--biolab-text-main);
      }

      .dpi-text {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }

    .gender-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      padding: 0.2rem 0.5rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }

      &.male {
        background-color: #e0f2fe;
        color: #0369a1;
      }
      &.female {
        background-color: #fce7f3;
        color: #be185d;
      }
    }

    .age-text {
      font-weight: 500;
    }

    .contact-cell {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.775rem;
      color: var(--biolab-text-muted);

      span {
        display: flex;
        align-items: center;
        gap: 0.25rem;

        mat-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
        }
      }

      .muted-text {
        font-style: italic;
        color: #94a3b8;
      }
    }

    .actions-header {
      text-align: right;
    }

    .actions-cell {
      text-align: right;
      white-space: nowrap;
    }
  `]
})
export class PatientListComponent implements OnInit {
  private patientService = inject(PatientService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly patients = signal<Patient[]>([]);
  readonly totalCount = signal<number>(0);
  readonly isLoading = signal<boolean>(true);

  readonly searchControl = new FormControl('');
  readonly activeOnlyControl = new FormControl(true);

  readonly displayedColumns: string[] = ['code', 'fullName', 'gender', 'age', 'contact', 'is_active', 'actions'];
  
  pageSize = 10;
  currentPage = 0;

  ngOnInit(): void {
    this.loadPatients();

    // Filtro con debounce en vivo
    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage = 0;
        this.loadPatients();
      });

    this.activeOnlyControl.valueChanges.subscribe(() => {
      this.currentPage = 0;
      this.loadPatients();
    });
  }

  async loadPatients(): Promise<void> {
    this.isLoading.set(true);
    const result = await this.patientService.getPatients({
      search: this.searchControl.value || '',
      activeOnly: this.activeOnlyControl.value ?? true,
      limit: this.pageSize,
      offset: this.currentPage * this.pageSize
    });

    this.isLoading.set(false);
    this.patients.set(result.data);
    this.totalCount.set(result.count);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex;
    this.loadPatients();
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(PatientFormDialogComponent, {
      width: '680px',
      data: {}
    });

    dialogRef.afterClosed().subscribe((newPatient: Patient | null) => {
      if (newPatient) {
        this.snackBar.open(`Paciente ${newPatient.first_names} ${newPatient.last_names} registrado con éxito.`, 'Cerrar', {
          duration: 3500
        });
        this.loadPatients();
      }
    });
  }

  openEditDialog(patient: Patient): void {
    const dialogRef = this.dialog.open(PatientFormDialogComponent, {
      width: '680px',
      data: { patient }
    });

    dialogRef.afterClosed().subscribe((updated: Patient | null) => {
      if (updated) {
        this.snackBar.open(`Datos de ${updated.first_names} ${updated.last_names} actualizados.`, 'Cerrar', {
          duration: 3500
        });
        this.loadPatients();
      }
    });
  }

  confirmToggleStatus(patient: Patient, targetActive: boolean): void {
    const actionText = targetActive ? 'activar' : 'desactivar';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        title: `¿Desea ${actionText} a este paciente?`,
        message: targetActive
          ? `El paciente ${patient.first_names} ${patient.last_names} volverá a estar disponible para nuevas órdenes.`
          : `Al desactivar a ${patient.first_names} ${patient.last_names}, no aparecerá en búsquedas estándar ni se podrán crear nuevas órdenes para él. Su historial clínico y financiero se preservará intacto.`,
        confirmText: targetActive ? 'Activar Paciente' : 'Desactivar',
        color: targetActive ? 'primary' : 'warn',
        icon: targetActive ? 'how_to_reg' : 'person_off'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.patientService.togglePatientStatus(patient.id, targetActive);
        if (res.success) {
          this.snackBar.open(`Paciente ${actionText}do correctamente.`, 'Cerrar', { duration: 3000 });
          this.loadPatients();
        } else {
          this.snackBar.open(`Error: ${res.error}`, 'Cerrar', { duration: 4000 });
        }
      }
    });
  }
}
