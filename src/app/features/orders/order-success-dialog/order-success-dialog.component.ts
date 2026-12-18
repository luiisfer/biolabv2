import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { Order } from '../../../core/models';
import { SupabaseService } from '../../../core/services/supabase.service';

export interface OrderSuccessDialogData {
  order: Order;
}

@Component({
  selector: 'app-order-success-dialog',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule
  ],
  template: `
    <div class="success-dialog-wrapper">
      <div class="icon-circle">
        <mat-icon>check_circle</mat-icon>
      </div>

      <h2 mat-dialog-title class="dialog-title">¡Orden Clínica Registrada!</h2>
      <p class="dialog-subtitle">Los estudios han sido enviados a la cola de trabajo de laboratorio.</p>

      <div class="order-summary-box">
        <div class="summary-item">
          <span class="label">Número de Orden:</span>
          <strong class="order-num">{{ data.order.order_number }}</strong>
        </div>
        <div class="summary-item">
          <span class="label">Paciente:</span>
          <strong>{{ data.order.patient?.last_names }}, {{ data.order.patient?.first_names }}</strong>
        </div>
        <mat-divider></mat-divider>
        <div class="summary-row">
          <div>
            <span class="label">Análisis a Trabajar</span>
            <span class="val">{{ data.order.tests?.length || 0 }} pruebas</span>
          </div>
          <div>
            <span class="label">Estado Clínico</span>
            <span class="val blue">{{ data.order.test_status || 'PENDIENTE' }}</span>
          </div>
        </div>
      </div>

      <div class="action-buttons-group">
        <button mat-flat-button color="primary" class="btn-action" [routerLink]="['/orders', data.order.id]" (click)="dialogRef.close('view')">
          <mat-icon>visibility</mat-icon> Ver Ficha de la Orden Clínica
        </button>

        <button mat-stroked-button color="primary" class="btn-action" routerLink="/results" (click)="dialogRef.close('results')">
          <mat-icon>biotech</mat-icon> Ir a Captura de Resultados
        </button>

        @if (canAccessBilling()) {
          <button
            mat-stroked-button
            class="btn-action billing-btn"
            [routerLink]="['/receivables']"
            [queryParams]="{ search: data.order.order_number }"
            (click)="dialogRef.close('billing')">
            <mat-icon>request_quote</mat-icon> Ir a Cuentas por Cobrar (Registrar Pago)
          </button>
        }

        <button mat-button class="btn-action close-btn" (click)="dialogRef.close('new')">
          <span>Registrar Otra Orden Clínica</span>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .success-dialog-wrapper {
      padding: 1.5rem 1.25rem 1rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;

      .icon-circle {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        background-color: #dcfce7;
        color: #15803d;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 0.75rem;

        mat-icon {
          font-size: 40px;
          width: 40px;
          height: 40px;
        }
      }

      .dialog-title {
        font-size: 1.35rem;
        font-weight: 700;
        margin: 0 0 0.25rem;
        color: var(--biolab-text-main);
      }
      .dialog-subtitle {
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
        margin: 0 0 1.25rem;
      }
    }

    .order-summary-box {
      width: 100%;
      background-color: #f8fafc;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      padding: 1rem;
      margin-bottom: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;

      .summary-item {
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.25rem 0.5rem;
        font-size: 0.875rem;

        .label { color: var(--biolab-text-muted); }
        .order-num { color: #0284c7; font-family: monospace; font-size: 1rem; }
      }

      .summary-row {
        display: flex;
        justify-content: space-around;
        padding-top: 0.25rem;

        div {
          display: flex;
          flex-direction: column;
          align-items: center;

          .label {
            font-size: 0.7rem;
            color: var(--biolab-text-muted);
            text-transform: uppercase;
            font-weight: 600;
          }
          .val {
            font-size: 1rem;
            font-weight: 700;
            color: var(--biolab-text-main);

            &.blue { color: #0284c7; }
          }
        }
      }
    }

    .action-buttons-group {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      width: 100%;

      .btn-action {
        width: 100%;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        font-weight: 600;
      }

      .billing-btn {
        color: #047857;
        border-color: #a7f3d0;
      }

      .close-btn {
        color: var(--biolab-text-muted);
      }
    }
  `]
})
export class OrderSuccessDialogComponent {
  readonly dialogRef = inject(MatDialogRef<OrderSuccessDialogComponent>);
  readonly data: OrderSuccessDialogData = inject(MAT_DIALOG_DATA);
  private supabase = inject(SupabaseService);

  readonly canAccessBilling = computed(() => {
    const role = this.supabase.currentRole();
    return role === 'ADMIN' || role === 'RECEPCIONISTA';
  });
}
