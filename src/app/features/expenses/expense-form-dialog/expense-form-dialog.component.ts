import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ExpenseService } from '../../../core/services/expense.service';
import { Expense, ExpenseCategory } from '../../../core/models';

export interface ExpenseFormDialogData {
  expense?: Expense;
}

@Component({
  selector: 'app-expense-form-dialog',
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
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="expense-dialog-container">
      <div class="dialog-header">
        <div class="title-with-icon">
          <mat-icon color="primary">{{ isEditMode() ? 'edit' : 'add_circle' }}</mat-icon>
          <h2>{{ isEditMode() ? 'Editar Gasto Operativo' : 'Registrar Gasto Operativo' }}</h2>
        </div>
        <button mat-icon-button mat-dialog-close>
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <form [formGroup]="expenseForm" (ngSubmit)="submitForm()" class="expense-form">
        <!-- Descripción -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Descripción del Gasto</mat-label>
          <input matInput formControlName="description" placeholder="Ej. Adquisición de reactivos hematológicos..." />
          @if (expenseForm.get('description')?.hasError('required')) {
            <mat-error>La descripción es requerida</mat-error>
          }
        </mat-form-field>

        <!-- Categoría y Monto -->
        <div class="fields-row">
          <mat-form-field appearance="outline" class="half-width">
            <mat-label>Categoría</mat-label>
            <mat-select formControlName="category">
              <mat-option value="REACTIVOS">Reactivos</mat-option>
              <mat-option value="MATERIAL_MEDICO">Material Médico</mat-option>
              <mat-option value="MANTENIMIENTO">Mantenimiento y Calibración</mat-option>
              <mat-option value="ALQUILER">Alquiler de Instalaciones</mat-option>
              <mat-option value="SERVICIOS_BASICOS">Servicios Básicos (Luz, Agua, Red)</mat-option>
              <mat-option value="SALARIOS">Nómina / Salarios</mat-option>
              <mat-option value="OTROS">Otros Gastos Operativos</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="half-width">
            <mat-label>Monto del Gasto</mat-label>
            <input matInput type="number" formControlName="amount" min="0.01" step="0.01" placeholder="0.00" />
            <span matPrefix>Q</span>
            @if (expenseForm.get('amount')?.hasError('required') || expenseForm.get('amount')?.hasError('min')) {
              <mat-error>Ingrese un monto mayor a cero</mat-error>
            }
          </mat-form-field>
        </div>

        <!-- Fecha del gasto -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Fecha del Desembolso</mat-label>
          <input matInput type="date" formControlName="expense_date" />
          @if (expenseForm.get('expense_date')?.hasError('required')) {
            <mat-error>La fecha es obligatoria</mat-error>
          }
        </mat-form-field>

        <!-- Observaciones / Factura / Proveedor -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Proveedor, Factura u Observaciones</mat-label>
          <textarea matInput formControlName="notes" rows="2" placeholder="Detalles de factura, proveedor, orden de compra..."></textarea>
        </mat-form-field>

        <!-- Acciones -->
        <div class="dialog-actions">
          <button mat-button type="button" mat-dialog-close [disabled]="isSubmitting()">
            Cancelar
          </button>
          <button mat-flat-button color="primary" type="submit" [disabled]="expenseForm.invalid || isSubmitting()" class="btn-save">
            @if (isSubmitting()) {
              <mat-progress-spinner diameter="18" mode="indeterminate"></mat-progress-spinner>
              <span>Guardando...</span>
            } @else {
              <span>{{ isEditMode() ? 'Actualizar Gasto' : 'Guardar Gasto' }}</span>
            }
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .expense-dialog-container {
      padding: 1.5rem;
      min-width: 480px;

      @media (max-width: 600px) {
        min-width: 0;
        width: 100%;
        padding: 1rem;
      }
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;

      .title-with-icon {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        h2 {
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--biolab-text-main);
          margin: 0;
        }
      }
    }

    .expense-form {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;

      .fields-row {
        display: flex;
        gap: 0.75rem;

        @media (max-width: 540px) {
          flex-direction: column;
          gap: 0.5rem;
        }
      }

      .full-width { width: 100%; }
      .half-width { flex: 1; }

      .dialog-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        margin-top: 1rem;

        .btn-save {
          height: 42px;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-weight: 600;
        }
      }
    }
  `]
})
export class ExpenseFormDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<ExpenseFormDialogComponent>);
  readonly data: ExpenseFormDialogData = inject(MAT_DIALOG_DATA) || {};

  private expenseService = inject(ExpenseService);
  private snackBar = inject(MatSnackBar);

  readonly isEditMode = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);

  readonly expenseForm = new FormGroup({
    description: new FormControl('', [Validators.required, Validators.minLength(3)]),
    category: new FormControl<ExpenseCategory>('REACTIVOS', [Validators.required]),
    amount: new FormControl<number>(0, [Validators.required, Validators.min(0.01)]),
    expense_date: new FormControl(new Date().toISOString().split('T')[0], [Validators.required]),
    notes: new FormControl('')
  });

  ngOnInit(): void {
    if (this.data.expense) {
      this.isEditMode.set(true);
      const e = this.data.expense;
      this.expenseForm.patchValue({
        description: e.description,
        category: e.category,
        amount: Number(e.amount),
        expense_date: e.expense_date,
        notes: e.notes || ''
      });
    }
  }

  async submitForm(): Promise<void> {
    if (this.expenseForm.invalid) return;

    this.isSubmitting.set(true);
    const formVal = this.expenseForm.value;

    try {
      if (this.isEditMode() && this.data.expense) {
        const res = await this.expenseService.updateExpense(this.data.expense.id, {
          description: formVal.description!,
          category: formVal.category as ExpenseCategory,
          amount: Number(formVal.amount),
          expense_date: formVal.expense_date!,
          notes: formVal.notes || undefined
        });

        if (!res.success) {
          this.snackBar.open('Error al actualizar gasto: ' + res.error, 'Cerrar', { duration: 4000 });
          return;
        }

        this.snackBar.open('Gasto actualizado con éxito.', 'OK', { duration: 3000 });
        this.dialogRef.close({ success: true, expense: res.data });
      } else {
        const res = await this.expenseService.createExpense({
          description: formVal.description!,
          category: formVal.category as ExpenseCategory,
          amount: Number(formVal.amount),
          expense_date: formVal.expense_date!,
          notes: formVal.notes || undefined
        });

        if (!res.success) {
          this.snackBar.open('Error al registrar gasto: ' + res.error, 'Cerrar', { duration: 4000 });
          return;
        }

        this.snackBar.open('Gasto registrado exitosamente.', 'OK', { duration: 3000 });
        this.dialogRef.close({ success: true, expense: res.data });
      }
    } catch (err: any) {
      this.snackBar.open('Error inesperado: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
