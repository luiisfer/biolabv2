import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, FormArray, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ResultService } from '../../../core/services/result.service';
import { SupabaseService } from '../../../core/services/supabase.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  StudyParameter,
  ReferenceRange,
  ResultStatus,
  ResultIndicator
} from '../../../core/models';

export interface ResultEntryDialogData {
  orderTestId: string;
}

interface ParameterRowState {
  parameter: StudyParameter;
  matchedRange: ReferenceRange | null;
  currentIndicator: ResultIndicator;
  interpretationLabel: string;
  rangeText: string;
  groupName: string;
}

@Component({
  selector: 'app-result-entry-dialog',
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
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule
  ],
  template: `
    <div class="result-entry-container">
      @if (isLoading()) {
        <div class="dialog-loading">
          <mat-progress-spinner diameter="44" mode="indeterminate"></mat-progress-spinner>
          <span>Cargando expediente de análisis clínico...</span>
        </div>
      } @else if (!orderTest()) {
        <div class="dialog-error">
          <mat-icon color="warn">error_outline</mat-icon>
          <p>No se pudo cargar la información de la prueba clínica.</p>
          <button mat-button mat-dialog-close>Cerrar</button>
        </div>
      } @else {
        <!-- Encabezado de la Prueba -->
        <div class="dialog-header">
          <div class="header-titles">
            <span class="order-badge">ORDEN {{ orderTest().order?.order_number }}</span>
            <h2 class="study-title">{{ orderTest().study?.name }}</h2>
            <div class="patient-bar">
              <span class="patient-name">
                <mat-icon>person</mat-icon>
                {{ orderTest().order?.patient?.last_names }}, {{ orderTest().order?.patient?.first_names }}
              </span>
              <span class="meta-tag">
                {{ patientAge() }} años ({{ orderTest().order?.patient?.gender === 'M' ? 'Masculino' : 'Femenino' }})
              </span>
              <span class="meta-tag sample-tag">
                <mat-icon>biotech</mat-icon> {{ orderTest().study?.sample_type }}
              </span>
            </div>
          </div>

          <div class="header-right">
            <span class="status-pill" [ngClass]="getStatusClass(currentStatus())">
              {{ currentStatus() }}
            </span>
            <button mat-icon-button mat-dialog-close>
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <mat-divider></mat-divider>

        <!-- Indicador si ya está validado -->
        @if (isAlreadyValidated()) {
          <div class="alert-banner warning">
            <mat-icon>info</mat-icon>
            <div>
              <strong>Este resultado ya fue validado clínicamente.</strong>
              <span> Al guardar cambios se generará automáticamente una nueva versión (v{{ (latestVersion() || 1) + 1 }}) preservando la trazabilidad.</span>
            </div>
          </div>
        }

        <!-- Tabla / Formulario de Parámetros -->
        <div class="parameters-form-area">
          @if (parameterRows().length === 0) {
            <div class="empty-params-state">
              <mat-icon>science</mat-icon>
              <h4>No hay parámetros configurados para este estudio</h4>
              <p>El estudio clínico no cuenta con analitos individuales registrados en el catálogo.</p>
            </div>
          } @else {
            <table class="params-table">
              <thead>
                <tr>
                  <th style="width: 32%;">Parámetro / Analito</th>
                  <th style="width: 25%;">Resultado</th>
                  <th style="width: 13%;">Unidad</th>
                  <th style="width: 20%;">Rango Referencia</th>
                  <th style="width: 10%;">Alerta</th>
                </tr>
              </thead>
              <tbody>
                @for (row of parameterRows(); track row.parameter.id; let idx = $index) {
                  <tr class="param-row" [class.row-alert]="row.currentIndicator === 'CRITICO' || row.currentIndicator === 'ALTO' || row.currentIndicator === 'BAJO'">
                    <!-- Nombre del Parámetro -->
                    <td>
                      <div class="param-name-cell">
                        <strong>{{ row.parameter.name }}</strong>
                        <span class="param-code">{{ row.parameter.code }}</span>
                      </div>
                    </td>

                    <!-- Entrada del Resultado -->
                    <td>
                      <span class="mobile-field-label">Resultado del Parámetro</span>
                      @if (row.parameter.data_type === 'NUMERIC') {
                        <div class="input-with-spin">
                          <input
                            type="number"
                            class="custom-table-input"
                            [value]="getParamValue(row.parameter.id)"
                            (input)="onNumericChange(row, $event)"
                            step="0.01"
                            placeholder="0.00" />
                        </div>
                      } @else if (row.parameter.data_type === 'POSITIVE_NEGATIVE') {
                        <select
                          class="custom-table-select"
                          [value]="getParamValue(row.parameter.id)"
                          (change)="onSelectChange(row, $event)">
                          <option value="">-- Seleccionar --</option>
                          <option value="NEGATIVO">Negativo</option>
                          <option value="POSITIVO">Positivo</option>
                        </select>
                      } @else if (row.parameter.data_type === 'REACTIVE_NON_REACTIVE') {
                        <select
                          class="custom-table-select"
                          [value]="getParamValue(row.parameter.id)"
                          (change)="onSelectChange(row, $event)">
                          <option value="">-- Seleccionar --</option>
                          <option value="NO_REACTIVO">No Reactivo</option>
                          <option value="REACTIVO">Reactivo</option>
                        </select>
                      } @else {
                        <input
                          type="text"
                          class="custom-table-input"
                          [value]="getParamValue(row.parameter.id)"
                          (input)="onTextChange(row, $event)"
                          placeholder="Resultado..." />
                      }
                    </td>

                    <!-- Unidad -->
                    <td>
                      <span class="unit-text">{{ row.parameter.unit || '--' }}</span>
                    </td>

                    <!-- Rango de Referencia Encontrado -->
                    <td>
                      <div class="range-cell">
                        <span class="range-text">{{ row.rangeText }}</span>
                        @if (row.groupName) {
                          <span class="group-subtext">{{ row.groupName }}</span>
                        }
                      </div>
                    </td>

                    <!-- Indicador de Alerta -->
                    <td>
                      <span class="indicator-badge" [ngClass]="getIndicatorClass(row.currentIndicator)">
                        {{ row.interpretationLabel || row.currentIndicator }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }

          <!-- Observaciones del Técnico -->
          <div class="notes-area">
            <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
              <mat-label>Observaciones técnicas del análisis</mat-label>
              <textarea matInput [formControl]="technicianNotesControl" rows="2" placeholder="Observaciones sobre la muestra, metodología analítica, etc..."></textarea>
            </mat-form-field>
          </div>
        </div>

        <mat-divider></mat-divider>

        <!-- Acciones del Modal -->
        <div class="dialog-actions-row">
          <div class="actions-left">
            @if (latestVersion() && latestVersion()! > 1) {
              <span class="version-tag">Versión Actual: v{{ latestVersion() }}</span>
            }
            @if (canValidateDirectly() && currentStatus() !== 'PENDIENTE') {
              <button
                type="button"
                mat-button
                color="warn"
                (click)="confirmDeleteResult()"
                [disabled]="isSubmitting()"
                matTooltip="Borrar resultados de este estudio">
                <mat-icon>delete_forever</mat-icon> Borrar Resultado
              </button>
            }
          </div>

          <div class="actions-right">
            <button mat-button mat-dialog-close [disabled]="isSubmitting()">
              Cancelar
            </button>

            <!-- Guardar como Borrador -->
            <button
              mat-stroked-button
              color="primary"
              (click)="save('BORRADOR')"
              [disabled]="isSubmitting() || parameterRows().length === 0">
              <mat-icon>save_as</mat-icon> Guardar Borrador
            </button>

            <!-- Completar Análisis (para validar) -->
            <button
              mat-flat-button
              color="primary"
              (click)="save('COMPLETADO')"
              [disabled]="isSubmitting() || parameterRows().length === 0">
              <mat-icon>check_circle</mat-icon> Completar Análisis
            </button>

            <!-- Validar de Inmediato si el usuario tiene rol ADMIN -->
            @if (canValidateDirectly()) {
              <button
                mat-flat-button
                color="accent"
                (click)="save('VALIDADO')"
                [disabled]="isSubmitting() || parameterRows().length === 0">
                <mat-icon>verified</mat-icon> Validar y Firmar
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .result-entry-container {
      padding: 1.25rem 1.5rem;
      min-width: 680px;
      max-width: 820px;

      @media (max-width: 768px) {
        min-width: 0;
        width: 100%;
        max-width: 100%;
        padding: 0.9rem;
      }
    }

    .dialog-loading, .dialog-error {
      padding: 3.5rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      color: var(--biolab-text-muted);
      text-align: center;
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 0.85rem;

      .header-titles {
        .order-badge {
          font-family: monospace;
          font-size: 0.75rem;
          font-weight: 700;
          color: #0284c7;
          background: #e0f2fe;
          padding: 2px 6px;
          border-radius: 4px;
        }

        .study-title {
          font-size: 1.35rem;
          font-weight: 700;
          color: var(--biolab-text-main);
          margin: 0.25rem 0;
        }

        .patient-bar {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
          font-size: 0.85rem;

          .patient-name {
            display: inline-flex;
            align-items: center;
            gap: 0.2rem;
            font-weight: 600;
            color: var(--biolab-text-main);

            mat-icon { font-size: 16px; width: 16px; height: 16px; color: #0284c7; }
          }

          .meta-tag {
            background: #f1f5f9;
            color: var(--biolab-text-muted);
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 0.75rem;
            display: inline-flex;
            align-items: center;
            gap: 0.2rem;

            mat-icon { font-size: 14px; width: 14px; height: 14px; }
          }
        }
      }

      .header-right {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
    }

    .alert-banner {
      display: flex;
      gap: 0.65rem;
      align-items: center;
      padding: 0.65rem 0.85rem;
      border-radius: 6px;
      margin: 0.85rem 0 0.5rem;
      font-size: 0.825rem;

      &.warning {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
        mat-icon { color: #f59e0b; }
      }
    }

    .parameters-form-area {
      padding: 1rem 0;
      max-height: 55vh;
      overflow-y: auto;
    }

    .params-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 1rem;

      th {
        background: #f8fafc;
        padding: 0.55rem 0.75rem;
        font-size: 0.775rem;
        font-weight: 700;
        color: var(--biolab-text-muted);
        text-transform: uppercase;
        border-bottom: 2px solid var(--biolab-border);
        text-align: left;
      }

      td {
        padding: 0.65rem 0.75rem;
        border-bottom: 1px solid #f1f5f9;
        font-size: 0.85rem;
        vertical-align: middle;
      }

      .param-row {
        transition: background-color 0.15s;

        &:hover {
          background-color: #fafafa;
        }

        &.row-alert {
          background-color: #fffaf0;
        }
      }

      @media (max-width: 640px) {
        thead {
          display: none;
        }
        tbody {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        tr.param-row {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          border: 1px solid var(--biolab-border);
          border-radius: 8px;
          padding: 0.75rem;
          background: #ffffff;
        }
        td {
          display: block;
          width: 100% !important;
          padding: 0;
          border-bottom: none;
        }
      }
    }

    .mobile-field-label {
      display: none;
      font-size: 0.72rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 0.25rem;

      @media (max-width: 640px) {
        display: block;
      }
    }

    .param-name-cell {
      display: flex;
      flex-direction: column;
      strong { font-size: 0.875rem; color: var(--biolab-text-main); }
      .param-code { font-size: 0.7rem; color: var(--biolab-text-muted); font-family: monospace; }
    }

    .custom-table-input, .custom-table-select {
      width: 100%;
      height: 36px;
      padding: 0 0.65rem;
      font-size: 0.9rem;
      font-weight: 600;
      border: 1.5px solid var(--biolab-border);
      border-radius: 6px;
      background: #ffffff;
      outline: none;
      transition: border-color 0.2s;

      &:focus {
        border-color: #0284c7;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
      }
    }

    .unit-text {
      font-size: 0.8rem;
      font-weight: 500;
      color: #475569;
    }

    .range-cell {
      display: flex;
      flex-direction: column;
      font-size: 0.825rem;
      color: var(--biolab-text-main);
      font-weight: 500;

      .group-subtext {
        font-size: 0.685rem;
        color: var(--biolab-text-muted);
        font-weight: 400;
      }
    }

    .text-muted { color: var(--biolab-text-muted); }

    .indicator-badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;

      &.ind-normal { background: #dcfce7; color: #15803d; }
      &.ind-alto { background: #fef3c7; color: #b45309; }
      &.ind-bajo { background: #e0f2fe; color: #0369a1; }
      &.ind-critico { background: #fee2e2; color: #dc2626; animation: pulse-crit 1.5s infinite; }
      &.ind-no-aplica { background: #f1f5f9; color: #64748b; }
    }

    @keyframes pulse-crit {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }

    .notes-area {
      margin-top: 0.75rem;
      .full-width { width: 100%; }
    }

    .dialog-actions-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.65rem;
      padding-top: 0.85rem;

      .actions-left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;

        .version-tag {
          font-size: 0.75rem;
          color: var(--biolab-text-muted);
          background: #f1f5f9;
          padding: 2px 8px;
          border-radius: 4px;
        }
      }

      .actions-right {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        flex-wrap: wrap;

        @media (max-width: 640px) {
          width: 100%;
          button {
            flex: 1 1 auto;
            justify-content: center;
          }
        }

        button {
          height: 40px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
      }
    }

    .status-pill {
      font-size: 0.725rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 12px;
      text-transform: uppercase;

      &.st-pendiente { background: #f1f5f9; color: #475569; }
      &.st-en-proceso { background: #e0e7ff; color: #4338ca; }
      &.st-completado { background: #e0f2fe; color: #0369a1; }
      &.st-validado { background: #dcfce7; color: #15803d; }
    }
  `]
})
export class ResultEntryDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<ResultEntryDialogComponent>);
  readonly data: ResultEntryDialogData = inject(MAT_DIALOG_DATA);

  private resultService = inject(ResultService);
  private supabase = inject(SupabaseService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly isLoading = signal<boolean>(true);
  readonly isSubmitting = signal<boolean>(false);
  readonly orderTest = signal<any | null>(null);
  readonly parameterRows = signal<ParameterRowState[]>([]);

  // Mapa de valores ingresados { [parameter_id]: value }
  readonly valuesMap = new Map<string, any>();
  readonly technicianNotesControl = new FormControl('');

  readonly patientAge = signal<number>(0);
  readonly latestVersion = signal<number>(1);
  readonly currentStatus = signal<string>('PENDIENTE');
  readonly isAlreadyValidated = signal<boolean>(false);

  readonly canValidateDirectly = computed(() => {
    return this.supabase.currentRole() === 'ADMIN';
  });

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const data = await this.resultService.getOrderTestById(this.data.orderTestId);
      if (!data) {
        this.isLoading.set(false);
        return;
      }

      this.orderTest.set(data);
      this.currentStatus.set(data.status);

      // Calcular edad del paciente
      const p = data.order?.patient;
      const age = this.resultService.calculateAge(p?.birth_date);
      this.patientAge.set(age);

      // Buscar último resultado existente
      const latestResult = data.results?.find((r: any) => r.is_latest) || data.results?.[0];
      if (latestResult) {
        this.latestVersion.set(latestResult.version || 1);
        this.isAlreadyValidated.set(latestResult.status === 'VALIDADO');
        this.technicianNotesControl.setValue(latestResult.technician_notes || '');

        // Cargar valores existentes
        if (latestResult.values) {
          latestResult.values.forEach((v: any) => {
            const val = v.numeric_value !== null ? v.numeric_value : (v.qualitative_value || v.text_value || '');
            this.valuesMap.set(v.parameter_id, val);
          });
        }
      }

      // Preparar filas de parámetros
      const params: StudyParameter[] = data.study?.parameters || [];
      const rows: ParameterRowState[] = params.map(param => {
        const matchedRange = this.resultService.matchReferenceRange(param, age, p?.gender || 'AMBOS');
        const initialVal = this.valuesMap.get(param.id) || '';
        const info = this.resultService.getInterpretationInfo(initialVal, param, matchedRange, age, p?.gender || 'AMBOS');

        return {
          parameter: param,
          matchedRange,
          currentIndicator: info.indicator,
          interpretationLabel: info.label,
          rangeText: info.rangeText,
          groupName: info.groupName
        };
      });

      this.parameterRows.set(rows);
    } catch (err: any) {
      this.snackBar.open('Error al cargar datos del estudio: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isLoading.set(false);
    }
  }

  getParamValue(paramId: string): any {
    return this.valuesMap.get(paramId) ?? '';
  }

  onNumericChange(row: ParameterRowState, event: any): void {
    const val = event.target.value !== '' ? Number(event.target.value) : null;
    this.valuesMap.set(row.parameter.id, val);
    const p = this.orderTest()?.order?.patient;
    const info = this.resultService.getInterpretationInfo(val, row.parameter, row.matchedRange, this.patientAge(), p?.gender || 'AMBOS');
    row.currentIndicator = info.indicator;
    row.interpretationLabel = info.label;
  }

  onSelectChange(row: ParameterRowState, event: any): void {
    const val = event.target.value;
    this.valuesMap.set(row.parameter.id, val);
    const p = this.orderTest()?.order?.patient;
    const info = this.resultService.getInterpretationInfo(val, row.parameter, row.matchedRange, this.patientAge(), p?.gender || 'AMBOS');
    row.currentIndicator = info.indicator;
    row.interpretationLabel = info.label;
  }

  onTextChange(row: ParameterRowState, event: any): void {
    const val = event.target.value;
    this.valuesMap.set(row.parameter.id, val);
    const p = this.orderTest()?.order?.patient;
    const info = this.resultService.getInterpretationInfo(val, row.parameter, row.matchedRange, this.patientAge(), p?.gender || 'AMBOS');
    row.currentIndicator = info.indicator;
    row.interpretationLabel = info.label;
  }

  async save(status: ResultStatus): Promise<void> {
    const rows = this.parameterRows();
    if (rows.length === 0) return;

    this.isSubmitting.set(true);

    try {
      const valuesPayload = rows.map(r => {
        const rawVal = this.valuesMap.get(r.parameter.id);
        const isNumeric = r.parameter.data_type === 'NUMERIC';
        const isQual = r.parameter.data_type === 'POSITIVE_NEGATIVE' || r.parameter.data_type === 'REACTIVE_NON_REACTIVE' || r.parameter.data_type === 'QUALITATIVE';

        return {
          parameter_id: r.parameter.id,
          numeric_value: isNumeric && rawVal !== null && rawVal !== undefined && rawVal !== '' ? Number(rawVal) : null,
          text_value: !isNumeric && !isQual ? String(rawVal || '') : null,
          qualitative_value: isQual ? String(rawVal || '') : null,
          reference_range_id: r.matchedRange?.id || null,
          indicator: r.currentIndicator
        };
      });

      const res = await this.resultService.saveResult({
        order_test_id: this.data.orderTestId,
        status,
        technician_notes: this.technicianNotesControl.value || undefined,
        values: valuesPayload
      });

      if (!res.success) {
        this.snackBar.open('Error al guardar resultado: ' + res.error, 'Cerrar', { duration: 4000 });
        return;
      }

      const msg = status === 'VALIDADO'
        ? '¡Resultado validado y firmado exitosamente!'
        : (status === 'COMPLETADO' ? '¡Análisis completado! Listo para validación.' : 'Borrador guardado exitosamente.');

      this.snackBar.open(msg, 'OK', { duration: 3500 });
      this.dialogRef.close({ success: true, status });
    } catch (err: any) {
      this.snackBar.open('Error inesperado: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isSubmitting.set(false);
    }
  }

  confirmDeleteResult(): void {
    if (!this.canValidateDirectly()) return;

    const test = this.orderTest();
    const studyName = test?.study?.name || 'Estudio';
    const orderNumber = test?.order?.order_number || 'N/A';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        title: '¿Eliminar Resultados del Estudio?',
        message: `¿Está seguro de que desea eliminar los resultados registrados para "${studyName}" de la orden ${orderNumber}? El estudio volverá al estado PENDIENTE y se eliminarán los valores analíticos.`,
        confirmText: 'Sí, Eliminar Resultados',
        cancelText: 'Cancelar',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        this.isSubmitting.set(true);
        const res = await this.resultService.deleteResult(this.data.orderTestId);
        this.isSubmitting.set(false);
        if (res.success) {
          this.snackBar.open(`Resultados de "${studyName}" eliminados correctamente.`, 'OK', { duration: 3500 });
          this.dialogRef.close({ success: true, action: 'deleted' });
        } else {
          this.snackBar.open(`Error al eliminar resultados: ${res.error}`, 'Cerrar', { duration: 5000 });
        }
      }
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'PENDIENTE': return 'st-pendiente';
      case 'EN_PROCESO': return 'st-en-proceso';
      case 'COMPLETADO': return 'st-completado';
      case 'VALIDADO': return 'st-validado';
      default: return 'st-pendiente';
    }
  }

  getIndicatorClass(ind: ResultIndicator): string {
    switch (ind) {
      case 'NORMAL': return 'ind-normal';
      case 'ALTO': return 'ind-alto';
      case 'BAJO': return 'ind-bajo';
      case 'CRITICO': return 'ind-critico';
      default: return 'ind-no-aplica';
    }
  }
}
