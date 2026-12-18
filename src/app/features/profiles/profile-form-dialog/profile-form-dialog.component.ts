import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyProfile, AllowedGender, PricingMode } from '../../../core/models';

export interface ProfileDialogData {
  profile?: StudyProfile;
}

@Component({
  selector: 'app-profile-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <div class="header-icon">
          <mat-icon>{{ isEditMode ? 'tune' : 'auto_awesome_motion' }}</mat-icon>
        </div>
        <div>
          <h2 mat-dialog-title class="dialog-title">
            {{ isEditMode ? 'Editar Perfil / Paquete Clínico' : 'Nuevo Perfil / Paquete Clínico' }}
          </h2>
          <p class="dialog-subtitle">
            Configure los estudios agrupados y la modalidad de precio comercial
          </p>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="error-banner">
          <mat-icon>error</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="profileForm" (ngSubmit)="onSubmit()">
        <mat-dialog-content class="form-content">
          <!-- Código y Sexo -->
          <div class="form-row">
            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Código del Perfil</mat-label>
              <input matInput formControlName="code" placeholder="PERF-0001" readonly />
              <mat-icon matPrefix>tag</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" class="col-6">
              <mat-label>Sexo Permitido *</mat-label>
              <mat-select formControlName="allowed_gender" (selectionChange)="onGenderChange()">
                <mat-option value="AMBOS">Ambos Sexos</mat-option>
                <mat-option value="M">Solo Masculino</mat-option>
                <mat-option value="F">Solo Femenino</mat-option>
              </mat-select>
              <mat-icon matPrefix>wc</mat-icon>
            </mat-form-field>
          </div>

          <!-- Nombre del Perfil -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Nombre del Perfil Clínico *</mat-label>
            <input matInput formControlName="name" placeholder="Ej: Perfil Lipídico, Perfil Renal, Perfil Hormonal" />
            <mat-icon matPrefix>badge</mat-icon>
            @if (profileForm.get('name')?.hasError('required') && profileForm.get('name')?.touched) {
              <mat-error>El nombre del perfil es obligatorio.</mat-error>
            }
          </mat-form-field>

          <!-- Descripción -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Descripción / Utilidad Clínica</mat-label>
            <textarea matInput formControlName="description" rows="2" placeholder="Indicaciones diagnósticas o resumen del paquete"></textarea>
            <mat-icon matPrefix>description</mat-icon>
          </mat-form-field>

          <!-- Selector de Estudios Individuales Componentes -->
          <div class="section-title">
            <mat-icon>science</mat-icon>
            <span>Estudios Incluidos en este Perfil *</span>
          </div>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Seleccione los estudios que componen este paquete</mat-label>
            <mat-select formControlName="study_ids" multiple (selectionChange)="recalculateTotals()">
              @for (study of filteredStudies(); track study.id) {
                <mat-option [value]="study.id">
                  {{ study.name }} ({{ study.code }}) - Q{{ study.individual_price | number:'1.2-2' }}
                </mat-option>
              }
            </mat-select>
            <mat-icon matPrefix>list</mat-icon>
            @if (profileForm.get('study_ids')?.hasError('required') && profileForm.get('study_ids')?.touched) {
              <mat-error>Debe incluir al menos un estudio en el perfil.</mat-error>
            }
          </mat-form-field>

          <!-- Modalidad de Precios (Radio Group) -->
          <div class="pricing-card">
            <div class="section-title">
              <mat-icon>price_change</mat-icon>
              <span>Modalidad de Precio Comercial *</span>
            </div>

            <mat-radio-group formControlName="pricing_mode" class="pricing-radio-group" (change)="onPricingModeChange()">
              <mat-radio-button value="SPECIAL_PRICE" color="primary">
                <div class="radio-label-box">
                  <strong>Modalidad 1: Precio Especial de Paquete</strong>
                  <span>Se establece una tarifa fija comercial (independiente de la suma individual)</span>
                </div>
              </mat-radio-button>

              <mat-radio-button value="AUTO_SUM" color="primary">
                <div class="radio-label-box">
                  <strong>Modalidad 2: Suma Automática</strong>
                  <span>El precio se calcula sumando automáticamente los precios de sus estudios individuales</span>
                </div>
              </mat-radio-button>
            </mat-radio-group>

            <!-- Campo Precio Especial (si aplica) -->
            @if (profileForm.get('pricing_mode')?.value === 'SPECIAL_PRICE') {
              <div class="special-price-row">
                <mat-form-field appearance="outline" class="special-price-field">
                  <mat-label>Precio Especial del Perfil (Q) *</mat-label>
                  <input matInput type="number" min="0" step="0.01" formControlName="special_price" placeholder="0.00" (input)="recalculateTotals()" />
                  <span matPrefix class="prefix-q">Q&nbsp;</span>
                  @if (profileForm.get('special_price')?.hasError('required')) {
                    <mat-error>Ingrese el precio especial.</mat-error>
                  }
                </mat-form-field>
              </div>
            }

            <!-- Resumen Financiero en Vivo -->
            <div class="pricing-summary-box">
              <div class="summary-line">
                <span>Suma de precios individuales:</span>
                <strong>Q{{ sumOfIndividualPrices() | number:'1.2-2' }}</strong>
              </div>
              <div class="summary-line highlight">
                <span>Precio final a cobrar:</span>
                <strong class="final-price">Q{{ finalChargedPrice() | number:'1.2-2' }}</strong>
              </div>
              @if (savingsAmount() > 0) {
                <div class="savings-badge">
                  <mat-icon>savings</mat-icon>
                  <span>Ahorro para el paciente: Q{{ savingsAmount() | number:'1.2-2' }} ({{ savingsPercent() }}%)</span>
                </div>
              }
            </div>
          </div>
        </mat-dialog-content>

        <mat-dialog-actions align="end" class="dialog-actions">
          <button type="button" mat-button (click)="dialogRef.close(null)" [disabled]="isSaving()">
            Cancelar
          </button>
          <button type="submit" mat-flat-button color="primary" [disabled]="profileForm.invalid || isSaving()">
            @if (isSaving()) {
              <mat-progress-spinner diameter="18" mode="indeterminate" class="spinner"></mat-progress-spinner>
              <span>Guardando...</span>
            } @else {
              <ng-container>
                <mat-icon>save</mat-icon>
                <span>{{ isEditMode ? 'Actualizar Perfil' : 'Crear Perfil' }}</span>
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
      }
      .dialog-subtitle {
        font-size: 0.8rem;
        color: var(--biolab-text-muted);
        margin: 0.15rem 0 0;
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

      @media (max-width: 640px) {
        flex-direction: column;
        gap: 0.25rem;
      }
    }
    .col-6 { flex: 1 1 50%; }
    .full-width { width: 100%; }

    .section-title {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.85rem;
      font-weight: 700;
      color: #334155;
      margin: 0.5rem 0 0.75rem;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: #0284c7;
      }
    }

    .pricing-card {
      background-color: #f8fafc;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      padding: 1rem;
      margin-top: 0.5rem;

      .pricing-radio-group {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        margin-bottom: 1rem;

        .radio-label-box {
          display: flex;
          flex-direction: column;
          margin-left: 0.25rem;

          strong {
            font-size: 0.9rem;
            color: var(--biolab-text-main);
          }
          span {
            font-size: 0.775rem;
            color: var(--biolab-text-muted);
          }
        }
      }

      .special-price-row {
        margin-top: 0.5rem;
        .special-price-field {
          width: 240px;
        }
      }

      .pricing-summary-box {
        background-color: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 0.85rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;

        .summary-line {
          display: flex;
          justify-content: space-between;
          font-size: 0.875rem;
          color: var(--biolab-text-muted);

          &.highlight {
            font-size: 1rem;
            color: var(--biolab-text-main);
            border-top: 1px dashed var(--biolab-border);
            padding-top: 0.35rem;
            margin-top: 0.25rem;

            .final-price {
              color: #047857;
              font-size: 1.15rem;
            }
          }
        }

        .savings-badge {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          background-color: #d1fae5;
          color: #065f46;
          padding: 0.3rem 0.6rem;
          border-radius: 4px;
          font-size: 0.8rem;
          font-weight: 600;
          margin-top: 0.35rem;

          mat-icon {
            font-size: 16px;
            width: 16px;
            height: 16px;
          }
        }
      }
    }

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
export class ProfileFormDialogComponent implements OnInit {
  private fb = inject(FormBuilder);
  private studyService = inject(StudyService);
  readonly dialogRef = inject(MatDialogRef<ProfileFormDialogComponent>);
  readonly data: ProfileDialogData = inject(MAT_DIALOG_DATA) || {};

  readonly isEditMode = !!this.data.profile;
  readonly isSaving = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly allStudies = signal<Study[]>([]);
  readonly sumOfIndividualPrices = signal<number>(0);
  readonly finalChargedPrice = signal<number>(0);
  readonly savingsAmount = signal<number>(0);
  readonly savingsPercent = signal<number>(0);

  readonly profileForm: FormGroup = this.fb.group({
    code: [''],
    name: ['', [Validators.required, Validators.minLength(3)]],
    description: [''],
    allowed_gender: ['AMBOS', [Validators.required]],
    pricing_mode: ['SPECIAL_PRICE', [Validators.required]],
    special_price: [null],
    study_ids: [[], [Validators.required]]
  });

  readonly filteredStudies = computed(() => {
    const profileGender = this.profileForm.get('allowed_gender')?.value as AllowedGender;
    const list = this.allStudies();
    if (!profileGender || profileGender === 'AMBOS') {
      return list;
    }
    // Si el perfil es 'M', no permitir estudios exclusivos de 'F'
    // Si el perfil es 'F', no permitir estudios exclusivos de 'M'
    return list.filter(s => s.allowed_gender === 'AMBOS' || s.allowed_gender === profileGender);
  });

  async ngOnInit(): Promise<void> {
    const res = await this.studyService.getStudies({ activeOnly: true, limit: 200 });
    this.allStudies.set(res.data);

    if (this.isEditMode && this.data.profile) {
      const p = this.data.profile;
      const initialStudyIds = (p.studies || []).map(s => s.id);

      this.profileForm.patchValue({
        code: p.code,
        name: p.name,
        description: p.description || '',
        allowed_gender: p.allowed_gender,
        pricing_mode: p.pricing_mode,
        special_price: p.special_price,
        study_ids: initialStudyIds
      });
      this.recalculateTotals();
    } else {
      const nextCode = await this.studyService.getNextProfileCode();
      this.profileForm.patchValue({ code: nextCode });
    }

    this.onPricingModeChange();
  }

  onGenderChange(): void {
    // Al cambiar sexo del perfil, remover estudios incompatibles
    const gender = this.profileForm.get('allowed_gender')?.value;
    const selectedIds: string[] = this.profileForm.get('study_ids')?.value || [];
    const valid = this.allStudies().filter(s => s.allowed_gender === 'AMBOS' || s.allowed_gender === gender);
    const validIds = new Set(valid.map(s => s.id));

    const sanitized = selectedIds.filter(id => validIds.has(id));
    this.profileForm.patchValue({ study_ids: sanitized });
    this.recalculateTotals();
  }

  onPricingModeChange(): void {
    const mode = this.profileForm.get('pricing_mode')?.value;
    const specialCtrl = this.profileForm.get('special_price');
    if (mode === 'SPECIAL_PRICE') {
      specialCtrl?.setValidators([Validators.required, Validators.min(0)]);
    } else {
      specialCtrl?.clearValidators();
      specialCtrl?.setValue(null);
    }
    specialCtrl?.updateValueAndValidity();
    this.recalculateTotals();
  }

  recalculateTotals(): void {
    const selectedIds: string[] = this.profileForm.get('study_ids')?.value || [];
    const selectedStudies = this.allStudies().filter(s => selectedIds.includes(s.id));
    const sum = selectedStudies.reduce((acc, s) => acc + Number(s.individual_price || 0), 0);
    this.sumOfIndividualPrices.set(sum);

    const mode = this.profileForm.get('pricing_mode')?.value;
    if (mode === 'SPECIAL_PRICE') {
      const special = Number(this.profileForm.get('special_price')?.value || 0);
      this.finalChargedPrice.set(special);
      const savings = Math.max(0, sum - special);
      this.savingsAmount.set(savings);
      const percent = sum > 0 ? Math.round((savings / sum) * 100) : 0;
      this.savingsPercent.set(percent);
    } else {
      this.finalChargedPrice.set(sum);
      this.savingsAmount.set(0);
      this.savingsPercent.set(0);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const formVal = this.profileForm.value;
    const studyIds: string[] = formVal.study_ids || [];

    if (this.isEditMode && this.data.profile) {
      const result = await this.studyService.updateProfile(
        this.data.profile.id,
        {
          name: formVal.name,
          description: formVal.description,
          allowed_gender: formVal.allowed_gender,
          pricing_mode: formVal.pricing_mode,
          special_price: formVal.pricing_mode === 'SPECIAL_PRICE' ? formVal.special_price : null
        },
        studyIds
      );
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(true);
      } else {
        this.errorMessage.set(result.error || 'Error al actualizar el perfil.');
      }
    } else {
      const result = await this.studyService.createProfile(
        {
          code: formVal.code,
          name: formVal.name,
          description: formVal.description,
          allowed_gender: formVal.allowed_gender,
          pricing_mode: formVal.pricing_mode,
          special_price: formVal.pricing_mode === 'SPECIAL_PRICE' ? formVal.special_price : null
        },
        studyIds
      );
      this.isSaving.set(false);
      if (result.success) {
        this.dialogRef.close(true);
      } else {
        this.errorMessage.set(result.error || 'Error al crear el perfil.');
      }
    }
  }
}
