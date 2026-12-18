import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyParameter, ReferenceRange, ParameterDataType, AllowedGender } from '../../../core/models';

export interface ParameterDialogData {
  study: Study;
}

@Component({
  selector: 'app-parameter-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule
  ],
  template: `
    <div class="param-dialog-container">
      <div class="dialog-header">
        <div>
          <span class="study-code-tag">{{ data.study.code }}</span>
          <h2 class="dialog-title">Configuración de Parámetros y Valores de Referencia</h2>
          <p class="dialog-subtitle">{{ data.study.name }} ({{ data.study.sample_type }})</p>
        </div>
        <button mat-icon-button mat-dialog-close>
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-divider></mat-divider>

      @if (isLoading()) {
        <div class="loading-state">
          <mat-progress-spinner diameter="36" mode="indeterminate"></mat-progress-spinner>
          <span>Cargando parámetros del estudio...</span>
        </div>
      } @else {
        <div class="dialog-content-scroll">
          <!-- Formulario para agregar nuevo parámetro -->
          <div class="add-param-box">
            <div class="box-title" (click)="toggleNewParamForm()">
              <div class="title-left">
                <mat-icon color="primary">{{ showNewParamForm() ? 'expand_less' : 'add_circle' }}</mat-icon>
                <strong>{{ showNewParamForm() ? 'Ocultar Formulario de Parámetro' : 'Agregar Nuevo Parámetro / Analito' }}</strong>
              </div>
              <button mat-button color="primary" type="button">
                {{ showNewParamForm() ? 'Cancelar' : '+ Nuevo Parámetro' }}
              </button>
            </div>

            @if (showNewParamForm()) {
              <form [formGroup]="paramForm" (ngSubmit)="submitNewParam()" class="param-form-fields">
                <div class="form-row">
                  <mat-form-field appearance="outline" class="col-grow">
                    <mat-label>Nombre del Parámetro</mat-label>
                    <input matInput formControlName="name" placeholder="Ej. Hemoglobina, Glucosa..." />
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="col-code">
                    <mat-label>Código</mat-label>
                    <input matInput formControlName="code" placeholder="Ej. HB, GLU..." />
                  </mat-form-field>
                </div>

                <div class="form-row">
                  <mat-form-field appearance="outline" class="col-half">
                    <mat-label>Tipo de Dato</mat-label>
                    <mat-select formControlName="data_type">
                      <mat-option value="NUMERIC">Numérico Cuantitativo</mat-option>
                      <mat-option value="TEXT">Texto Libre</mat-option>
                      <mat-option value="POSITIVE_NEGATIVE">Positivo / Negativo</mat-option>
                      <mat-option value="REACTIVE_NON_REACTIVE">Reactivo / No Reactivo</mat-option>
                      <mat-option value="QUALITATIVE">Cualitativo General</mat-option>
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="col-half">
                    <mat-label>Unidad de Medida</mat-label>
                    <input matInput formControlName="unit" placeholder="Ej. mg/dL, g/dL, %..." />
                  </mat-form-field>
                </div>

                <div class="form-actions-right">
                  <button mat-flat-button color="primary" type="submit" [disabled]="paramForm.invalid || isSubmittingParam()">
                    <mat-icon>save</mat-icon> Guardar Parámetro
                  </button>
                </div>
              </form>
            }
          </div>

          <!-- Listado de Parámetros Existentes con sus Rangos -->
          <div class="params-accordion-list">
            @if (parameters().length === 0) {
              <div class="empty-params">
                <mat-icon>science</mat-icon>
                <p>Este estudio aún no tiene parámetros analíticos configurados.</p>
              </div>
            } @else {
              <mat-accordion multi>
                @for (param of parameters(); track param.id) {
                  <mat-expansion-panel class="param-panel">
                    <mat-expansion-panel-header>
                      <mat-panel-title>
                        <strong class="param-title">{{ param.name }}</strong>
                        <span class="param-code-pill">{{ param.code }}</span>
                      </mat-panel-title>
                      <mat-panel-description>
                        <span class="type-pill">{{ param.data_type }}</span>
                        @if (param.unit) {
                          <span class="unit-pill">{{ param.unit }}</span>
                        }
                        <span class="ranges-count">{{ param.reference_ranges?.length || 0 }} rangos</span>
                      </mat-panel-description>
                    </mat-expansion-panel-header>

                    <!-- Contenido del Parámetro: Rangos de Referencia -->
                    <div class="ranges-management-area">
                      <div class="ranges-header">
                        <h4>Valores de Referencia para {{ param.name }}</h4>
                        <button mat-stroked-button color="primary" (click)="toggleNewRange(param.id)" class="btn-add-range">
                          <mat-icon>add</mat-icon> Agregar Rango
                        </button>
                      </div>

                      <!-- Formulario para agregar rango a este parámetro -->
                      @if (activeNewRangeParamId() === param.id) {
                        <div class="add-range-subform">
                          <h5 class="subform-title">Nuevo Rango de Referencia</h5>
                          <div class="range-inputs-grid">
                            <mat-form-field appearance="outline">
                              <mat-label>Sexo</mat-label>
                              <mat-select [formControl]="rangeGenderControl">
                                <mat-option value="AMBOS">Ambos Sexos</mat-option>
                                <mat-option value="M">Masculino</mat-option>
                                <mat-option value="F">Femenino</mat-option>
                              </mat-select>
                            </mat-form-field>

                            <mat-form-field appearance="outline">
                              <mat-label>Edad Mín (Años)</mat-label>
                              <input matInput type="number" [formControl]="rangeAgeMinControl" min="0" />
                            </mat-form-field>

                            <mat-form-field appearance="outline">
                              <mat-label>Edad Máx (Años)</mat-label>
                              <input matInput type="number" [formControl]="rangeAgeMaxControl" max="120" />
                            </mat-form-field>

                            @if (param.data_type === 'NUMERIC') {
                              <mat-form-field appearance="outline">
                                <mat-label>Mínimo Normal</mat-label>
                                <input matInput type="number" [formControl]="rangeMinControl" step="0.01" />
                              </mat-form-field>

                              <mat-form-field appearance="outline">
                                <mat-label>Máximo Normal</mat-label>
                                <input matInput type="number" [formControl]="rangeMaxControl" step="0.01" />
                              </mat-form-field>

                              <mat-form-field appearance="outline">
                                <mat-label>Crítico Bajo</mat-label>
                                <input matInput type="number" [formControl]="rangeCritLowControl" step="0.01" />
                              </mat-form-field>

                              <mat-form-field appearance="outline">
                                <mat-label>Crítico Alto</mat-label>
                                <input matInput type="number" [formControl]="rangeCritHighControl" step="0.01" />
                              </mat-form-field>
                            } @else {
                              <mat-form-field appearance="outline">
                                <mat-label>Texto Esperado</mat-label>
                                <input matInput [formControl]="rangeExpectedTextControl" placeholder="Ej. Negativo, No reactivo..." />
                              </mat-form-field>
                            }
                          </div>

                          <div class="subform-actions">
                            <button mat-button (click)="activeNewRangeParamId.set(null)">Cancelar</button>
                            <button mat-flat-button color="primary" (click)="saveRange(param.id)">Guardar Rango</button>
                          </div>
                        </div>
                      }

                      <!-- Tabla de rangos configurados -->
                      @if (param.reference_ranges && param.reference_ranges.length > 0) {
                        <table class="ranges-table">
                          <thead>
                            <tr>
                              <th>Sexo</th>
                              <th>Rango Edades</th>
                              <th>Rango Normal</th>
                              <th>Límites Críticos</th>
                              <th class="text-right">Eliminar</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (range of param.reference_ranges; track range.id) {
                              <tr>
                                <td>
                                  <span class="gender-pill">{{ range.gender === 'AMBOS' ? 'Ambos' : (range.gender === 'M' ? 'Masculino' : 'Femenino') }}</span>
                                </td>
                                <td>{{ range.age_min_years }} - {{ range.age_max_years }} años</td>
                                <td>
                                  @if (range.min_value !== null && range.min_value !== undefined) {
                                    <strong>{{ range.min_value }} - {{ range.max_value }} {{ range.unit || param.unit }}</strong>
                                  } @else if (range.expected_text) {
                                    <strong>{{ range.expected_text }}</strong>
                                  } @else {
                                    --
                                  }
                                </td>
                                <td>
                                  @if (range.critical_low || range.critical_high) {
                                    <span class="crit-text">Bajo: {{ range.critical_low ?? '--' }} | Alto: {{ range.critical_high ?? '--' }}</span>
                                  } @else {
                                    <span class="text-muted">Sin alarmas</span>
                                  }
                                </td>
                                <td class="text-right">
                                  <button mat-icon-button color="warn" (click)="deleteRange(range.id)" matTooltip="Eliminar rango">
                                    <mat-icon>delete</mat-icon>
                                  </button>
                                </td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      } @else {
                        <p class="no-ranges-hint">No hay valores de referencia configurados para este parámetro.</p>
                      }

                      <!-- Botón para eliminar parámetro entero -->
                      <div class="delete-param-row">
                        <button mat-button color="warn" (click)="deleteParam(param.id)">
                          <mat-icon>delete_forever</mat-icon> Eliminar Parámetro "{{ param.name }}"
                        </button>
                      </div>
                    </div>
                  </mat-expansion-panel>
                }
              </mat-accordion>
            }
          </div>
        </div>
      }

      <div class="dialog-actions-footer">
        <button mat-flat-button color="primary" mat-dialog-close>
          Finalizar y Cerrar
        </button>
      </div>
    </div>
  `,
  styles: [`
    .param-dialog-container {
      padding: 1.25rem 1.5rem;
      min-width: 720px;
      max-width: 860px;

      @media (max-width: 768px) {
        min-width: 0;
        width: 100%;
        max-width: 100%;
        padding: 1rem;
      }
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 0.75rem;

      .study-code-tag {
        font-family: monospace;
        font-size: 0.75rem;
        background: #e0f2fe;
        color: #0284c7;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 700;
      }
      .dialog-title {
        font-size: 1.3rem;
        font-weight: 700;
        color: var(--biolab-text-main);
        margin: 0.2rem 0;
      }
      .dialog-subtitle {
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
        margin: 0;
      }
    }

    .dialog-content-scroll {
      max-height: 60vh;
      overflow-y: auto;
      padding: 1rem 0;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .add-param-box {
      border: 1px dashed var(--biolab-border);
      border-radius: 8px;
      background: #fafafa;
      padding: 0.85rem 1rem;

      .box-title {
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;

        .title-left {
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }
      }

      .param-form-fields {
        margin-top: 0.85rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;

        .form-row {
          display: flex;
          gap: 0.75rem;
          .col-grow { flex: 1; }
          .col-code { width: 140px; }
          .col-half { flex: 1; }

          @media (max-width: 600px) {
            flex-direction: column;
            gap: 0.35rem;
            .col-code { width: 100%; }
          }
        }

        .form-actions-right {
          display: flex;
          justify-content: flex-end;
        }
      }
    }

    .param-panel {
      border: 1px solid var(--biolab-border);
      margin-bottom: 0.5rem !important;

      .param-title { font-size: 0.95rem; color: var(--biolab-text-main); }
      .param-code-pill {
        font-family: monospace;
        font-size: 0.75rem;
        background: #f1f5f9;
        color: var(--biolab-text-muted);
        padding: 1px 5px;
        border-radius: 3px;
        margin-left: 0.4rem;
      }

      .type-pill, .unit-pill {
        font-size: 0.7rem;
        background: #e0f2fe;
        color: #0369a1;
        padding: 2px 6px;
        border-radius: 4px;
        margin-right: 0.35rem;
      }

      .ranges-count {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }

    .ranges-management-area {
      padding: 0.75rem 0 0.25rem;

      .ranges-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 0.75rem;

        h4 { margin: 0; font-size: 0.9rem; font-weight: 700; color: var(--biolab-text-main); }
        .btn-add-range { height: 32px; font-size: 0.75rem; }
      }

      .add-range-subform {
        background: #f8fafc;
        border: 1px solid var(--biolab-border);
        border-radius: 6px;
        padding: 0.75rem;
        margin-bottom: 0.85rem;

        .subform-title { margin: 0 0 0.5rem; font-size: 0.8rem; font-weight: 700; }
        .range-inputs-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 0.5rem;
        }
        .subform-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.5rem;
          margin-top: 0.5rem;
        }
      }

      .ranges-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.8rem;

        @media (max-width: 600px) {
          display: block;
          overflow-x: auto;
          white-space: nowrap;
        }

        th {
          background: #f8fafc;
          padding: 0.45rem 0.65rem;
          text-align: left;
          color: var(--biolab-text-muted);
          border-bottom: 1px solid var(--biolab-border);
        }
        td {
          padding: 0.55rem 0.65rem;
          border-bottom: 1px solid #f1f5f9;
        }
        .gender-pill {
          background: #f1f5f9;
          padding: 2px 6px;
          border-radius: 3px;
          font-size: 0.725rem;
        }
        .crit-text { color: #dc2626; font-size: 0.75rem; }
        .text-right { text-align: right; }
      }

      .no-ranges-hint {
        font-size: 0.8rem;
        color: var(--biolab-text-muted);
        font-style: italic;
      }

      .delete-param-row {
        margin-top: 0.85rem;
        display: flex;
        justify-content: flex-end;
      }
    }

    .dialog-actions-footer {
      display: flex;
      justify-content: flex-end;
      padding-top: 0.85rem;
    }

    .loading-state, .empty-params {
      padding: 3rem 1rem;
      text-align: center;
      color: var(--biolab-text-muted);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
    }
  `]
})
export class ParameterDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<ParameterDialogComponent>);
  readonly data: ParameterDialogData = inject(MAT_DIALOG_DATA);

  private studyService = inject(StudyService);
  private snackBar = inject(MatSnackBar);

  readonly isLoading = signal<boolean>(true);
  readonly isSubmittingParam = signal<boolean>(false);
  readonly parameters = signal<StudyParameter[]>([]);
  readonly showNewParamForm = signal<boolean>(false);
  readonly activeNewRangeParamId = signal<string | null>(null);

  // Formulario nuevo parámetro
  readonly paramForm = new FormGroup({
    name: new FormControl('', [Validators.required]),
    code: new FormControl('', [Validators.required]),
    data_type: new FormControl<ParameterDataType>('NUMERIC', [Validators.required]),
    unit: new FormControl(''),
    display_order: new FormControl(0)
  });

  // Controles nuevo rango
  readonly rangeGenderControl = new FormControl<AllowedGender>('AMBOS');
  readonly rangeAgeMinControl = new FormControl<number>(0);
  readonly rangeAgeMaxControl = new FormControl<number>(120);
  readonly rangeMinControl = new FormControl<number | null>(null);
  readonly rangeMaxControl = new FormControl<number | null>(null);
  readonly rangeCritLowControl = new FormControl<number | null>(null);
  readonly rangeCritHighControl = new FormControl<number | null>(null);
  readonly rangeExpectedTextControl = new FormControl<string>('');

  async ngOnInit(): Promise<void> {
    await this.loadParameters();
  }

  async loadParameters(): Promise<void> {
    this.isLoading.set(true);
    try {
      const data = await this.studyService.getStudyParameters(this.data.study.id);
      this.parameters.set(data);
    } finally {
      this.isLoading.set(false);
    }
  }

  toggleNewParamForm(): void {
    this.showNewParamForm.update(v => !v);
  }

  toggleNewRange(paramId: string): void {
    if (this.activeNewRangeParamId() === paramId) {
      this.activeNewRangeParamId.set(null);
    } else {
      this.activeNewRangeParamId.set(paramId);
      this.resetRangeForm();
    }
  }

  private resetRangeForm(): void {
    this.rangeGenderControl.setValue('AMBOS');
    this.rangeAgeMinControl.setValue(0);
    this.rangeAgeMaxControl.setValue(120);
    this.rangeMinControl.setValue(null);
    this.rangeMaxControl.setValue(null);
    this.rangeCritLowControl.setValue(null);
    this.rangeCritHighControl.setValue(null);
    this.rangeExpectedTextControl.setValue('');
  }

  async submitNewParam(): Promise<void> {
    if (this.paramForm.invalid) return;

    this.isSubmittingParam.set(true);
    const formVal = this.paramForm.value;

    try {
      const res = await this.studyService.createStudyParameter({
        study_id: this.data.study.id,
        name: formVal.name!,
        code: formVal.code!,
        data_type: formVal.data_type as ParameterDataType,
        unit: formVal.unit || undefined,
        display_order: Number(formVal.display_order || 0),
        is_required: true
      });

      if (!res.success) {
        this.snackBar.open('Error al crear parámetro: ' + res.error, 'Cerrar', { duration: 4000 });
        return;
      }

      this.snackBar.open('Parámetro agregado con éxito.', 'OK', { duration: 3000 });
      this.paramForm.reset({
        name: '',
        code: '',
        data_type: 'NUMERIC',
        unit: '',
        display_order: 0
      });
      this.showNewParamForm.set(false);
      await this.loadParameters();
    } finally {
      this.isSubmittingParam.set(false);
    }
  }

  async saveRange(paramId: string): Promise<void> {
    const res = await this.studyService.createReferenceRange({
      parameter_id: paramId,
      gender: this.rangeGenderControl.value as AllowedGender,
      age_min_years: Number(this.rangeAgeMinControl.value || 0),
      age_max_years: Number(this.rangeAgeMaxControl.value || 120),
      min_value: this.rangeMinControl.value !== null ? Number(this.rangeMinControl.value) : null,
      max_value: this.rangeMaxControl.value !== null ? Number(this.rangeMaxControl.value) : null,
      critical_low: this.rangeCritLowControl.value !== null ? Number(this.rangeCritLowControl.value) : null,
      critical_high: this.rangeCritHighControl.value !== null ? Number(this.rangeCritHighControl.value) : null,
      expected_text: this.rangeExpectedTextControl.value || undefined
    });

    if (!res.success) {
      this.snackBar.open('Error al agregar rango: ' + res.error, 'Cerrar', { duration: 4000 });
      return;
    }

    this.snackBar.open('Rango de referencia guardado.', 'OK', { duration: 3000 });
    this.activeNewRangeParamId.set(null);
    await this.loadParameters();
  }

  async deleteRange(rangeId: string): Promise<void> {
    const res = await this.studyService.deleteReferenceRange(rangeId);
    if (res.success) {
      this.snackBar.open('Rango eliminado.', 'OK', { duration: 2500 });
      await this.loadParameters();
    } else {
      this.snackBar.open('Error al eliminar rango: ' + res.error, 'Cerrar', { duration: 4000 });
    }
  }

  async deleteParam(paramId: string): Promise<void> {
    const res = await this.studyService.deleteStudyParameter(paramId);
    if (res.success) {
      this.snackBar.open('Parámetro eliminado.', 'OK', { duration: 2500 });
      await this.loadParameters();
    } else {
      this.snackBar.open('Error al eliminar parámetro: ' + res.error, 'Cerrar', { duration: 4000 });
    }
  }
}
