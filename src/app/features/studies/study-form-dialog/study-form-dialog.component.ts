import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyCategory, AllowedGender } from '../../../core/models';

export interface StudyDialogData {
  study?: Study;
}

@Component({
  selector: 'app-study-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <div class="header-icon">
          <mat-icon>{{ isEditMode ? 'edit_note' : 'biotech' }}</mat-icon>
        </div>
        <div>
          <h2 mat-dialog-title class="dialog-title">
            {{ isEditMode ? 'Editar Estudio Clínico' : 'Nuevo Estudio Clínico' }}
          </h2>
          <p class="dialog-subtitle">
            {{ isEditMode ? 'Actualice el precio, preparación o condiciones analíticas' : 'Defina el estudio individual en el catálogo' }}
          </p>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="error-banner">
          <mat-icon>error</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="studyForm" (ngSubmit)="onSubmit()">
        <mat-dialog-content class="form-content">
          <!-- Categoría y Código -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Categoría / Área *</mat-label>
              <mat-select formControlName="category_id">
                @for (cat of categories(); track cat.id) {
                  <mat-option [value]="cat.id">{{ cat.name }}</mat-option>
                }
              </mat-select>
              <mat-icon matPrefix>category</mat-icon>
              @if (studyForm.get('category_id')?.hasError('required') && studyForm.get('category_id')?.touched) {
                <mat-error>Seleccione la categoría.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Código</mat-label>
              <input matInput formControlName="code" placeholder="EST-0001" readonly />
              <mat-icon matPrefix>tag</mat-icon>
            </mat-form-field>
          </div>

          <!-- Nombre del Estudio -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Nombre del Estudio Clínico *</mat-label>
            <input matInput formControlName="name" placeholder="Ej: Hemograma Completo, Glucosa en Ayunas" />
            <mat-icon matPrefix>science</mat-icon>
            @if (studyForm.get('name')?.hasError('required') && studyForm.get('name')?.touched) {
              <mat-error>El nombre del estudio es obligatorio.</mat-error>
            }
          </mat-form-field>

          <!-- Precio Individual y Sexo Permitido -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Precio Individual (Q) *</mat-label>
              <input matInput type="number" step="0.01" min="0" formControlName="individual_price" placeholder="0.00" />
              <span matPrefix class="prefix-q">Q&nbsp;</span>
              @if (studyForm.get('individual_price')?.hasError('required') && studyForm.get('individual_price')?.touched) {
                <mat-error>El precio es obligatorio.</mat-error>
              }
              @if (studyForm.get('individual_price')?.hasError('min')) {
                <mat-error>El precio no puede ser negativo.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Sexo Permitido *</mat-label>
              <mat-select formControlName="allowed_gender">
                <mat-option value="AMBOS">Ambos Sexos</mat-option>
                <mat-option value="M">Solo Masculino</mat-option>
                <mat-option value="F">Solo Femenino</mat-option>
              </mat-select>
              <mat-icon matPrefix>wc</mat-icon>
            </mat-form-field>
          </div>

          <!-- Tipo de Muestra y Tiempo Estimado -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Tipo de Muestra Biológica *</mat-label>
              <input matInput formControlName="sample_type" placeholder="Ej: Suero, Sangre con EDTA, Orina" />
              <mat-icon matPrefix>colorize</mat-icon>
              @if (studyForm.get('sample_type')?.hasError('required') && studyForm.get('sample_type')?.touched) {
                <mat-error>El tipo de muestra es obligatorio.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Tiempo Estimado de Entrega (Horas)</mat-label>
              <input matInput type="number" min="0" step="0.5" formControlName="estimated_time_hours" placeholder="2.0" />
              <mat-icon matPrefix>schedule</mat-icon>
            </mat-form-field>
          </div>

          <!-- Instrucciones de Preparación -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Instrucciones de Preparación del Paciente</mat-label>
            <textarea matInput formControlName="preparation_instructions" rows="2" placeholder="Ej: Ayuno estricto de 8 a 10 horas, primera micción matutina"></textarea>
            <mat-icon matPrefix>info</mat-icon>
          </mat-form-field>

          <!-- Descripción / Metodología -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Descripción Clínica o Técnica</mat-label>
            <textarea matInput formControlName="description" rows="2" placeholder="Notas sobre el principio del método analítico o utilidad diagnóstica"></textarea>
            <mat-icon matPrefix>description</mat-icon>
          </mat-form-field>
        </mat-dialog-content>

        <mat-dialog-actions align="end" class="dialog-actions">
          <button type="button" mat-button (click)="dialogRef.close(null)" [disabled]="isSaving()">
            Cancelar
          </button>
          <button type="submit" mat-flat-button color="primary" [disabled]="studyForm.invalid || isSaving()">
            @if (isSaving()) {
              <mat-progress-spinner diameter="18" mode="indeterminate" class="spinner"></mat-progress-spinner>
              <span>Guardando...</span>
            } @else {
              <ng-container>
                <mat-icon>save</mat-icon>
                <span>{{ isEditMode ? 'Actualizar Estudio' : 'Crear Estudio' }}</span>
              </ng-container>
            }
          </button>
        </mat-dialog-actions>
      </form>
    </div>
  `,
  styles: [`
    .dialog-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem 1rem 0.5rem;

      .header-icon {
        width: 44px;
        height: 44px;
        background-color: #e0f2fe;
        color: #0284c7;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;

        mat-icon {
          font-size: 26px;
          width: 26px;
          height: 26px;
        }
      }

      .dialog-title {
        font-size: 1.2rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }
      .dialog-subtitle {
        font-size: 0.8rem;
        color: var(--biolab-text-muted);
        margin: 0.15rem 0 0 0;
      }
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background-color: #fee2e2;
      color: #b91c1c;
      padding: 0.5rem 1rem;
      margin: 0.5rem 1rem;
      border-radius: 6px;
      font-size: 0.85rem;
    }

    .form-content {
      padding: 1rem;
      max-height: 75vh;
    }

    .form-row {
      display: flex;
      gap: 1rem;
    }

    .col-6 { flex: 1 1 50%; }
    .full-width { width: 100%; }

    .prefix-q {
      font-weight: 700;
      color: #0284c7;
      padding-left: 0.25rem;
    }

    .dialog-actions {
      padding: 0.75rem 1rem;
      gap: 0.5rem;
      border-top: 1px solid var(--biolab-border);
    }
  `]
})
export class StudyFormDialogComponent implements OnInit {
  private fb = inject(FormBuilder);
  private studyService = inject(StudyService);
  readonly dialogRef = inject(MatDialogRef<StudyFormDialogComponent>);
  readonly data: StudyDialogData = inject(MAT_DIALOG_DATA) || {};

  readonly isEditMode = !!this.data.study;
  readonly isSaving = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly categories = signal<StudyCategory[]>([]);

  readonly studyForm: FormGroup = this.fb.group({
    category_id: ['', [Validators.required]],
    code: [''],
    name: ['', [Validators.required, Validators.minLength(3)]],
    description: [''],
    individual_price: [0, [Validators.required, Validators.min(0)]],
    allowed_gender: ['AMBOS', [Validators.required]],
    sample_type: ['Suero', [Validators.required]],
    preparation_instructions: [''],
    estimated_time_hours: [2.0, [Validators.required, Validators.min(0)]]
  });

  async ngOnInit(): Promise<void> {
    const cats = await this.studyService.getCategories(true);
    this.categories.set(cats);

    if (this.isEditMode && this.data.study) {
      this.studyForm.patchValue({
        category_id: this.data.study.category_id,
        code: this.data.study.code,
        name: this.data.study.name,
        description: this.data.study.description || '',
        individual_price: this.data.study.individual_price,
        allowed_gender: this.data.study.allowed_gender,
        sample_type: this.data.study.sample_type,
        preparation_instructions: this.data.study.preparation_instructions || '',
        estimated_time_hours: this.data.study.estimated_time_hours
      });
    } else {
      const nextCode = await this.studyService.getNextStudyCode();
      this.studyForm.patchValue({ code: nextCode });
      if (cats.length > 0) {
        this.studyForm.patchValue({ category_id: cats[0].id });
      }
    }
  }

  async onSubmit(): Promise<void> {
    if (this.studyForm.invalid) {
      this.studyForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    const formVal = this.studyForm.value;

    if (this.isEditMode && this.data.study) {
      const result = await this.studyService.updateStudy(this.data.study.id, formVal);
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(result.data);
      } else {
        this.errorMessage.set(result.error || 'Error al actualizar el estudio.');
      }
    } else {
      const result = await this.studyService.createStudy(formVal);
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(result.data);
      } else {
        this.errorMessage.set(result.error || 'Error al crear el estudio.');
      }
    }
  }
}
