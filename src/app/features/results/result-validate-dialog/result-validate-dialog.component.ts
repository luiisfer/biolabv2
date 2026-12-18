import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ResultService } from '../../../core/services/result.service';
import { SupabaseService } from '../../../core/services/supabase.service';

export interface ResultValidateDialogData {
  orderTestId: string;
  resultId: string;
  studyName: string;
  patientName: string;
}

@Component({
  selector: 'app-result-validate-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="validate-dialog-container">
      <div class="dialog-icon-top">
        <mat-icon>verified</mat-icon>
      </div>

      <h2 class="dialog-title">Validación y Firma de Resultado Clínico</h2>
      <p class="dialog-desc">
        Como profesional facultativo o administrador autorizado, usted certifica la exactitud técnica de los valores reportados.
      </p>

      <div class="info-card">
        <div class="info-row">
          <span class="label">Estudio:</span>
          <strong>{{ data.studyName }}</strong>
        </div>
        <div class="info-row">
          <span class="label">Paciente:</span>
          <span>{{ data.patientName }}</span>
        </div>
        <div class="info-row">
          <span class="label">Profesional Validador:</span>
          <span class="val-name">{{ currentValidatorName() }} ({{ currentValidatorRole() }})</span>
        </div>
      </div>

      <div class="form-area">
        <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
          <mat-label>Dictamen clínico / Observaciones (Opcional)</mat-label>
          <textarea matInput [formControl]="notesControl" rows="3" placeholder="Dictamen clínico, correlación o notas para el médico tratante..."></textarea>
        </mat-form-field>
      </div>

      <div class="dialog-actions">
        <button mat-button mat-dialog-close [disabled]="isSubmitting()">
          Cancelar
        </button>
        <button mat-flat-button color="primary" class="btn-validate" (click)="confirmValidation()" [disabled]="isSubmitting()">
          @if (isSubmitting()) {
            <mat-progress-spinner diameter="18" mode="indeterminate"></mat-progress-spinner>
            <span>Firmando...</span>
          } @else {
            <span>Confirmar y Validar Resultado</span>
          }
        </button>
      </div>
    </div>
  `,
  styles: [`
    .validate-dialog-container {
      padding: 1.5rem;
      text-align: center;
      max-width: 480px;

      @media (max-width: 540px) {
        padding: 1.15rem 1rem;
      }

      .dialog-icon-top {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: #dcfce7;
        color: #15803d;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 0.75rem;

        mat-icon { font-size: 32px; width: 32px; height: 32px; }
      }

      .dialog-title {
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--biolab-text-main);
        margin: 0 0 0.35rem;
      }

      .dialog-desc {
        font-size: 0.825rem;
        color: var(--biolab-text-muted);
        margin: 0 0 1.25rem;
      }

      .info-card {
        background: #f8fafc;
        border: 1px solid var(--biolab-border);
        border-radius: 8px;
        padding: 0.85rem 1rem;
        text-align: left;
        margin-bottom: 1.25rem;
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
        font-size: 0.85rem;

        .info-row {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.25rem 0.5rem;

          .label { color: var(--biolab-text-muted); }
          .val-name { color: #0284c7; font-weight: 600; }
        }
      }

      .form-area {
        margin-bottom: 1.25rem;
        .full-width { width: 100%; }
      }

      .dialog-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.65rem;

        @media (max-width: 480px) {
          button {
            flex: 1 1 auto;
            justify-content: center;
          }
        }

        .btn-validate {
          height: 42px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          background-color: #047857 !important;
        }
      }
    }
  `]
})
export class ResultValidateDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ResultValidateDialogComponent>);
  readonly data: ResultValidateDialogData = inject(MAT_DIALOG_DATA);

  private resultService = inject(ResultService);
  private supabase = inject(SupabaseService);
  private snackBar = inject(MatSnackBar);

  readonly isSubmitting = signal<boolean>(false);
  readonly notesControl = new FormControl('');

  readonly currentValidatorName = signal<string>(this.supabase.currentUser()?.full_name || 'Personal Facultativo');
  readonly currentValidatorRole = signal<string>(this.supabase.currentRole() || 'ADMIN');

  async confirmValidation(): Promise<void> {
    this.isSubmitting.set(true);
    try {
      const res = await this.resultService.validateResult(
        this.data.orderTestId,
        this.data.resultId,
        this.notesControl.value || undefined
      );

      if (!res.success) {
        this.snackBar.open('Error al validar resultado: ' + res.error, 'Cerrar', { duration: 4000 });
        return;
      }

      this.snackBar.open('¡Resultado validado clínicamente con éxito!', 'OK', { duration: 3500 });
      this.dialogRef.close({ success: true });
    } catch (err: any) {
      this.snackBar.open('Error inesperado: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
