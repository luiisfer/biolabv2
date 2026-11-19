import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { Order } from '../../../core/models';
import { PdfService } from '../../../core/services/pdf.service';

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

      <h2 mat-dialog-title class="dialog-title">¡Orden Registrada con Éxito!</h2>
      <p class="dialog-subtitle">La orden clínica ha sido generada y los estudios han sido programados.</p>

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
            <span class="label">Total Orden</span>
            <span class="val">Q{{ data.order.total | number:'1.2-2' }}</span>
          </div>
          <div>
            <span class="label">Abonado</span>
            <span class="val green">Q{{ data.order.amount_paid | number:'1.2-2' }}</span>
          </div>
          <div>
            <span class="label">Saldo Pendiente</span>
            <span class="val" [ngClass]="data.order.balance_due > 0 ? 'red' : 'green'">
              Q{{ data.order.balance_due | number:'1.2-2' }}
            </span>
          </div>
        </div>
      </div>

      <div class="action-buttons-group">
        <button mat-flat-button color="primary" class="btn-action" (click)="downloadPdf()">
          <mat-icon>download</mat-icon> Descargar Comprobante PDF
        </button>

        <button mat-stroked-button color="primary" class="btn-action" (click)="printPdf()">
          <mat-icon>print</mat-icon> Imprimir Comprobante
        </button>

        <button mat-button class="btn-action" [routerLink]="['/orders', data.order.id]" (click)="dialogRef.close('view')">
          <mat-icon>visibility</mat-icon> Ver Ficha de la Orden
        </button>

        <button mat-button class="btn-action close-btn" (click)="dialogRef.close('new')">
          <span>Crear Otra Orden</span>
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
        font-size: 0.875rem;

        .label {
          color: var(--biolab-text-muted);
        }
        .order-num {
          color: #0284c7;
          font-family: monospace;
          font-size: 1rem;
        }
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

            &.green { color: #047857; }
            &.red { color: #b91c1c; }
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

      .close-btn {
        color: var(--biolab-text-muted);
      }
    }
  `]
})
export class OrderSuccessDialogComponent {
  readonly dialogRef = inject(MatDialogRef<OrderSuccessDialogComponent>);
  readonly data: OrderSuccessDialogData = inject(MAT_DIALOG_DATA);
  private pdfService = inject(PdfService);

  async downloadPdf(): Promise<void> {
    const doc = await this.pdfService.generateOrderReceiptPdf(this.data.order);
    doc.save(`Comprobante_${this.data.order.order_number}.pdf`);
  }

  async printPdf(): Promise<void> {
    const doc = await this.pdfService.generateOrderReceiptPdf(this.data.order);
    const blobUrl = doc.output('bloburl');
    window.open(blobUrl, '_blank');
  }
}
