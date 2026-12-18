import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyCategory, AllowedGender, ParameterDataType, StudyParameter, ReferenceRange } from '../../../core/models';

export interface StudyDialogData {
  study?: Study;
}

export interface FormReferenceRange {
  id?: string;
  gender: AllowedGender;
  age_min_years: number;
  age_max_years: number;
  min_value?: number | null;
  max_value?: number | null;
  critical_low?: number | null;
  critical_high?: number | null;
  expected_text?: string | null;
  unit?: string;
  condition_notes?: string;
}

export interface FormStudyParam {
  id?: string;
  code: string;
  name: string;
  data_type: ParameterDataType;
  unit: string;
  display_order: number;
  is_required: boolean;
  reference_ranges: FormReferenceRange[];
}

@Component({
  selector: 'app-study-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatDividerModule,
    MatTooltipModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="dialog-container">
      <!-- Encabezado con título e icono -->
      <div class="dialog-header">
        <div class="header-left">
          <div class="header-icon">
            <mat-icon>{{ isEditMode ? 'edit_note' : 'biotech' }}</mat-icon>
          </div>
          <div>
            <h2 mat-dialog-title class="dialog-title">
              {{ isEditMode ? 'Editar Estudio Clínico' : 'Nuevo Estudio Clínico' }}
            </h2>
            <p class="dialog-subtitle">
              {{ isEditMode ? 'Actualice el estudio y configure sus límites y rangos de referencia' : 'Registre el examen en el catálogo y defina sus límites biológicos' }}
            </p>
          </div>
        </div>
        <button mat-icon-button mat-dialog-close>
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-divider></mat-divider>

      @if (errorMessage()) {
        <div class="error-banner">
          <mat-icon>error</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="studyForm" (ngSubmit)="onSubmit()">
        <mat-dialog-content class="form-content">
          <mat-tab-group [selectedIndex]="activeTabIndex()" (selectedIndexChange)="activeTabIndex.set($event)" class="study-tabs">
            
            <!-- PESTAÑA 1: DATOS GENERALES -->
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="tab-icon">science</mat-icon>
                <span>1. Datos Generales del Estudio</span>
              </ng-template>

              <div class="tab-body-container">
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
                  <input matInput formControlName="name" placeholder="Ej: Ácido Úrico en Sangre, Glucosa en Ayunas..." />
                  <mat-icon matPrefix>biotech</mat-icon>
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
                    <input matInput formControlName="sample_type" placeholder="Ej: Suero (Tubo rojo o amarillo), Sangre con EDTA..." />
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
                  <textarea matInput formControlName="preparation_instructions" rows="2" placeholder="Ej: Ayuno mínimo de 6 a 8 horas, evitar alcohol 24 horas antes..."></textarea>
                  <mat-icon matPrefix>info</mat-icon>
                </mat-form-field>

                <!-- Descripción Clínica -->
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Descripción Clínica o Metodología</mat-label>
                  <textarea matInput formControlName="description" rows="2" placeholder="Utilidad clínica, método enzimático, colorimétrico o inmunológico..."></textarea>
                  <mat-icon matPrefix>description</mat-icon>
                </mat-form-field>

                <!-- Paso Siguiente -->
                <div class="step-forward-bar">
                  <span class="step-hint">Paso 1 de 2: Configuración del catálogo lista</span>
                  <button type="button" mat-flat-button color="primary" (click)="activeTabIndex.set(1)">
                    Configurar Límites del Examen →
                  </button>
                </div>
              </div>
            </mat-tab>

            <!-- PESTAÑA 2: LÍMITES Y VALORES DE REFERENCIA -->
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="tab-icon">tune</mat-icon>
                <span>2. Límites y Rangos de Referencia</span>
                <span class="tab-badge" [class.badge-active]="totalRangesCount() > 0">
                  {{ totalRangesCount() }} límites
                </span>
              </ng-template>

              <div class="tab-body-container">
                <div class="limits-intro-banner">
                  <mat-icon color="primary">lightbulb</mat-icon>
                  <div>
                    <strong>Límites y Valores de Referencia del Examen:</strong>
                    <p>Defina los límites habituales (normales), niveles altos (hiper-) y niveles bajos (hipo-) según sexo y grupos de edad. Puede cargar plantillas predefinidas o agregar filas personalizadas.</p>
                  </div>
                </div>

                <!-- Lista de Parámetros/Analitos del Estudio -->
                <div class="parameters-wrapper">
                  @for (param of formParameters(); track param.id || param.code; let pIdx = $index) {
                    <div class="param-card">
                      <!-- Encabezado del Parámetro -->
                      <div class="param-header-grid">
                        <div class="field-item grow">
                          <label class="field-label">Nombre del Analito / Parámetro *</label>
                          <input
                            type="text"
                            class="custom-input"
                            [(ngModel)]="param.name"
                            [ngModelOptions]="{standalone: true}"
                            placeholder="Ej: Ácido Úrico, Glucosa, Leucocitos..."
                          />
                        </div>

                        <div class="field-item">
                          <label class="field-label">Código</label>
                          <input
                            type="text"
                            class="custom-input code-input"
                            [(ngModel)]="param.code"
                            [ngModelOptions]="{standalone: true}"
                            placeholder="AC_URICO"
                          />
                        </div>

                        <div class="field-item">
                          <label class="field-label">Tipo de Dato</label>
                          <select
                            class="custom-select"
                            [(ngModel)]="param.data_type"
                            [ngModelOptions]="{standalone: true}"
                          >
                            <option value="NUMERIC">Numérico Cuantitativo</option>
                            <option value="TEXT">Texto Libre</option>
                            <option value="POSITIVE_NEGATIVE">Positivo / Negativo</option>
                            <option value="REACTIVE_NON_REACTIVE">Reactivo / No Reactivo</option>
                            <option value="QUALITATIVE">Cualitativo General</option>
                          </select>
                        </div>

                        <div class="field-item small">
                          <label class="field-label">Unidad</label>
                          <input
                            type="text"
                            class="custom-input unit-input"
                            [(ngModel)]="param.unit"
                            [ngModelOptions]="{standalone: true}"
                            placeholder="mg/dL"
                            (ngModelChange)="onUnitChanged(pIdx, $event)"
                          />
                        </div>

                        @if (formParameters().length > 1) {
                          <div class="field-item action-btn-item">
                            <label class="field-label">&nbsp;</label>
                            <button
                              type="button"
                              mat-icon-button
                              color="warn"
                              (click)="removeParameter(pIdx)"
                              matTooltip="Eliminar este parámetro"
                            >
                              <mat-icon>delete</mat-icon>
                            </button>
                          </div>
                        }
                      </div>

                      <!-- Barra de Plantillas Rápidas para Rangos -->
                      <div class="templates-action-bar">
                        <div class="bar-left">
                          <span class="bar-title">Límites y Rangos del Analito:</span>
                          <button
                            type="button"
                            mat-stroked-button
                            color="primary"
                            class="btn-template"
                            (click)="loadAdultsChildrenTemplate(pIdx)"
                            matTooltip="Carga automática de 3 grupos: Hombres adultos, Mujeres adultas y Niños"
                          >
                            <mat-icon>groups</mat-icon> Plantilla Adultos y Niños
                          </button>

                          <button
                            type="button"
                            mat-stroked-button
                            class="btn-template"
                            (click)="loadGeneralTemplate(pIdx)"
                            matTooltip="Carga un rango general único para ambos sexos y todas las edades"
                          >
                            <mat-icon>public</mat-icon> Población General
                          </button>
                        </div>

                        <button
                          type="button"
                          mat-flat-button
                          color="accent"
                          class="btn-add-row"
                          (click)="addCustomRangeRow(pIdx)"
                        >
                          <mat-icon>add</mat-icon> Agregar Límite
                        </button>
                      </div>

                      <!-- Tabla de Límites Biológicos -->
                      @if (param.reference_ranges.length === 0) {
                        <div class="empty-ranges-hint">
                          <mat-icon>rule</mat-icon>
                          <span>No se han definido límites para este parámetro. Haga clic en <strong>Plantilla Adultos y Niños</strong> o <strong>Agregar Límite</strong>.</span>
                        </div>
                      } @else {
                        <div class="table-responsive">
                          <table class="ranges-edit-table">
                            <thead>
                              <tr>
                                <th style="min-width: 140px; width: 16%;">Grupo / Sexo</th>
                                <th style="min-width: 105px; width: 12%; text-align: center;">Edad (Años)</th>
                                @if (param.data_type === 'NUMERIC') {
                                  <th style="min-width: 195px; width: 22%; text-align: center;">Rango Habitual (Normal)</th>
                                  <th style="min-width: 110px; width: 12%; text-align: center;">Nivel Alto (&gt; Crítico)</th>
                                  <th style="min-width: 110px; width: 12%; text-align: center;">Nivel Bajo (&le; Crítico)</th>
                                } @else {
                                  <th style="min-width: 300px; width: 46%;">Texto Esperado / Normal</th>
                                }
                                <th style="min-width: 185px; width: 22%;">Condición / Diagnóstico</th>
                                <th style="min-width: 44px; width: 4%; text-align: center;">
                                  <mat-icon class="th-delete-icon" matTooltip="Quitar límite">delete_outline</mat-icon>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              @for (range of param.reference_ranges; track range.id || $index; let rIdx = $index) {
                                <tr>
                                  <!-- Sexo -->
                                  <td>
                                    <select
                                      class="cell-select"
                                      [(ngModel)]="range.gender"
                                      [ngModelOptions]="{standalone: true}"
                                    >
                                      <option value="M">Hombres (M)</option>
                                      <option value="F">Mujeres (F)</option>
                                      <option value="AMBOS">Ambos Sexos</option>
                                    </select>
                                  </td>

                                  <!-- Edad Mín y Máx -->
                                  <td>
                                    <div class="range-inputs-pair age-pair">
                                      <input
                                        type="number"
                                        min="0"
                                        max="120"
                                        class="cell-input-num age-input"
                                        [(ngModel)]="range.age_min_years"
                                        [ngModelOptions]="{standalone: true}"
                                        placeholder="0"
                                      />
                                      <span class="sep">-</span>
                                      <input
                                        type="number"
                                        min="0"
                                        max="120"
                                        class="cell-input-num age-input"
                                        [(ngModel)]="range.age_max_years"
                                        [ngModelOptions]="{standalone: true}"
                                        placeholder="120"
                                      />
                                    </div>
                                  </td>

                                  @if (param.data_type === 'NUMERIC') {
                                    <!-- Rango Habitual (Normal) -->
                                    <td>
                                      <div class="range-inputs-pair normal-pair">
                                        <input
                                          type="number"
                                          step="0.01"
                                          class="cell-input-num normal-input"
                                          [(ngModel)]="range.min_value"
                                          [ngModelOptions]="{standalone: true}"
                                          placeholder="Mín"
                                        />
                                        <span class="sep">–</span>
                                        <input
                                          type="number"
                                          step="0.01"
                                          class="cell-input-num normal-input"
                                          [(ngModel)]="range.max_value"
                                          [ngModelOptions]="{standalone: true}"
                                          placeholder="Máx"
                                        />
                                        <span class="unit-cell-tag">{{ param.unit || 'uds' }}</span>
                                      </div>
                                    </td>

                                    <!-- Nivel Alto (Hiperuricemia / Alarma) -->
                                    <td>
                                      <div class="single-limit-input high">
                                        <span class="operator">&gt;</span>
                                        <input
                                          type="number"
                                          step="0.01"
                                          class="cell-input-num limit-input"
                                          [(ngModel)]="range.critical_high"
                                          [ngModelOptions]="{standalone: true}"
                                          placeholder="Alto"
                                        />
                                      </div>
                                    </td>

                                    <!-- Nivel Bajo (Hipouricemia / Alarma) -->
                                    <td>
                                      <div class="single-limit-input low">
                                        <span class="operator">&le;</span>
                                        <input
                                          type="number"
                                          step="0.01"
                                          class="cell-input-num limit-input"
                                          [(ngModel)]="range.critical_low"
                                          [ngModelOptions]="{standalone: true}"
                                          placeholder="Bajo"
                                        />
                                      </div>
                                    </td>
                                  } @else {
                                    <!-- Texto esperado -->
                                    <td>
                                      <input
                                        type="text"
                                        class="cell-input-text"
                                        [(ngModel)]="range.expected_text"
                                        [ngModelOptions]="{standalone: true}"
                                        placeholder="Ej. Negativo, No reactivo..."
                                      />
                                    </td>
                                  }

                                  <!-- Condición / Diagnóstico -->
                                  <td>
                                    <input
                                      type="text"
                                      class="cell-input-text"
                                      [(ngModel)]="range.condition_notes"
                                      [ngModelOptions]="{standalone: true}"
                                      placeholder="Ej. Hiperuricemia / Rango habitual"
                                    />
                                  </td>

                                  <!-- Eliminar Fila -->
                                  <td style="text-align: center;">
                                    <button
                                      type="button"
                                      mat-icon-button
                                      class="btn-row-delete"
                                      (click)="removeRangeRow(pIdx, rIdx)"
                                      matTooltip="Quitar este límite"
                                    >
                                      <mat-icon>delete_outline</mat-icon>
                                    </button>
                                  </td>
                                </tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      }
                    </div>
                  }

                  <!-- Botón para agregar más parámetros si el estudio tiene múltiples pruebas -->
                  <div class="add-parameter-footer">
                    <button
                      type="button"
                      mat-stroked-button
                      color="primary"
                      (click)="addNewParameter()"
                    >
                      <mat-icon>add_circle_outline</mat-icon> Agregar Otro Parámetro / Analito
                    </button>
                  </div>
                </div>
              </div>
            </mat-tab>
          </mat-tab-group>
        </mat-dialog-content>

        <mat-dialog-actions align="end" class="dialog-actions">
          <button type="button" mat-button (click)="dialogRef.close(null)" [disabled]="isSaving()">
            Cancelar
          </button>
          <button type="submit" mat-flat-button color="primary" [disabled]="studyForm.invalid || isSaving()">
            @if (isSaving()) {
              <mat-progress-spinner diameter="18" mode="indeterminate" class="spinner"></mat-progress-spinner>
              <span>Guardando Estudio y Límites...</span>
            } @else {
              <ng-container>
                <mat-icon>save</mat-icon>
                <span>{{ isEditMode ? 'Actualizar Estudio y Límites' : 'Guardar Estudio con Límites' }}</span>
              </ng-container>
            }
          </button>
        </mat-dialog-actions>
      </form>
    </div>
  `,
  styles: [`
    .dialog-container {
      display: flex;
      flex-direction: column;
      max-height: 90vh;
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.85rem 1.25rem;

      .header-left {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }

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
        font-size: 1.25rem;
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

    .form-content {
      padding: 0 !important;
      max-height: calc(85vh - 140px);
      overflow-y: auto;
    }

    .tab-body-container {
      padding: 1.25rem 1.5rem;

      @media (max-width: 640px) {
        padding: 0.85rem;
      }
    }

    .tab-icon {
      margin-right: 0.4rem;
      font-size: 18px;
      width: 18px;
      height: 18px;
      vertical-align: middle;
    }

    .tab-badge {
      margin-left: 0.5rem;
      font-size: 0.7rem;
      font-weight: 700;
      background: #e2e8f0;
      color: #475569;
      padding: 0.1rem 0.45rem;
      border-radius: 9999px;

      &.badge-active {
        background: #dcfce7;
        color: #15803d;
      }
    }

    .form-row {
      display: flex;
      gap: 1rem;
      .col-6 { flex: 1; }

      @media (max-width: 640px) {
        flex-direction: column;
        gap: 0.25rem;
      }
    }

    .full-width { width: 100%; }
    .prefix-q { font-weight: 700; color: #0284c7; }

    .step-forward-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.65rem;
      padding-top: 1rem;
      margin-top: 1rem;
      border-top: 1px dashed #cbd5e1;

      @media (max-width: 540px) {
        button {
          width: 100%;
        }
      }

      .step-hint {
        font-size: 0.8rem;
        color: var(--biolab-text-muted);
      }
    }

    .limits-intro-banner {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 8px;
      padding: 0.75rem 1rem;
      margin-bottom: 1.25rem;

      strong {
        font-size: 0.85rem;
        color: #166534;
      }

      p {
        margin: 0.2rem 0 0 0;
        font-size: 0.775rem;
        color: #15803d;
        line-height: 1.4;
      }
    }

    .parameters-wrapper {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .param-card {
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 1rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);

      .param-header-grid {
        display: flex;
        gap: 0.75rem;
        align-items: flex-start;
        flex-wrap: wrap;
        margin-bottom: 0.85rem;

        .field-item {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;

          &.grow { flex: 2 1 200px; }
          &.small { width: 90px; }
          &.action-btn-item { width: 40px; }

          @media (max-width: 640px) {
            flex: 1 1 100%;
            width: 100%;
            &.small { flex: 1 1 100px; width: auto; }
            &.action-btn-item { flex: 0 0 40px; width: 40px; }
          }

          .field-label {
            font-size: 0.75rem;
            font-weight: 700;
            color: #334155;
          }
        }
      }
    }

    .custom-input, .custom-select {
      height: 38px;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      padding: 0 0.65rem;
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--biolab-text-main);
      background: #ffffff;
      outline: none;
      transition: border-color 0.2s;

      &:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }
    }

    .code-input {
      font-family: monospace;
      text-transform: uppercase;
      color: #0284c7;
    }

    .unit-input {
      font-weight: 700;
      color: #047857;
      text-align: center;
    }

    .templates-action-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      background: #f8fafc;
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
      margin-bottom: 0.85rem;

      .bar-left {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;

        .bar-title {
          font-size: 0.75rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
        }

        .btn-template {
          height: 32px;
          font-size: 0.75rem;
          font-weight: 600;
          mat-icon { font-size: 16px; width: 16px; height: 16px; }
        }
      }

      .btn-add-row {
        height: 32px;
        font-size: 0.75rem;
        font-weight: 700;
        mat-icon { font-size: 16px; width: 16px; height: 16px; }
      }
    }

    .empty-ranges-hint {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 1.25rem;
      background: #fdfefe;
      border: 1px dashed #cbd5e1;
      border-radius: 6px;
      color: var(--biolab-text-muted);
      font-size: 0.8rem;

      mat-icon { font-size: 20px; width: 20px; height: 20px; color: #0284c7; }
    }

    .table-responsive {
      overflow-x: auto;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #ffffff;
    }

    /* Ocultar flechas nativas (spinners) en inputs de numero para evitar recortes de texto */
    input[type=number]::-webkit-inner-spin-button,
    input[type=number]::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    input[type=number] {
      -moz-appearance: textfield;
      appearance: textfield;
    }

    .ranges-edit-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 0.8rem;

      th {
        background: #f8fafc;
        color: #334155;
        font-weight: 700;
        font-size: 0.775rem;
        padding: 0.6rem 0.5rem;
        text-align: left;
        border-bottom: 1.5px solid #cbd5e1;
        white-space: nowrap;

        .th-delete-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          color: #94a3b8;
          vertical-align: middle;
        }
      }

      tbody tr {
        transition: background-color 0.15s;

        &:hover {
          background-color: #f8fafc;
        }

        &:not(:last-child) td {
          border-bottom: 1px solid #f1f5f9;
        }
      }

      td {
        padding: 0.45rem 0.4rem;
        vertical-align: middle;
      }
    }

    .cell-select {
      height: 34px;
      width: 100%;
      min-width: 125px;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.775rem;
      font-weight: 600;
      color: #334155;
      background: #ffffff;
      padding: 0 0.45rem;
      outline: none;
      box-sizing: border-box;
      cursor: pointer;
      transition: border-color 0.2s;

      &:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }
    }

    .range-inputs-pair {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;

      .sep {
        font-weight: 700;
        color: #94a3b8;
        user-select: none;
      }

      .unit-cell-tag {
        font-size: 0.7rem;
        font-weight: 700;
        color: #047857;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        padding: 0.15rem 0.35rem;
        border-radius: 4px;
        white-space: nowrap;
      }
    }

    .cell-input-num {
      height: 34px;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      padding: 0 0.35rem;
      font-size: 0.825rem;
      font-weight: 600;
      text-align: center;
      color: #1e293b;
      background: #ffffff;
      outline: none;
      box-sizing: border-box;
      transition: border-color 0.2s, box-shadow 0.2s;

      &:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }

      &::placeholder {
        color: #94a3b8;
        font-weight: 500;
        font-size: 0.75rem;
      }
    }

    .age-input {
      width: 44px;
    }

    .normal-input {
      width: 60px;
    }

    .limit-input {
      width: 64px;
    }

    .cell-input-text {
      height: 34px;
      width: 100%;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      padding: 0 0.55rem;
      font-size: 0.8rem;
      font-weight: 500;
      color: #1e293b;
      background: #ffffff;
      outline: none;
      box-sizing: border-box;
      transition: border-color 0.2s, box-shadow 0.2s;

      &:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }

      &::placeholder {
        color: #94a3b8;
        font-size: 0.75rem;
      }
    }

    .single-limit-input {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;

      .operator {
        font-weight: 800;
        font-size: 0.95rem;
        line-height: 1;
        user-select: none;
      }

      &.high {
        .operator { color: #d97706; }
        .cell-input-num {
          border-color: #fde68a;
          background: #fffbeb;
          color: #92400e;
          &:focus {
            border-color: #d97706;
            box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.18);
          }
        }
      }

      &.low {
        .operator { color: #0284c7; }
        .cell-input-num {
          border-color: #bae6fd;
          background: #f0f9ff;
          color: #0369a1;
          &:focus {
            border-color: #0284c7;
            box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.18);
          }
        }
      }
    }

    .btn-row-delete {
      width: 32px !important;
      height: 32px !important;
      line-height: 32px !important;
      padding: 0 !important;
      color: #ef4444 !important;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      &:hover {
        background-color: #fef2f2 !important;
      }
    }

    .add-parameter-footer {
      display: flex;
      justify-content: center;
      padding-top: 0.5rem;
    }

    .dialog-actions {
      padding: 0.75rem 1.25rem;
      border-top: 1px solid #e2e8f0;
      gap: 0.5rem;
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #fef2f2;
      color: #991b1b;
      padding: 0.65rem 1rem;
      font-size: 0.85rem;
      font-weight: 600;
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
  readonly activeTabIndex = signal<number>(0);

  // Lista de parámetros analíticos y sus rangos configurados
  readonly formParameters = signal<FormStudyParam[]>([]);

  readonly totalRangesCount = computed(() => {
    return this.formParameters().reduce((acc, p) => acc + (p.reference_ranges?.length || 0), 0);
  });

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
      const s = this.data.study;
      this.studyForm.patchValue({
        category_id: s.category_id,
        code: s.code,
        name: s.name,
        description: s.description || '',
        individual_price: s.individual_price,
        allowed_gender: s.allowed_gender,
        sample_type: s.sample_type,
        preparation_instructions: s.preparation_instructions || '',
        estimated_time_hours: s.estimated_time_hours
      });

      // Cargar parámetros y rangos existentes
      const existingParams = await this.studyService.getStudyParameters(s.id);
      if (existingParams && existingParams.length > 0) {
        const mapped: FormStudyParam[] = existingParams.map(p => ({
          id: p.id,
          code: p.code,
          name: p.name,
          data_type: p.data_type,
          unit: p.unit || 'mg/dL',
          display_order: p.display_order,
          is_required: p.is_required,
          reference_ranges: (p.reference_ranges || []).map(r => ({
            id: r.id,
            gender: r.gender,
            age_min_years: r.age_min_years,
            age_max_years: r.age_max_years,
            min_value: r.min_value,
            max_value: r.max_value,
            critical_low: r.critical_low,
            critical_high: r.critical_high,
            expected_text: r.expected_text,
            unit: r.unit || p.unit,
            condition_notes: r.condition_notes
          }))
        }));
        this.formParameters.set(mapped);
      } else {
        // Inicializar con 1 parámetro si no tenía
        this.initializeDefaultParameter(s.name);
      }

    } else {
      const nextCode = await this.studyService.getNextStudyCode();
      this.studyForm.patchValue({ code: nextCode });
      if (cats.length > 0) {
        this.studyForm.patchValue({ category_id: cats[0].id });
      }

      // Inicializar con 1 parámetro analítico por defecto
      this.initializeDefaultParameter('');

      // Auto-completar nombre de parámetro y plantilla según lo que se escriba en el nombre del estudio
      this.studyForm.get('name')?.valueChanges.subscribe(nameVal => {
        if (!this.isEditMode && nameVal && this.formParameters().length === 1) {
          const params = [...this.formParameters()];
          const currentParam = params[0];

          // Si el nombre del parámetro aún no se ha modificado manualmente
          if (!currentParam.name || currentParam.name === '' || currentParam.name.startsWith('Parámetro')) {
            currentParam.name = nameVal.trim();
            currentParam.code = nameVal
              .trim()
              .toUpperCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^A-Z0-9]/g, '_')
              .substring(0, 15);

            // Si es ácido úrico, auto-cargar la plantilla
            if (nameVal.toLowerCase().includes('urico') || nameVal.toLowerCase().includes('úrico')) {
              this.loadAdultsChildrenTemplate(0);
            }
          }
        }
      });
    }
  }

  private initializeDefaultParameter(studyName: string): void {
    const isUrico = studyName.toLowerCase().includes('urico') || studyName.toLowerCase().includes('úrico');
    const paramName = studyName ? studyName : 'Parámetro Principal';
    const paramCode = studyName
      ? studyName.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '_').substring(0, 15)
      : 'PARAM_1';

    const defaultParam: FormStudyParam = {
      id: `temp_${Date.now()}`,
      code: isUrico ? 'AC_URICO' : paramCode,
      name: isUrico ? 'Ácido Úrico' : paramName,
      data_type: 'NUMERIC',
      unit: 'mg/dL',
      display_order: 1,
      is_required: true,
      reference_ranges: []
    };

    this.formParameters.set([defaultParam]);

    if (isUrico) {
      this.loadAdultsChildrenTemplate(0);
    }
  }

  loadAdultsChildrenTemplate(paramIndex: number): void {
    const params = [...this.formParameters()];
    const param = params[paramIndex];
    if (!param) return;

    const studyName = (this.studyForm.get('name')?.value || param.name || '').toLowerCase();
    const isUrico = studyName.includes('urico') || studyName.includes('úrico') || param.code === 'AC_URICO';

    if (isUrico) {
      // Valores exactos solicitados para Ácido Úrico
      param.unit = 'mg/dL';
      param.reference_ranges = [
        {
          gender: 'M',
          age_min_years: 18,
          age_max_years: 120,
          min_value: 3.4,
          max_value: 7.0,
          critical_high: 7.01,
          critical_low: 2.0,
          unit: 'mg/dL',
          condition_notes: 'Hombres adultos (sangre) - Hiperuricemia > 7.0 | Hipouricemia ≤ 2.0'
        },
        {
          gender: 'F',
          age_min_years: 18,
          age_max_years: 120,
          min_value: 2.4,
          max_value: 6.0,
          critical_high: 6.01,
          critical_low: 2.0,
          unit: 'mg/dL',
          condition_notes: 'Mujeres adultas (sangre) - Hiperuricemia > 6.0 | Hipouricemia ≤ 2.0'
        },
        {
          gender: 'AMBOS',
          age_min_years: 0,
          age_max_years: 17,
          min_value: 2.0,
          max_value: 5.5,
          critical_high: 5.51,
          critical_low: 1.99,
          unit: 'mg/dL',
          condition_notes: 'Niños (sangre) - Hiperuricemia > 5.5 | Hipouricemia < 2.0'
        }
      ];
    } else {
      // Plantilla general para cualquier otro estudio analítico
      param.reference_ranges = [
        {
          gender: 'M',
          age_min_years: 18,
          age_max_years: 120,
          min_value: null,
          max_value: null,
          critical_high: null,
          critical_low: null,
          unit: param.unit,
          condition_notes: 'Hombres adultos'
        },
        {
          gender: 'F',
          age_min_years: 18,
          age_max_years: 120,
          min_value: null,
          max_value: null,
          critical_high: null,
          critical_low: null,
          unit: param.unit,
          condition_notes: 'Mujeres adultas'
        },
        {
          gender: 'AMBOS',
          age_min_years: 0,
          age_max_years: 17,
          min_value: null,
          max_value: null,
          critical_high: null,
          critical_low: null,
          unit: param.unit,
          condition_notes: 'Niños (sangre)'
        }
      ];
    }

    this.formParameters.set(params);
  }

  loadGeneralTemplate(paramIndex: number): void {
    const params = [...this.formParameters()];
    const param = params[paramIndex];
    if (!param) return;

    param.reference_ranges = [
      {
        gender: 'AMBOS',
        age_min_years: 0,
        age_max_years: 120,
        min_value: null,
        max_value: null,
        critical_high: null,
        critical_low: null,
        unit: param.unit,
        condition_notes: 'Población General'
      }
    ];

    this.formParameters.set(params);
  }

  addCustomRangeRow(paramIndex: number): void {
    const params = [...this.formParameters()];
    const param = params[paramIndex];
    if (!param) return;

    param.reference_ranges.push({
      gender: 'AMBOS',
      age_min_years: 18,
      age_max_years: 65,
      min_value: null,
      max_value: null,
      critical_high: null,
      critical_low: null,
      unit: param.unit,
      condition_notes: ''
    });

    this.formParameters.set(params);
  }

  removeRangeRow(paramIndex: number, rangeIndex: number): void {
    const params = [...this.formParameters()];
    const param = params[paramIndex];
    if (!param) return;

    param.reference_ranges.splice(rangeIndex, 1);
    this.formParameters.set(params);
  }

  addNewParameter(): void {
    const params = [...this.formParameters()];
    const nextNum = params.length + 1;

    params.push({
      id: `temp_${Date.now()}`,
      code: `PARAM_${nextNum}`,
      name: '',
      data_type: 'NUMERIC',
      unit: 'mg/dL',
      display_order: nextNum,
      is_required: true,
      reference_ranges: []
    });

    this.formParameters.set(params);
  }

  removeParameter(paramIndex: number): void {
    if (this.formParameters().length <= 1) return;
    const params = [...this.formParameters()];
    params.splice(paramIndex, 1);
    this.formParameters.set(params);
  }

  onUnitChanged(paramIndex: number, newUnit: string): void {
    const params = [...this.formParameters()];
    const param = params[paramIndex];
    if (param && param.reference_ranges) {
      param.reference_ranges.forEach(r => r.unit = newUnit);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.studyForm.invalid) {
      this.studyForm.markAllAsTouched();
      this.activeTabIndex.set(0);
      this.errorMessage.set('Por favor complete los campos obligatorios del estudio.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    const formVal = this.studyForm.value;

    const parseNum = (v: any): number | null => (v !== null && v !== undefined && v !== '' && !isNaN(Number(v))) ? Number(v) : null;

    try {
      if (this.isEditMode && this.data.study) {
        const studyId = this.data.study.id;
        const result = await this.studyService.updateStudy(studyId, formVal);
        if (!result.success) {
          this.errorMessage.set(result.error || 'Error al actualizar el estudio.');
          this.isSaving.set(false);
          return;
        }

        // Sincronizar parámetros y rangos
        for (let i = 0; i < this.formParameters().length; i++) {
          const param = this.formParameters()[i];
          const paramName = param.name.trim() || formVal.name;
          const paramCode = param.code?.trim().toUpperCase() ||
            paramName.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '_').substring(0, 15);

          let paramId = param.id;
          if (!paramId || paramId.startsWith('temp_')) {
            const pRes = await this.studyService.createStudyParameter({
              study_id: studyId,
              code: paramCode,
              name: paramName,
              data_type: param.data_type,
              unit: param.unit,
              display_order: i + 1,
              is_required: param.is_required
            });
            if (pRes.success && pRes.data) {
              paramId = pRes.data.id;
            }
          } else {
            await this.studyService.updateStudyParameter(paramId, {
              code: paramCode,
              name: paramName,
              data_type: param.data_type,
              unit: param.unit,
              display_order: i + 1
            });

            // Limpiar rangos anteriores para guardar la lista actualizada
            await this.studyService['supabase'].client
              .from('reference_ranges')
              .delete()
              .eq('parameter_id', paramId);
          }

          if (paramId && !paramId.startsWith('temp_')) {
            for (const r of param.reference_ranges) {
              await this.studyService.createReferenceRange({
                parameter_id: paramId,
                gender: r.gender,
                age_min_years: Number(r.age_min_years || 0),
                age_max_years: Number(r.age_max_years || 120),
                min_value: parseNum(r.min_value),
                max_value: parseNum(r.max_value),
                critical_low: parseNum(r.critical_low),
                critical_high: parseNum(r.critical_high),
                expected_text: r.expected_text?.trim() || undefined,
                unit: r.unit || param.unit,
                condition_notes: r.condition_notes?.trim() || undefined
              });
            }
          }
        }

        this.isSaving.set(false);
        this.dialogRef.close(result.data);

      } else {
        // Crear nuevo estudio
        const result = await this.studyService.createStudy(formVal);
        if (!result.success || !result.data) {
          this.errorMessage.set(result.error || 'Error al crear el estudio.');
          this.isSaving.set(false);
          return;
        }

        const studyId = result.data.id;

        // Guardar parámetros y rangos configurados
        for (let i = 0; i < this.formParameters().length; i++) {
          const param = this.formParameters()[i];
          const paramName = param.name.trim() || formVal.name;
          const paramCode = param.code?.trim().toUpperCase() ||
            paramName.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '_').substring(0, 15);

          const pRes = await this.studyService.createStudyParameter({
            study_id: studyId,
            code: paramCode,
            name: paramName,
            data_type: param.data_type,
            unit: param.unit,
            display_order: i + 1,
            is_required: param.is_required
          });

          if (pRes.success && pRes.data) {
            const paramId = pRes.data.id;
            for (const r of param.reference_ranges) {
              await this.studyService.createReferenceRange({
                parameter_id: paramId,
                gender: r.gender,
                age_min_years: Number(r.age_min_years || 0),
                age_max_years: Number(r.age_max_years || 120),
                min_value: parseNum(r.min_value),
                max_value: parseNum(r.max_value),
                critical_low: parseNum(r.critical_low),
                critical_high: parseNum(r.critical_high),
                expected_text: r.expected_text?.trim() || undefined,
                unit: r.unit || param.unit,
                condition_notes: r.condition_notes?.trim() || undefined
              });
            }
          }
        }

        this.isSaving.set(false);
        this.dialogRef.close(result.data);
      }
    } catch (err: any) {
      this.isSaving.set(false);
      this.errorMessage.set(err.message || 'Error inesperado al procesar el estudio.');
    }
  }
}
