import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { StudyService } from '../../../core/services/study.service';
import { StudyProfile, AllowedGender } from '../../../core/models';
import { ProfileFormDialogComponent } from '../profile-form-dialog/profile-form-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-profile-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  template: `
    <div class="profiles-page">
      <!-- Encabezado de Página -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Perfiles y Paquetes Clínicos</h1>
          <p class="page-subtitle">Configuración de paquetes multianálisis, modalidades de precio y compatibilidad biológica</p>
        </div>
        <button mat-flat-button color="primary" (click)="openCreateDialog()" class="add-button">
          <mat-icon>auto_awesome_motion</mat-icon>
          <span>Nuevo Perfil</span>
        </button>
      </div>

      <!-- Filtros y Búsqueda -->
      <div class="filters-card medical-card">
        <div class="filters-container">
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar perfil clínico</mat-label>
            <input matInput [formControl]="searchControl" placeholder="Ej: Lipídico, PERF-0001, Renal..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (searchControl.value) {
              <button mat-icon-button matSuffix (click)="searchControl.setValue('')">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="filter-select" subscriptSizing="dynamic">
            <mat-label>Sexo</mat-label>
            <mat-select [formControl]="genderControl">
              <mat-option value="AMBOS">Todos</mat-option>
              <mat-option value="M">Masculino</mat-option>
              <mat-option value="F">Femenino</mat-option>
            </mat-select>
          </mat-form-field>

          <div class="toggle-container">
            <mat-slide-toggle [formControl]="activeOnlyControl" color="primary">
              Solo Activos
            </mat-slide-toggle>
          </div>
        </div>
      </div>

      <!-- Listado de Perfiles (Cards Clínicas) -->
      @if (isLoading()) {
        <div class="loading-state">
          <mat-progress-spinner mode="indeterminate" diameter="40"></mat-progress-spinner>
          <span>Cargando perfiles clínicos...</span>
        </div>
      } @else if (profiles().length === 0) {
        <div class="empty-state medical-card">
          <mat-icon>view_list</mat-icon>
          <h3>No se encontraron perfiles</h3>
          <p>No existen paquetes clínicos que coincidan con la búsqueda.</p>
          <button mat-stroked-button color="primary" (click)="openCreateDialog()">
            <mat-icon>add</mat-icon> Crear Primer Perfil
          </button>
        </div>
      } @else {
        <div class="profiles-grid">
          @for (p of profiles(); track p.id) {
            <mat-card class="profile-card medical-card" [class.inactive-card]="!p.is_active">
              <!-- Cabecera de la Card -->
              <div class="card-top-row">
                <div class="code-and-gender">
                  <span class="profile-code">{{ p.code }}</span>
                  <span class="gender-pill" [ngClass]="p.allowed_gender.toLowerCase()">
                    <mat-icon>{{ p.allowed_gender === 'M' ? 'male' : (p.allowed_gender === 'F' ? 'female' : 'wc') }}</mat-icon>
                    {{ p.allowed_gender === 'AMBOS' ? 'Ambos Sexos' : (p.allowed_gender === 'M' ? 'Masculino' : 'Femenino') }}
                  </span>
                </div>
                <span class="status-badge" [ngClass]="p.is_active ? 'status-validado' : 'status-borrador'">
                  {{ p.is_active ? 'Activo' : 'Inactivo' }}
                </span>
              </div>

              <!-- Título y Descripción -->
              <h2 class="profile-title">{{ p.name }}</h2>
              <p class="profile-desc">{{ p.description || 'Sin descripción clínica adicional.' }}</p>

              <!-- Bloque Financiero y Modalidad de Precio -->
              <div class="pricing-box">
                <div class="mode-badge" [ngClass]="p.pricing_mode === 'SPECIAL_PRICE' ? 'mode-special' : 'mode-auto'">
                  <mat-icon>{{ p.pricing_mode === 'SPECIAL_PRICE' ? 'local_offer' : 'calculate' }}</mat-icon>
                  <span>{{ p.pricing_mode === 'SPECIAL_PRICE' ? 'PRECIO ESPECIAL' : 'SUMA AUTOMÁTICA' }}</span>
                </div>

                <div class="price-display">
                  <span class="price-label">Precio Cobrado:</span>
                  <span class="price-value">Q{{ p.calculated_price | number:'1.2-2' }}</span>
                </div>

                <!-- Comparativa de ahorro en Modalidad Especial -->
                @if (p.pricing_mode === 'SPECIAL_PRICE') {
                  <div class="savings-row">
                    <span class="sum-text">Suma individual: Q{{ getStudiesSum(p) | number:'1.2-2' }}</span>
                    @if (getSavings(p) > 0) {
                      <span class="discount-pill">
                        Ahorro Q{{ getSavings(p) | number:'1.2-2' }}
                      </span>
                    }
                  </div>
                }
              </div>

              <mat-divider></mat-divider>

              <!-- Lista de Estudios Componentes -->
              <div class="studies-section">
                <span class="section-label">Estudios Incluidos ({{ p.studies?.length || 0 }}):</span>
                <div class="studies-chip-list">
                  @for (s of p.studies; track s.id) {
                    <span class="study-mini-chip" [matTooltip]="'Precio individual: Q' + (s.individual_price | number:'1.2-2')">
                      {{ s.name }}
                    </span>
                  }
                  @if (!p.studies || p.studies.length === 0) {
                    <span class="no-studies-text">Sin estudios vinculados</span>
                  }
                </div>
              </div>

              <mat-divider></mat-divider>

              <!-- Acciones de Card -->
              <div class="card-actions">
                <button mat-button color="primary" (click)="openEditDialog(p)">
                  <mat-icon>edit</mat-icon> Editar
                </button>
                <button 
                  mat-button 
                  [color]="p.is_active ? 'warn' : 'accent'" 
                  (click)="confirmToggleStatus(p)">
                  <mat-icon>{{ p.is_active ? 'block' : 'check_circle' }}</mat-icon>
                  {{ p.is_active ? 'Desactivar' : 'Activar' }}
                </button>
              </div>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .profiles-page {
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
        .filter-select {
          width: 160px;
        }

        @media (max-width: 600px) {
          gap: 0.75rem;
          .search-field, .filter-select {
            flex: 1 1 100%;
            width: 100%;
          }
        }
      }
    }

    .loading-state, .empty-state {
      text-align: center;
      padding: 3.5rem 1.5rem;
      color: var(--biolab-text-muted);
    }

    .profiles-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
      gap: 1.25rem;
    }

    .profile-card {
      padding: 1.25rem !important;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      border-radius: 10px;
      transition: transform 0.2s ease, box-shadow 0.2s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
      }

      &.inactive-card {
        opacity: 0.65;
        background-color: #f8fafc;
      }

      .card-top-row {
        display: flex;
        justify-content: space-between;
        align-items: center;

        .code-and-gender {
          display: flex;
          align-items: center;
          gap: 0.5rem;

          .profile-code {
            font-weight: 700;
            font-family: monospace;
            color: #0284c7;
            background-color: #e0f2fe;
            padding: 0.15rem 0.45rem;
            border-radius: 4px;
            font-size: 0.8rem;
          }

          .gender-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.2rem;
            padding: 0.15rem 0.45rem;
            border-radius: 9999px;
            font-size: 0.725rem;
            font-weight: 600;

            mat-icon {
              font-size: 13px;
              width: 13px;
              height: 13px;
            }

            &.ambos { background: #f1f5f9; color: #475569; }
            &.m { background: #e0f2fe; color: #0369a1; }
            &.f { background: #fce7f3; color: #db2777; }
          }
        }
      }

      .profile-title {
        font-size: 1.15rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }

      .profile-desc {
        font-size: 0.825rem;
        color: var(--biolab-text-muted);
        margin: 0;
        line-height: 1.4;
        min-height: 2.4em;
      }

      .pricing-box {
        background-color: #f8fafc;
        border: 1px solid var(--biolab-border);
        border-radius: 6px;
        padding: 0.75rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;

        .mode-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          width: fit-content;

          mat-icon {
            font-size: 14px;
            width: 14px;
            height: 14px;
          }

          &.mode-special {
            color: #b45309;
          }
          &.mode-auto {
            color: #0369a1;
          }
        }

        .price-display {
          display: flex;
          justify-content: space-between;
          align-items: baseline;

          .price-label {
            font-size: 0.8rem;
            color: var(--biolab-text-muted);
            font-weight: 600;
          }
          .price-value {
            font-size: 1.35rem;
            font-weight: 800;
            color: #047857;
          }
        }

        .savings-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.75rem;

          .sum-text {
            color: #94a3b8;
            text-decoration: line-through;
          }

          .discount-pill {
            background-color: #dcfce7;
            color: #15803d;
            font-weight: 700;
            padding: 0.1rem 0.4rem;
            border-radius: 4px;
          }
        }
      }

      .studies-section {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;

        .section-label {
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
          color: var(--biolab-text-muted);
        }

        .studies-chip-list {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;

          .study-mini-chip {
            background-color: #f1f5f9;
            color: #334155;
            font-size: 0.75rem;
            padding: 0.2rem 0.55rem;
            border-radius: 4px;
            border: 1px solid #e2e8f0;
          }

          .no-studies-text {
            font-size: 0.75rem;
            font-style: italic;
            color: #94a3b8;
          }
        }
      }

      .card-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        margin-top: auto;
      }
    }
  `]
})
export class ProfileListComponent implements OnInit {
  private studyService = inject(StudyService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly profiles = signal<StudyProfile[]>([]);
  readonly isLoading = signal<boolean>(true);

  readonly searchControl = new FormControl('');
  readonly genderControl = new FormControl<AllowedGender>('AMBOS');
  readonly activeOnlyControl = new FormControl(true);

  ngOnInit(): void {
    this.loadProfiles();

    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => this.loadProfiles());

    this.genderControl.valueChanges.subscribe(() => this.loadProfiles());
    this.activeOnlyControl.valueChanges.subscribe(() => this.loadProfiles());
  }

  async loadProfiles(): Promise<void> {
    this.isLoading.set(true);
    const data = await this.studyService.getProfiles({
      search: this.searchControl.value || '',
      gender: this.genderControl.value || undefined,
      activeOnly: this.activeOnlyControl.value ?? true
    });

    this.isLoading.set(false);
    this.profiles.set(data);
  }

  getStudiesSum(p: StudyProfile): number {
    return (p.studies || []).reduce((acc, s) => acc + Number(s.individual_price || 0), 0);
  }

  getSavings(p: StudyProfile): number {
    const sum = this.getStudiesSum(p);
    const charged = Number(p.calculated_price || 0);
    return Math.max(0, sum - charged);
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(ProfileFormDialogComponent, {
      width: '740px',
      data: {}
    });

    dialogRef.afterClosed().subscribe((created: boolean) => {
      if (created) {
        this.snackBar.open('Perfil clínico creado correctamente.', 'Cerrar', { duration: 3500 });
        this.loadProfiles();
      }
    });
  }

  openEditDialog(profile: StudyProfile): void {
    const dialogRef = this.dialog.open(ProfileFormDialogComponent, {
      width: '740px',
      data: { profile }
    });

    dialogRef.afterClosed().subscribe((updated: boolean) => {
      if (updated) {
        this.snackBar.open('Perfil clínico actualizado.', 'Cerrar', { duration: 3500 });
        this.loadProfiles();
      }
    });
  }

  confirmToggleStatus(profile: StudyProfile): void {
    const targetState = !profile.is_active;
    const action = targetState ? 'activar' : 'desactivar';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        title: `¿Desea ${action} el perfil?`,
        message: targetState
          ? `El perfil "${profile.name}" volverá a estar disponible para cotización y órdenes.`
          : `Al desactivar "${profile.name}", no podrá seleccionarse en nuevas órdenes. Las órdenes previas que lo contengan se mantendrán intactas.`,
        confirmText: targetState ? 'Activar' : 'Desactivar',
        color: targetState ? 'primary' : 'warn',
        icon: targetState ? 'check_circle' : 'block'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.studyService.toggleProfileStatus(profile.id, targetState);
        if (res.success) {
          this.snackBar.open(`Perfil ${action}do correctamente.`, 'Cerrar', { duration: 3000 });
          this.loadProfiles();
        } else {
          this.snackBar.open(`Error: ${res.error}`, 'Cerrar', { duration: 4000 });
        }
      }
    });
  }
}
