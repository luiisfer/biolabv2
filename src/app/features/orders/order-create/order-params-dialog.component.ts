import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ResultService } from '../../../core/services/result.service';
import { ResultIndicator } from '../../../core/models';
import { CartStudyParam } from './order-create.component';

export interface OrderParamsDialogStudy {
  studyId: string;
  studyName: string;
  studyCode: string;
  sampleType?: string;
  parameters: CartStudyParam[];
}

export interface OrderParamsDialogData {
  studies: OrderParamsDialogStudy[];
  enteredValues: Map<string, any>;
  notes?: string;
  patientAge: number;
  patientGender: string;
  patientName: string;
}

export interface OrderParamsDialogResult {
  action: 'save_only' | 'submit_order';
  enteredValues: Map<string, any>;
  notes: string;
}

@Component({
  selector: 'app-order-params-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule
  ],
  template: `
    <div class="params-modal-wrapper">
      <div class="modal-header">
        <div class="header-left">
          <div class="header-icon">
            <mat-icon>biotech</mat-icon>
          </div>
          <div>
            <h2 mat-dialog-title class="modal-title">Captura de Parámetros — Estudios a Trabajar</h2>
            <p class="modal-subtitle">
              Paciente: <strong>{{ data.patientName }}</strong> ({{ data.patientAge }} años • {{ data.patientGender === 'M' ? 'Masculino' : 'Femenino' }})
            </p>
          </div>
        </div>
        <button mat-icon-button (click)="closeWithoutSaving()" aria-label="Cerrar">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-divider></mat-divider>

      <mat-dialog-content class="modal-body">
        @for (study of data.studies; track study.studyId) {
          <div class="study-section-card">
            <div class="study-section-header">
              <div class="study-title-group">
                <mat-icon>science</mat-icon>
                <h3>{{ study.studyName }}</h3>
                <span class="study-code-pill">{{ study.studyCode }}</span>
              </div>
              @if (study.sampleType) {
                <span class="sample-pill">{{ study.sampleType }}</span>
              }
            </div>

            @if (study.parameters.length === 0) {
              <div class="no-params-note">
                <mat-icon>info</mat-icon>
                <span>Este estudio no tiene parámetros individuales configurados.</span>
              </div>
            } @else {
              <div class="params-grid">
                @for (param of study.parameters; track param.id) {
                  @let interp = getInterpretation(study.studyId, param);
                  <div class="param-card">
                    <div class="param-header">
                      <div class="param-title-row">
                        <strong>{{ param.name }}</strong>
                        <span class="group-pill">{{ interp.groupName }}</span>
                      </div>
                      <span class="range-info">Habitual: <strong>{{ interp.rangeText }}</strong></span>
                    </div>

                    <div class="param-input-row">
                      <div class="input-box">
                        @if (param.data_type === 'POSITIVE_NEGATIVE') {
                          <select
                            class="control-input"
                            [value]="getValue(study.studyId, param.id)"
                            (change)="onValueChange(study.studyId, param.id, $event)">
                            <option value="">-- Seleccionar --</option>
                            <option value="NEGATIVO">Negativo</option>
                            <option value="POSITIVO">Positivo</option>
                          </select>
                        } @else if (param.data_type === 'REACTIVE_NON_REACTIVE') {
                          <select
                            class="control-input"
                            [value]="getValue(study.studyId, param.id)"
                            (change)="onValueChange(study.studyId, param.id, $event)">
                            <option value="">-- Seleccionar --</option>
                            <option value="NO_REACTIVO">No Reactivo</option>
                            <option value="REACTIVO">Reactivo</option>
                          </select>
                        } @else if (param.data_type === 'TEXT' || param.data_type === 'QUALITATIVE') {
                          <input
                            type="text"
                            class="control-input"
                            placeholder="Ingrese resultado..."
                            [value]="getValue(study.studyId, param.id)"
                            (input)="onValueChange(study.studyId, param.id, $event)"
                          />
                        } @else {
                          <input
                            type="number"
                            step="0.01"
                            class="control-input"
                            [placeholder]="'Valor (' + (param.unit || '') + ')'"
                            [value]="getValue(study.studyId, param.id)"
                            (input)="onValueChange(study.studyId, param.id, $event)"
                          />
                          @if (param.unit) {
                            <span class="unit-tag">{{ param.unit }}</span>
                          }
                        }
                      </div>

                      <span class="indicator-pill" [ngClass]="getBadgeClass(interp.indicator)">
                        <mat-icon>{{ getBadgeIcon(interp.indicator) }}</mat-icon>
                        <span>{{ interp.label }}</span>
                      </span>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }

        <div class="notes-card">
          <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
            <mat-label>Observaciones clínicas / Médico remitente</mat-label>
            <textarea matInput [formControl]="notesControl" rows="2" placeholder="Médico tratante, horas de ayuno, sospecha diagnóstica..."></textarea>
          </mat-form-field>
        </div>
      </mat-dialog-content>

      <mat-divider></mat-divider>

      <mat-dialog-actions align="end" class="modal-footer">
        <button mat-button (click)="closeWithoutSaving()">Seguir Agregando</button>
        <button mat-stroked-button color="primary" (click)="saveOnly()">
          <mat-icon>save</mat-icon> Guardar Valores
        </button>
        <button mat-flat-button color="primary" (click)="submitOrder()">
          <mat-icon>check_circle</mat-icon> Registrar Orden Clínica
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .params-modal-wrapper {
      display: flex;
      flex-direction: column;
      max-height: 90vh;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      gap: 0.75rem;

      .header-left {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }

      .header-icon {
        width: 44px;
        height: 44px;
        border-radius: 10px;
        background: #e0f2fe;
        color: #0284c7;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .modal-title {
        font-size: 1.2rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }

      .modal-subtitle {
        font-size: 0.825rem;
        color: var(--biolab-text-muted);
        margin: 0.15rem 0 0;
      }
    }

    .modal-body {
      padding: 1.25rem !important;
      max-height: 68vh;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      background: #f8fafc;

      @media (max-width: 600px) {
        padding: 0.85rem !important;
      }
    }

    .study-section-card {
      background: #ffffff;
      border: 1px solid var(--biolab-border);
      border-radius: 10px;
      padding: 1rem 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }

    .study-section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding-bottom: 0.65rem;
      border-bottom: 1px solid #f1f5f9;

      .study-title-group {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;

        mat-icon { color: #0284c7; font-size: 20px; width: 20px; height: 20px; }
        h3 { margin: 0; font-size: 1.05rem; font-weight: 700; color: var(--biolab-text-main); }
        .study-code-pill {
          font-family: monospace;
          font-size: 0.725rem;
          font-weight: 700;
          color: #0284c7;
          background: #e0f2fe;
          padding: 0.15rem 0.45rem;
          border-radius: 4px;
        }
      }

      .sample-pill {
        font-size: 0.75rem;
        font-weight: 600;
        color: #475569;
        background: #f1f5f9;
        padding: 0.2rem 0.55rem;
        border-radius: 6px;
      }
    }

    .no-params-note {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.825rem;
      color: var(--biolab-text-muted);
      font-style: italic;
      mat-icon { font-size: 16px; width: 16px; height: 16px; }
    }

    .params-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
      gap: 0.85rem;
    }

    .param-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 0.75rem 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      .param-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.35rem;

        .param-title-row {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          strong { font-size: 0.9rem; color: var(--biolab-text-main); }
          .group-pill {
            font-size: 0.675rem;
            font-weight: 600;
            background: #e0f2fe;
            color: #0369a1;
            padding: 0.1rem 0.4rem;
            border-radius: 4px;
          }
        }

        .range-info {
          font-size: 0.75rem;
          color: #475569;
        }
      }

      .param-input-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;

        .input-box {
          flex: 1 1 180px;
          display: flex;
          align-items: center;
          background: #ffffff;
          border: 1.5px solid #cbd5e1;
          border-radius: 6px;
          height: 40px;
          overflow: hidden;

          &:focus-within {
            border-color: #0284c7;
            box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
          }

          .control-input {
            width: 100%;
            height: 100%;
            border: none;
            outline: none;
            padding: 0 0.65rem;
            font-size: 0.9rem;
            font-weight: 600;
            color: var(--biolab-text-main);
            background: transparent;
          }

          .unit-tag {
            padding: 0 0.55rem;
            background: #f1f5f9;
            color: #475569;
            font-size: 0.75rem;
            font-weight: 700;
            height: 100%;
            display: flex;
            align-items: center;
            border-left: 1px solid #e2e8f0;
            white-space: nowrap;
          }
        }

        .indicator-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          padding: 0.25rem 0.55rem;
          border-radius: 6px;
          font-size: 0.75rem;
          font-weight: 700;
          white-space: nowrap;

          mat-icon { font-size: 15px; width: 15px; height: 15px; }

          &.badge-normal { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
          &.badge-alto { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
          &.badge-bajo { background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
          &.badge-critico { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }
          &.badge-pending { background: #f1f5f9; color: #64748b; border: 1px solid #e2e8f0; }
        }
      }
    }

    .modal-footer {
      padding: 0.85rem 1.25rem;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .notes-card {
      background: #ffffff;
      border: 1px solid var(--biolab-border);
      border-radius: 10px;
      padding: 1rem 1.15rem;
      .full-width { width: 100%; }
    }
  `]
})
export class OrderParamsDialogComponent {
  readonly dialogRef = inject(MatDialogRef<OrderParamsDialogComponent>);
  readonly data: OrderParamsDialogData = inject(MAT_DIALOG_DATA);
  private resultService = inject(ResultService);

  readonly localValues = signal<Map<string, any>>(new Map(this.data.enteredValues));
  readonly notesControl = new FormControl<string>(this.data.notes || '');

  getValue(studyId: string, paramId: string): any {
    return this.localValues().get(`${studyId}_${paramId}`) ?? '';
  }

  onValueChange(studyId: string, paramId: string, event: any): void {
    const val = event.target.value;
    const next = new Map(this.localValues());
    const key = `${studyId}_${paramId}`;
    if (val === '' || val === null || val === undefined) {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    this.localValues.set(next);
  }

  getInterpretation(studyId: string, param: CartStudyParam) {
    const matched = this.resultService.matchReferenceRange(param as any, this.data.patientAge, this.data.patientGender);
    const val = this.getValue(studyId, param.id);
    return this.resultService.getInterpretationInfo(val, param as any, matched, this.data.patientAge, this.data.patientGender);
  }

  getBadgeClass(indicator: ResultIndicator): string {
    switch (indicator) {
      case 'NORMAL': return 'badge-normal';
      case 'ALTO': return 'badge-alto';
      case 'BAJO': return 'badge-bajo';
      case 'CRITICO': return 'badge-critico';
      default: return 'badge-pending';
    }
  }

  getBadgeIcon(indicator: ResultIndicator): string {
    switch (indicator) {
      case 'NORMAL': return 'check_circle';
      case 'ALTO': return 'arrow_upward';
      case 'BAJO': return 'arrow_downward';
      case 'CRITICO': return 'warning';
      default: return 'hourglass_empty';
    }
  }

  closeWithoutSaving(): void {
    this.dialogRef.close(null);
  }

  saveOnly(): void {
    const result: OrderParamsDialogResult = {
      action: 'save_only',
      enteredValues: this.localValues(),
      notes: this.notesControl.value || ''
    };
    this.dialogRef.close(result);
  }

  submitOrder(): void {
    const result: OrderParamsDialogResult = {
      action: 'submit_order',
      enteredValues: this.localValues(),
      notes: this.notesControl.value || ''
    };
    this.dialogRef.close(result);
  }
}
