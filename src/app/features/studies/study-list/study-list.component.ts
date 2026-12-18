import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyCategory, StudyProfile, AllowedGender } from '../../../core/models';
import { StudyFormDialogComponent } from '../study-form-dialog/study-form-dialog.component';
import { ParameterDialogComponent } from '../parameter-dialog/parameter-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-study-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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
    <div class="studies-page">
      <!-- Encabezado de Página -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Catálogo de Estudios Clínicos</h1>
          <p class="page-subtitle">Administración de pruebas individuales, precios y requerimientos de toma de muestra</p>
        </div>
        <button mat-flat-button color="primary" (click)="openCreateDialog()" class="add-button">
          <mat-icon>add_circle</mat-icon>
          <span>Nuevo Estudio</span>
        </button>
      </div>

      <!-- Filtros y Búsqueda -->
      <div class="filters-card medical-card">
        <div class="filters-container">
          <!-- Buscador -->
          <mat-form-field appearance="outline" class="search-field" subscriptSizing="dynamic">
            <mat-label>Buscar estudio o muestra</mat-label>
            <input matInput [formControl]="searchControl" placeholder="Ej: Glucosa, EST-0001, Suero..." />
            <mat-icon matPrefix>search</mat-icon>
            @if (searchControl.value) {
              <button mat-icon-button matSuffix (click)="searchControl.setValue('')">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>

          <!-- Filtro Categoría -->
          <mat-form-field appearance="outline" class="filter-select" subscriptSizing="dynamic">
            <mat-label>Categoría</mat-label>
            <mat-select [formControl]="categoryControl">
              <mat-option value="">Todas las áreas</mat-option>
              @for (cat of categories(); track cat.id) {
                <mat-option [value]="cat.id">{{ cat.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <!-- Filtro Sexo -->
          <mat-form-field appearance="outline" class="filter-select-sm" subscriptSizing="dynamic">
            <mat-label>Sexo</mat-label>
            <mat-select [formControl]="genderControl">
              <mat-option value="AMBOS">Todos</mat-option>
              <mat-option value="M">Masculino</mat-option>
              <mat-option value="F">Femenino</mat-option>
            </mat-select>
          </mat-form-field>

          <!-- Solo Activos -->
          <div class="toggle-container">
            <mat-slide-toggle [formControl]="activeOnlyControl" color="primary">
              Solo Activos
            </mat-slide-toggle>
          </div>
        </div>
      </div>

      <!-- Tabla de Estudios -->
      <div class="table-card medical-card">
        @if (isLoading()) {
          <div class="table-loading">
            <mat-progress-spinner mode="indeterminate" diameter="40"></mat-progress-spinner>
            <span>Cargando catálogo de estudios...</span>
          </div>
        } @else if (studies().length === 0) {
          <div class="empty-state">
            <div class="empty-icon-box">
              <mat-icon>biotech</mat-icon>
            </div>
            <h3>No se encontraron estudios</h3>
            <p>No existen pruebas que coincidan con los filtros de búsqueda.</p>
            <button mat-stroked-button color="primary" (click)="openCreateDialog()">
              <mat-icon>add</mat-icon> Crear Nuevo Estudio
            </button>
          </div>
        } @else {
          <div class="biolab-table-container desktop-only-table">
            <table mat-table [dataSource]="studies()" matSort (matSortChange)="onSortChange($event)">
              <!-- Código -->
              <ng-container matColumnDef="code">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Código</th>
                <td mat-cell *matCellDef="let s">
                  <span class="study-code">{{ s.code }}</span>
                </td>
              </ng-container>

              <!-- Nombre -->
              <ng-container matColumnDef="name">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Estudio Clínico</th>
                <td mat-cell *matCellDef="let s">
                  <div class="study-name-cell">
                    <span class="name-bold">{{ s.name }}</span>
                    @if (s.preparation_instructions) {
                      <span class="prep-text" [matTooltip]="s.preparation_instructions">
                        <mat-icon>info</mat-icon> {{ s.preparation_instructions }}
                      </span>
                    }
                  </div>
                </td>
              </ng-container>

              <!-- Área / Categoría -->
              <ng-container matColumnDef="category">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Área / Sección</th>
                <td mat-cell *matCellDef="let s">
                  <span class="category-chip">{{ s.category?.name || 'General' }}</span>
                </td>
              </ng-container>

              <!-- Precio Individual -->
              <ng-container matColumnDef="price">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Precio Individual</th>
                <td mat-cell *matCellDef="let s">
                  <span class="price-tag">Q{{ s.individual_price | number:'1.2-2' }}</span>
                </td>
              </ng-container>

              <!-- Muestra y Tiempo -->
              <ng-container matColumnDef="sample_type">
                <th mat-header-cell *matHeaderCellDef>Muestra / Tiempo</th>
                <td mat-cell *matCellDef="let s">
                  <div class="sample-cell">
                    <span><mat-icon>colorize</mat-icon> {{ s.sample_type }}</span>
                    <span class="time-text"><mat-icon>schedule</mat-icon> {{ s.estimated_time_hours }}h</span>
                  </div>
                </td>
              </ng-container>

              <!-- Sexo Permitido -->
              <ng-container matColumnDef="allowed_gender">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Sexo</th>
                <td mat-cell *matCellDef="let s">
                  <span class="gender-tag" [ngClass]="s.allowed_gender.toLowerCase()">
                    {{ s.allowed_gender === 'AMBOS' ? 'Ambos' : (s.allowed_gender === 'M' ? 'Masc' : 'Fem') }}
                  </span>
                </td>
              </ng-container>

              <!-- Estado -->
              <ng-container matColumnDef="is_active">
                <th mat-header-cell *matHeaderCellDef mat-sort-header>Estado</th>
                <td mat-cell *matCellDef="let s">
                  <span class="status-badge" [ngClass]="s.is_active ? 'status-validado' : 'status-borrador'">
                    {{ s.is_active ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
              </ng-container>

              <!-- Acciones -->
              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef class="actions-header">Acciones</th>
                <td mat-cell *matCellDef="let s" class="actions-cell">
                  <button mat-icon-button (click)="openEditDialog(s)" matTooltip="Editar estudio y precio" color="primary">
                    <mat-icon>edit</mat-icon>
                  </button>

                  <button mat-icon-button (click)="openParametersDialog(s)" matTooltip="Configurar Parámetros y Valores de Referencia" color="accent">
                    <mat-icon>tune</mat-icon>
                  </button>

                  <button mat-icon-button (click)="viewProfilesWithStudy(s)" matTooltip="Ver perfiles donde está incluido">
                    <mat-icon>view_list</mat-icon>
                  </button>

                  <button 
                    mat-icon-button 
                    (click)="confirmToggleStatus(s)" 
                    [matTooltip]="s.is_active ? 'Desactivar estudio' : 'Activar estudio'"
                    [color]="s.is_active ? 'warn' : 'accent'">
                    <mat-icon>{{ s.is_active ? 'block' : 'check_circle' }}</mat-icon>
                  </button>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="columns"></tr>
              <tr mat-row *matRowDef="let row; columns: columns;"></tr>
            </table>
          </div>

          <!-- Vista de Tarjetas Operativas para Móviles -->
          <div class="mobile-cards-list">
            @for (s of studies(); track s.id) {
              <div class="mobile-data-card">
                <div class="m-card-header">
                  <span class="study-code">{{ s.code }}</span>
                  <div class="m-card-badges">
                    <span class="category-chip">{{ s.category?.name || 'General' }}</span>
                    <span class="status-badge" [ngClass]="s.is_active ? 'status-validado' : 'status-borrador'">
                      {{ s.is_active ? 'Activo' : 'Inactivo' }}
                    </span>
                  </div>
                </div>

                <div class="m-card-body">
                  <span class="m-card-title">{{ s.name }}</span>
                  @if (s.preparation_instructions) {
                    <span class="m-card-subtitle">
                      <mat-icon>info</mat-icon> {{ s.preparation_instructions }}
                    </span>
                  }
                </div>

                <div class="m-card-grid">
                  <div class="m-field">
                    <span class="m-label">Precio</span>
                    <span class="m-val price-tag">Q{{ s.individual_price | number:'1.2-2' }}</span>
                  </div>
                  <div class="m-field">
                    <span class="m-label">Sexo / Entrega</span>
                    <span class="m-val">
                      {{ s.allowed_gender === 'AMBOS' ? 'Ambos' : (s.allowed_gender === 'M' ? 'Masc' : 'Fem') }} • {{ s.estimated_time_hours }}h
                    </span>
                  </div>
                  <div class="m-field full-span">
                    <span class="m-label">Muestra Biológica</span>
                    <span class="m-val">{{ s.sample_type }}</span>
                  </div>
                </div>

                <div class="m-card-actions">
                  <button mat-stroked-button color="primary" class="btn-m-grow" (click)="openEditDialog(s)">
                    <mat-icon>edit</mat-icon> Editar
                  </button>
                  <button mat-stroked-button color="accent" class="btn-m-grow" (click)="openParametersDialog(s)">
                    <mat-icon>tune</mat-icon> Límites
                  </button>
                  <button mat-icon-button (click)="viewProfilesWithStudy(s)" aria-label="Ver perfiles">
                    <mat-icon>view_list</mat-icon>
                  </button>
                  <button mat-icon-button (click)="confirmToggleStatus(s)" [color]="s.is_active ? 'warn' : 'accent'" aria-label="Cambiar estado">
                    <mat-icon>{{ s.is_active ? 'block' : 'check_circle' }}</mat-icon>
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
    .studies-page {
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
          flex: 2 1 250px;
          min-width: 230px;
        }
        .filter-select {
          flex: 1 1 200px;
          min-width: 190px;
        }
        .filter-select-sm {
          flex: 1 1 150px;
          min-width: 145px;
        }

        @media (max-width: 640px) {
          gap: 0.75rem;
          .search-field, .filter-select, .filter-select-sm {
            flex: 1 1 100%;
            min-width: 0;
            width: 100%;
          }
        }
      }
    }

    .table-card {
      padding: 0 !important;
      overflow: hidden;
    }

    .table-loading, .empty-state {
      text-align: center;
      padding: 3rem;
      color: var(--biolab-text-muted);
    }

    .study-code {
      font-weight: 700;
      font-family: monospace;
      color: #0284c7;
      background-color: #e0f2fe;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
    }

    .study-name-cell {
      display: flex;
      flex-direction: column;
      max-width: 280px;

      .name-bold {
        font-weight: 600;
        color: var(--biolab-text-main);
      }
      .prep-text {
        font-size: 0.75rem;
        color: #d97706;
        display: flex;
        align-items: center;
        gap: 0.2rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        mat-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
        }
      }
    }

    .category-chip {
      background-color: #f1f5f9;
      color: #334155;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.2rem 0.6rem;
      border-radius: 9999px;
      border: 1px solid var(--biolab-border);
    }

    .price-tag {
      font-weight: 700;
      color: #047857;
      font-size: 0.95rem;
    }

    .sample-cell {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      font-size: 0.8rem;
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
      .time-text {
        font-size: 0.75rem;
        color: #64748b;
      }
    }

    .gender-tag {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;

      &.ambos {
        background-color: #f1f5f9;
        color: #475569;
      }
      &.m {
        background-color: #e0f2fe;
        color: #0369a1;
      }
      &.f {
        background-color: #fce7f3;
        color: #db2777;
      }
    }

    .actions-header, .actions-cell {
      text-align: right;
      white-space: nowrap;
    }
  `]
})
export class StudyListComponent implements OnInit {
  private studyService = inject(StudyService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly studies = signal<Study[]>([]);
  readonly categories = signal<StudyCategory[]>([]);
  readonly totalCount = signal<number>(0);
  readonly isLoading = signal<boolean>(true);

  readonly searchControl = new FormControl('');
  readonly categoryControl = new FormControl('');
  readonly genderControl = new FormControl<AllowedGender>('AMBOS');
  readonly activeOnlyControl = new FormControl(true);

  readonly columns: string[] = ['code', 'name', 'category', 'price', 'allowed_gender', 'is_active', 'actions'];

  pageSize = 10;
  currentPage = 0;

  async ngOnInit(): Promise<void> {
    const cats = await this.studyService.getCategories(true);
    this.categories.set(cats);
    this.loadStudies();

    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage = 0;
        this.loadStudies();
      });

    this.categoryControl.valueChanges.subscribe(() => {
      this.currentPage = 0;
      this.loadStudies();
    });

    this.genderControl.valueChanges.subscribe(() => {
      this.currentPage = 0;
      this.loadStudies();
    });

    this.activeOnlyControl.valueChanges.subscribe(() => {
      this.currentPage = 0;
      this.loadStudies();
    });
  }

  async loadStudies(): Promise<void> {
    this.isLoading.set(true);
    const res = await this.studyService.getStudies({
      search: this.searchControl.value || '',
      categoryId: this.categoryControl.value || undefined,
      gender: this.genderControl.value || undefined,
      activeOnly: this.activeOnlyControl.value ?? true,
      limit: this.pageSize,
      offset: this.currentPage * this.pageSize
    });

    this.isLoading.set(false);
    this.studies.set(res.data);
    this.totalCount.set(res.count);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex;
    this.loadStudies();
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(StudyFormDialogComponent, {
      width: '1060px',
      maxWidth: '96vw',
      data: {}
    });

    dialogRef.afterClosed().subscribe((newStudy: Study | null) => {
      if (newStudy) {
        this.snackBar.open(`Estudio "${newStudy.name}" agregado al catálogo con sus límites.`, 'Cerrar', { duration: 3500 });
        this.loadStudies();
      }
    });
  }

  openEditDialog(study: Study): void {
    const dialogRef = this.dialog.open(StudyFormDialogComponent, {
      width: '1060px',
      maxWidth: '96vw',
      data: { study }
    });

    dialogRef.afterClosed().subscribe((updated: Study | null) => {
      if (updated) {
        this.snackBar.open(`Estudio "${updated.name}" actualizado con sus límites.`, 'Cerrar', { duration: 3500 });
        this.loadStudies();
      }
    });
  }

  onSortChange(sort: Sort): void {
    const data = [...this.studies()];
    if (!sort.active || sort.direction === '') {
      this.loadStudies();
      return;
    }

    const isAsc = sort.direction === 'asc';
    data.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sort.active) {
        case 'code':
          valA = a.code || '';
          valB = b.code || '';
          break;
        case 'name':
          valA = a.name || '';
          valB = b.name || '';
          break;
        case 'category':
          valA = a.category?.name || '';
          valB = b.category?.name || '';
          break;
        case 'price':
          valA = Number(a.individual_price || 0);
          valB = Number(b.individual_price || 0);
          break;
        case 'allowed_gender':
          valA = a.allowed_gender || '';
          valB = b.allowed_gender || '';
          break;
        case 'is_active':
          valA = a.is_active ? 1 : 0;
          valB = b.is_active ? 1 : 0;
          break;
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * (isAsc ? 1 : -1);
      }
      return String(valA).localeCompare(String(valB), 'es', { sensitivity: 'base' }) * (isAsc ? 1 : -1);
    });

    this.studies.set(data);
  }

  openParametersDialog(study: Study): void {
    this.dialog.open(ParameterDialogComponent, {
      width: '840px',
      data: { study }
    });
  }

  async viewProfilesWithStudy(study: Study): Promise<void> {
    const profiles = await this.studyService.getProfilesContainingStudy(study.id);
    const profileNames = profiles.map(p => `• ${p.name} (${p.code})`).join('\n');

    this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: `Perfiles que incluyen "${study.name}"`,
        message: profiles.length > 0
          ? `Este estudio está contenido en los siguientes perfiles clínicos:\n\n${profileNames}`
          : 'Este estudio se ofrece únicamente de manera individual y no forma parte de ningún perfil clínico actualmente.',
        confirmText: 'Entendido',
        cancelText: '',
        color: 'primary',
        icon: 'view_list'
      }
    });
  }

  confirmToggleStatus(study: Study): void {
    const targetState = !study.is_active;
    const action = targetState ? 'activar' : 'desactivar';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        title: `¿Desea ${action} el estudio?`,
        message: targetState
          ? `El estudio "${study.name}" volverá a estar disponible para cotización y órdenes.`
          : `Al desactivar "${study.name}", no podrá seleccionarse en nuevas órdenes. Las órdenes históricas que incluyan este estudio se preservarán sin alteración.`,
        confirmText: targetState ? 'Activar' : 'Desactivar',
        color: targetState ? 'primary' : 'warn',
        icon: targetState ? 'check_circle' : 'block'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.studyService.toggleStudyStatus(study.id, targetState);
        if (res.success) {
          this.snackBar.open(`Estudio ${action}do correctamente.`, 'Cerrar', { duration: 3000 });
          this.loadStudies();
        } else {
          this.snackBar.open(`Error: ${res.error}`, 'Cerrar', { duration: 4000 });
        }
      }
    });
  }
}
