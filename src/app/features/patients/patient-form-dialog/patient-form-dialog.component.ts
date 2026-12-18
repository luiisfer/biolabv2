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
import { PatientService } from '../../../core/services/patient.service';
import { Patient } from '../../../core/models';

export interface PatientDialogData {
  patient?: Patient; // Si existe, es modo edición; si no, es nuevo paciente
}

@Component({
  selector: 'app-patient-form-dialog',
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
    <div class="patient-dialog-container">
      <div class="dialog-header">
        <div class="header-icon">
          <mat-icon>{{ isEditMode ? 'edit' : 'person_add' }}</mat-icon>
        </div>
        <div>
          <h2 mat-dialog-title class="dialog-title">
            {{ isEditMode ? 'Editar Paciente' : 'Registrar Nuevo Paciente' }}
          </h2>
          <p class="dialog-subtitle">
            {{ isEditMode ? 'Actualice la información clínica y demográfica' : 'Complete los datos obligatorios del paciente' }}
          </p>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="error-banner">
          <mat-icon>error</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="patientForm" (ngSubmit)="onSubmit()" class="patient-form">
        <mat-dialog-content class="form-content">
          <!-- Código y Documento -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-4">
              <mat-label>Código Único</mat-label>
              <input matInput formControlName="code" placeholder="PAC-000001" readonly />
              <mat-icon matPrefix>tag</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-4">
              <mat-label>Identificación (DPI)</mat-label>
              <input matInput formControlName="identification_document" placeholder="Ej: 2541 68901 0101" />
              <mat-icon matPrefix>badge</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-4">
              <mat-label>NIT</mat-label>
              <input matInput formControlName="nit" placeholder="Ej: 1234567-8 o CF" />
              <mat-icon matPrefix>receipt_long</mat-icon>
            </mat-form-field>
          </div>

          <!-- Nombres y Apellidos -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Nombres *</mat-label>
              <input matInput formControlName="first_names" placeholder="Ej: Juan Carlos" />
              <mat-icon matPrefix>person</mat-icon>
              @if (patientForm.get('first_names')?.hasError('required') && patientForm.get('first_names')?.touched) {
                <mat-error>Los nombres son obligatorios.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Apellidos *</mat-label>
              <input matInput formControlName="last_names" placeholder="Ej: Pérez Gómez" />
              <mat-icon matPrefix>person_outline</mat-icon>
              @if (patientForm.get('last_names')?.hasError('required') && patientForm.get('last_names')?.touched) {
                <mat-error>Los apellidos son obligatorios.</mat-error>
              }
            </mat-form-field>
          </div>

          <!-- Fecha Nacimiento, Sexo y Edad Calculada -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-4">
              <mat-label>Fecha de Nacimiento *</mat-label>
              <input 
                matInput 
                type="date" 
                formControlName="birth_date" 
                [max]="todayString" 
                (change)="onBirthDateChange()"
              />
              <mat-icon matPrefix>calendar_today</mat-icon>
              @if (patientForm.get('birth_date')?.hasError('required') && patientForm.get('birth_date')?.touched) {
                <mat-error>La fecha es obligatoria.</mat-error>
              }
            </mat-form-field>

            <!-- Edad Calculada en Tiempo Real -->
            <div class="col-4 age-badge-container">
              <div class="age-display-box">
                <span class="age-label">Edad Calculada</span>
                <span class="age-value">
                  {{ calculatedAge() !== null ? calculatedAge() + ' años' : '--' }}
                </span>
              </div>
            </div>

            <mat-form-field appearance="outline" class="col-4">
              <mat-label>Sexo Biológico *</mat-label>
              <mat-select formControlName="gender">
                <mat-option value="M">
                  <mat-icon class="gender-icon male">male</mat-icon> Masculino
                </mat-option>
                <mat-option value="F">
                  <mat-icon class="gender-icon female">female</mat-icon> Femenino
                </mat-option>
              </mat-select>
              <mat-icon matPrefix>wc</mat-icon>
              @if (patientForm.get('gender')?.hasError('required') && patientForm.get('gender')?.touched) {
                <mat-error>Seleccione el sexo.</mat-error>
              }
            </mat-form-field>
          </div>

          <!-- Teléfono y Correo -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Teléfono</mat-label>
              <input matInput formControlName="phone" placeholder="Ej: +502 5555-1234" />
              <mat-icon matPrefix>phone</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Correo Electrónico</mat-label>
              <input matInput type="email" formControlName="email" placeholder="paciente@correo.com" />
              <mat-icon matPrefix>email</mat-icon>
              @if (patientForm.get('email')?.hasError('email') && patientForm.get('email')?.touched) {
                <mat-error>Ingrese un correo electrónico válido.</mat-error>
              }
            </mat-form-field>
          </div>

          <!-- Dirección -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Dirección de Residencia</mat-label>
            <input matInput formControlName="address" placeholder="Ej: Zona 10, Ciudad de Guatemala" />
            <mat-icon matPrefix>home</mat-icon>
          </mat-form-field>

          <!-- Observaciones Clínicas -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Observaciones / Antecedentes Relevantes</mat-label>
            <textarea 
              matInput 
              formControlName="notes" 
              rows="2" 
              placeholder="Alergias, ayuno, medicación previa o condiciones especiales">
            </textarea>
            <mat-icon matPrefix>notes</mat-icon>
          </mat-form-field>
        </mat-dialog-content>

        <mat-dialog-actions align="end" class="dialog-actions">
          <button type="button" mat-button (click)="dialogRef.close(null)" [disabled]="isSaving()">
            Cancelar
          </button>
          <button 
            type="submit" 
            mat-flat-button 
            color="primary" 
            [disabled]="patientForm.invalid || isSaving()">
            @if (isSaving()) {
              <mat-progress-spinner diameter="18" mode="indeterminate" class="spinner"></mat-progress-spinner>
              <span>Guardando...</span>
            } @else {
              <ng-container>
                <mat-icon>save</mat-icon>
                <span>{{ isEditMode ? 'Actualizar Paciente' : 'Guardar Paciente' }}</span>
              </ng-container>
            }
          </button>
        </mat-dialog-actions>
      </form>
    </div>
  `,
  styles: [`
    .patient-dialog-container {
      padding: 0.5rem 0.25rem;
    }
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

      @media (max-width: 600px) {
        padding: 0.75rem;
      }
    }

    .form-row {
      display: flex;
      gap: 1rem;
      width: 100%;

      @media (max-width: 640px) {
        flex-direction: column;
        gap: 0.25rem;
      }
    }

    .col-6 { flex: 1 1 50%; }
    .col-4 { flex: 1 1 33.33%; }
    .full-width { width: 100%; }

    .age-badge-container {
      display: flex;
      align-items: center;
      margin-bottom: 1.35rem;

      @media (max-width: 640px) {
        margin-bottom: 0.85rem;
      }

      .age-display-box {
        width: 100%;
        background-color: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 4px;
        padding: 0.65rem 0.75rem;
        display: flex;
        flex-direction: column;
        justify-content: center;

        .age-label {
          font-size: 0.7rem;
          color: #64748b;
          text-transform: uppercase;
          font-weight: 600;
        }

        .age-value {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0284c7;
        }
      }
    }

    .gender-icon {
      vertical-align: middle;
      font-size: 18px;
      width: 18px;
      height: 18px;
      margin-right: 4px;

      &.male { color: #0284c7; }
      &.female { color: #ec4899; }
    }

    .dialog-actions {
      padding: 0.75rem 1rem;
      gap: 0.5rem;
      border-top: 1px solid var(--biolab-border);
    }
  `]
})
export class PatientFormDialogComponent implements OnInit {
  private fb = inject(FormBuilder);
  private patientService = inject(PatientService);
  readonly dialogRef = inject(MatDialogRef<PatientFormDialogComponent>);
  readonly data: PatientDialogData = inject(MAT_DIALOG_DATA) || {};

  readonly isEditMode = !!this.data.patient;
  readonly isSaving = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly calculatedAge = signal<number | null>(null);

  readonly todayString = new Date().toISOString().split('T')[0];

  readonly patientForm: FormGroup = this.fb.group({
    code: [''],
    identification_document: [''],
    nit: [''],
    first_names: ['', [Validators.required, Validators.minLength(2)]],
    last_names: ['', [Validators.required, Validators.minLength(2)]],
    birth_date: ['', [Validators.required]],
    gender: ['M', [Validators.required]],
    phone: [''],
    email: ['', [Validators.email]],
    address: [''],
    notes: ['']
  });

  async ngOnInit(): Promise<void> {
    if (this.isEditMode && this.data.patient) {
      this.patientForm.patchValue({
        code: this.data.patient.code,
        identification_document: this.data.patient.identification_document || '',
        nit: this.data.patient.nit || '',
        first_names: this.data.patient.first_names,
        last_names: this.data.patient.last_names,
        birth_date: this.data.patient.birth_date,
        gender: this.data.patient.gender,
        phone: this.data.patient.phone || '',
        email: this.data.patient.email || '',
        address: this.data.patient.address || '',
        notes: this.data.patient.notes || ''
      });
      this.onBirthDateChange();
    } else {
      // Sugerir código correlativo
      const nextCode = await this.patientService.getNextPatientCode();
      this.patientForm.patchValue({ code: nextCode });
    }
  }

  onBirthDateChange(): void {
    const birthDate = this.patientForm.get('birth_date')?.value;
    if (birthDate) {
      this.calculatedAge.set(this.patientService.calculateAge(birthDate));
    } else {
      this.calculatedAge.set(null);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.patientForm.invalid) {
      this.patientForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const formVal = this.patientForm.value;

    if (this.isEditMode && this.data.patient) {
      const result = await this.patientService.updatePatient(this.data.patient.id, formVal);
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(result.data);
      } else {
        this.errorMessage.set(result.error || 'Error actualizando paciente.');
      }
    } else {
      const result = await this.patientService.createPatient(formVal);
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(result.data);
      } else {
        this.errorMessage.set(result.error || 'Error registrando paciente.');
      }
    }
  }
}
