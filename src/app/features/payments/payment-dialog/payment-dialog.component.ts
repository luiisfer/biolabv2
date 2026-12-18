import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { PaymentService } from '../../../core/services/payment.service';
import { OrderService } from '../../../core/services/order.service';
import { PdfService } from '../../../core/services/pdf.service';
import { Order, PaymentMethod, Payment } from '../../../core/models';

export interface PaymentDialogData {
  orderId?: string;
  order?: Order;
}

@Component({
  selector: 'app-payment-dialog',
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
    MatDividerModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="payment-dialog-container">
      <div class="dialog-header">
        <div class="title-with-icon">
          <mat-icon color="primary">point_of_sale</mat-icon>
          <h2>Registrar Pago o Abono de Orden</h2>
        </div>
        <button mat-icon-button mat-dialog-close>
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div class="dialog-content">
        <!-- 1. Búsqueda de Orden si no vino preseleccionada -->
        @if (!selectedOrder()) {
          <div class="order-search-box">
            <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
              <mat-label>Buscar orden con saldo pendiente</mat-label>
              <input matInput [formControl]="orderSearchControl" placeholder="Ej. ORD-0001, Carlos..." />
              <mat-icon matPrefix>search</mat-icon>
            </mat-form-field>

            @if (isSearchingOrders()) {
              <div class="searching-indicator">
                <mat-progress-spinner diameter="20" mode="indeterminate"></mat-progress-spinner>
                <span>Buscando órdenes pendientes...</span>
              </div>
            }

            @if (pendingOrdersList().length > 0) {
              <div class="orders-results-list">
                @for (ord of pendingOrdersList(); track ord.id) {
                  <div class="order-result-card" (click)="selectOrder(ord)">
                    <div class="ord-info">
                      <strong class="ord-number">{{ ord.order_number }}</strong>
                      <span class="ord-patient">{{ ord.patient?.last_names }}, {{ ord.patient?.first_names }}</span>
                      <span class="ord-date">{{ ord.created_at | date:'dd/MM/yyyy' }}</span>
                    </div>
                    <div class="ord-financial">
                      <span class="ord-total">Total: Q{{ ord.total | number:'1.2-2' }}</span>
                      <span class="ord-debt">Saldo: Q{{ ord.balance_due | number:'1.2-2' }}</span>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }

        <!-- 2. Ficha de la Orden Seleccionada -->
        @if (selectedOrder()) {
          <div class="selected-order-summary">
            <div class="summary-top">
              <div>
                <span class="summary-tag">ORDEN SELECCIONADA</span>
                <h3 class="order-title">{{ selectedOrder()!.order_number }}</h3>
                <span class="patient-title">
                  {{ selectedOrder()!.patient?.last_names }}, {{ selectedOrder()!.patient?.first_names }}
                  ({{ selectedOrder()!.patient?.code }})
                </span>
              </div>
              @if (!data.order) {
                <button mat-button color="warn" (click)="clearSelectedOrder()" class="btn-change-order">
                  <mat-icon>swap_horiz</mat-icon> Cambiar
                </button>
              }
            </div>

            <div class="financial-balance-strip">
              <div class="strip-item">
                <span class="strip-label">Total Orden</span>
                <span class="strip-value">Q{{ selectedOrder()!.total | number:'1.2-2' }}</span>
              </div>
              <div class="strip-item">
                <span class="strip-label">Abonado</span>
                <span class="strip-value text-green">Q{{ selectedOrder()!.amount_paid | number:'1.2-2' }}</span>
              </div>
              <div class="strip-item">
                <span class="strip-label">Saldo Pendiente</span>
                <span class="strip-value text-red">Q{{ selectedOrder()!.balance_due | number:'1.2-2' }}</span>
              </div>
            </div>
          </div>

          <!-- 3. Formulario de Cobro -->
          <form [formGroup]="paymentForm" class="payment-form-fields" (ngSubmit)="submitPayment()">
            <!-- Accesos rápidos de monto -->
            <div class="quick-amount-buttons">
              <span class="quick-label">Atajos:</span>
              <button type="button" mat-stroked-button (click)="setPayAmount(selectedOrder()!.balance_due)">
                Pagar Todo (Q{{ selectedOrder()!.balance_due | number:'1.2-2' }})
              </button>
              @if (selectedOrder()!.balance_due > 10) {
                <button type="button" mat-stroked-button (click)="setPayAmount(selectedOrder()!.balance_due / 2)">
                  Abonar 50% (Q{{ (selectedOrder()!.balance_due / 2) | number:'1.2-2' }})
                </button>
              }
            </div>

            <!-- Campo Monto -->
            <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
              <mat-label>Monto a Cobrar</mat-label>
              <input matInput type="number" formControlName="amount" min="0.01" [max]="selectedOrder()!.balance_due" step="0.01" />
              <span matTextPrefix style="padding-left: 12px; padding-right: 4px; font-weight: 600;">Q</span>
              @if (paymentForm.get('amount')?.hasError('max')) {
                <mat-error>El monto no puede exceder el saldo pendiente de Q{{ selectedOrder()!.balance_due | number:'1.2-2' }}</mat-error>
              }
              @if (paymentForm.get('amount')?.hasError('min') || paymentForm.get('amount')?.hasError('required')) {
                <mat-error>Ingrese un monto válido mayor a cero</mat-error>
              }
            </mat-form-field>

            <!-- Método de Pago y Referencia -->
            <div class="fields-row">
              <mat-form-field appearance="outline" class="half-width" subscriptSizing="dynamic">
                <mat-label>Método de Pago</mat-label>
                <mat-select formControlName="payment_method">
                  <mat-option value="EFECTIVO">Efectivo</mat-option>
                  <mat-option value="TRANSFERENCIA">Transferencia Bancaria</mat-option>
                  <mat-option value="TARJETA">Tarjeta de Débito / Crédito</mat-option>
                  <mat-option value="OTROS">Otro Medio</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field appearance="outline" class="half-width" subscriptSizing="dynamic">
                <mat-label>No. Referencia / Autorización</mat-label>
                <input matInput formControlName="reference_code" placeholder="Ej. Depósito 456789..." />
              </mat-form-field>
            </div>

            <!-- Observaciones -->
            <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
              <mat-label>Notas u Observaciones del Pago</mat-label>
              <input matInput formControlName="notes" placeholder="Ej. Pago en caja central..." />
            </mat-form-field>

            <!-- Desglose automático según método de pago -->
            @if (isCardPayment()) {
              <div class="card-breakdown-box">
                <div class="cb-row">
                  <span>Monto aplicado a la orden:</span>
                  <span>Q{{ baseAmount() | number:'1.2-2' }}</span>
                </div>
                <div class="cb-row text-green">
                  <span>Descuento con Tarjeta (5%):</span>
                  <span>-Q{{ cardDiscount() | number:'1.2-2' }}</span>
                </div>
                <div class="cb-row text-red">
                  <span>IVA (12%):</span>
                  <span>-Q{{ cardIva() | number:'1.2-2' }}</span>
                </div>
                <div class="cb-row cb-total">
                  <span>Total neto a recibir (Tarjeta):</span>
                  <strong>Q{{ cardTotal() | number:'1.2-2' }}</strong>
                </div>
              </div>
            } @else if (isCashOrTransfer() && baseAmount() > 0) {
              <div class="iva-included-box">
                <div class="cb-row">
                  <span>Base imponible (sin IVA):</span>
                  <span>Q{{ subtotalWithoutIva() | number:'1.2-2' }}</span>
                </div>
                <div class="cb-row">
                  <span>IVA incluido (12%):</span>
                  <span>Q{{ includedIva() | number:'1.2-2' }}</span>
                </div>
                <div class="cb-row cb-total">
                  <span>Total a cobrar (IVA incluido):</span>
                  <strong>Q{{ baseAmount() | number:'1.2-2' }}</strong>
                </div>
              </div>
            }

            <!-- Saldo posterior proyectado -->
            <div class="projected-balance-box">
              <span>Saldo restante después de este abono:</span>
              <strong [ngClass]="projectedBalance() > 0 ? 'text-amber' : 'text-green'">
                Q{{ projectedBalance() | number:'1.2-2' }}
              </strong>
            </div>

            <div class="form-actions">
              <button mat-button type="button" mat-dialog-close [disabled]="isSubmitting()">
                Cancelar
              </button>
              <button mat-flat-button color="primary" type="submit" [disabled]="paymentForm.invalid || isSubmitting() || (paymentForm.get('amount')?.value ?? 0) <= 0" class="btn-confirm-pay">
                @if (isSubmitting()) {
                  <mat-progress-spinner diameter="18" mode="indeterminate"></mat-progress-spinner>
                  <span>Procesando cobro...</span>
                } @else {
                  <span>Confirmar Cobro de Q{{ paymentForm.get('amount')?.value | number:'1.2-2' }}</span>
                }
              </button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
  styles: [`
    .payment-dialog-container {
      padding: 1rem 1.25rem;
      min-width: 500px;
      max-width: 580px;
      max-height: 92vh;
      overflow-y: auto;
      box-sizing: border-box;

      @media (max-width: 640px) {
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
        gap: 0.65rem;

        h2 {
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--biolab-text-main);
          margin: 0;
        }
      }
    }

    .order-search-box {
      margin-bottom: 1rem;

      .searching-indicator {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-top: 0.5rem;
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
      }

      .orders-results-list {
        margin-top: 0.75rem;
        max-height: 240px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        border: 1px solid var(--biolab-border);
        border-radius: 8px;
        padding: 0.5rem;

        .order-result-card {
          padding: 0.75rem;
          border-radius: 6px;
          background: #f8fafc;
          display: flex;
          justify-content: space-between;
          align-items: center;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            background: #e0f2fe;
          }

          .ord-info {
            display: flex;
            flex-direction: column;
            .ord-number {
              color: #0284c7;
              font-family: monospace;
              font-size: 0.95rem;
            }
            .ord-patient {
              font-size: 0.85rem;
              font-weight: 600;
              color: var(--biolab-text-main);
            }
            .ord-date {
              font-size: 0.75rem;
              color: var(--biolab-text-muted);
            }
          }

          .ord-financial {
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            .ord-total {
              font-size: 0.75rem;
              color: var(--biolab-text-muted);
            }
            .ord-debt {
              font-size: 0.95rem;
              font-weight: 700;
              color: #dc2626;
            }
          }
        }
      }
    }

    .selected-order-summary {
      background: #f8fafc;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      padding: 1rem;
      margin-bottom: 1.25rem;

      .summary-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;

        .summary-tag {
          font-size: 0.65rem;
          font-weight: 700;
          color: #0284c7;
          letter-spacing: 0.5px;
        }

        .order-title {
          font-size: 1.15rem;
          font-weight: 700;
          color: var(--biolab-text-main);
          margin: 0.1rem 0;
          font-family: monospace;
        }

        .patient-title {
          font-size: 0.85rem;
          color: var(--biolab-text-muted);
        }
      }

      .financial-balance-strip {
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.5rem;
        background: #ffffff;
        border: 1px solid var(--biolab-border);
        border-radius: 6px;
        padding: 0.65rem 1rem;
        margin-top: 0.85rem;

        .strip-item {
          display: flex;
          flex-direction: column;

          .strip-label {
            font-size: 0.7rem;
            text-transform: uppercase;
            font-weight: 600;
            color: var(--biolab-text-muted);
          }
          .strip-value {
            font-size: 1rem;
            font-weight: 700;
            color: var(--biolab-text-main);
          }
        }
      }
    }

    .payment-form-fields {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;

      .quick-amount-buttons {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-bottom: 0.25rem;

        .quick-label {
          font-size: 0.75rem;
          color: var(--biolab-text-muted);
          font-weight: 600;
        }

        button {
          font-size: 0.775rem;
          height: 32px;
          line-height: 32px;
          padding: 0 0.65rem;
        }
      }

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

      .card-breakdown-box,
      .iva-included-box {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        padding: 0.75rem 0.9rem;
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: 8px;
        font-size: 0.84rem;
        color: #1e293b;
        margin-bottom: 0.5rem;

        .cb-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .cb-total {
          margin-top: 0.25rem;
          padding-top: 0.4rem;
          border-top: 1px dashed #fcd34d;
          font-size: 0.94rem;
          color: #0f172a;
        }
      }

      .iva-included-box {
        background: #f0f9ff;
        border-color: #bae6fd;

        .cb-total {
          border-top-color: #7dd3fc;
        }
      }

      .projected-balance-box {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.65rem 0.85rem;
        background: #f1f5f9;
        border-radius: 6px;
        font-size: 0.85rem;
        color: var(--biolab-text-main);
      }

      .form-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-top: 1rem;

        @media (max-width: 540px) {
          button {
            flex: 1 1 auto;
            justify-content: center;
          }
        }

        .btn-confirm-pay {
          height: 44px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          background-color: #0284c7 !important;
          color: #ffffff !important;

          span, mat-icon {
            color: #ffffff !important;
          }
        }
      }
    }

    .text-green { color: #16a34a; }
    .text-red { color: #dc2626; }
    .text-amber { color: #d97706; }
  `]
})
export class PaymentDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<PaymentDialogComponent>);
  readonly data: PaymentDialogData = inject(MAT_DIALOG_DATA) || {};

  private paymentService = inject(PaymentService);
  private orderService = inject(OrderService);
  private pdfService = inject(PdfService);
  private snackBar = inject(MatSnackBar);

  readonly selectedOrder = signal<Order | null>(null);
  readonly pendingOrdersList = signal<Order[]>([]);
  readonly isSearchingOrders = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);

  readonly orderSearchControl = new FormControl('');

  readonly paymentForm = new FormGroup({
    amount: new FormControl<number>(0, [Validators.required, Validators.min(0.01)]),
    payment_method: new FormControl<PaymentMethod>('EFECTIVO', [Validators.required]),
    reference_code: new FormControl(''),
    notes: new FormControl('')
  });

  isCardPayment(): boolean {
    return this.paymentForm.get('payment_method')?.value === 'TARJETA';
  }

  isCashOrTransfer(): boolean {
    const method = this.paymentForm.get('payment_method')?.value;
    return method === 'EFECTIVO' || method === 'TRANSFERENCIA';
  }

  baseAmount(): number {
    return Number(this.paymentForm.get('amount')?.value || 0);
  }

  subtotalWithoutIva(): number {
    return Math.round((this.baseAmount() / 1.12) * 100) / 100;
  }

  includedIva(): number {
    return Math.round((this.baseAmount() - this.subtotalWithoutIva()) * 100) / 100;
  }

  cardDiscount(): number {
    return Math.round(this.baseAmount() * 0.05 * 100) / 100;
  }

  cardIva(): number {
    return Math.round(this.baseAmount() * 0.12 * 100) / 100;
  }

  cardTotal(): number {
    return Math.max(0, Math.round((this.baseAmount() - this.cardDiscount() - this.cardIva()) * 100) / 100);
  }

  get projectedBalance(): () => number {
    return () => {
      if (!this.selectedOrder()) return 0;
      const currentDebt = Number(this.selectedOrder()!.balance_due || 0);
      const paying = Number(this.paymentForm.get('amount')?.value || 0);
      return Math.max(0, currentDebt - paying);
    };
  }

  async ngOnInit(): Promise<void> {
    if (this.data.order) {
      this.selectOrder(this.data.order);
    } else if (this.data.orderId) {
      const ord = await this.orderService.getOrderById(this.data.orderId);
      if (ord) this.selectOrder(ord);
    } else {
      // Cargar lista inicial de órdenes con saldo pendiente
      this.searchPendingOrders('');
      this.orderSearchControl.valueChanges
        .pipe(debounceTime(300), distinctUntilChanged())
        .subscribe(val => this.searchPendingOrders(val || ''));
    }
  }

  async searchPendingOrders(term: string): Promise<void> {
    this.isSearchingOrders.set(true);
    try {
      const res = await this.paymentService.getPendingReceivables({
        search: term,
        limit: 8
      });
      this.pendingOrdersList.set(res.data);
    } finally {
      this.isSearchingOrders.set(false);
    }
  }

  selectOrder(order: Order): void {
    this.selectedOrder.set(order);
    const balance = Number(order.balance_due || 0);
    this.paymentForm.get('amount')?.setValue(balance);
    this.paymentForm.get('amount')?.setValidators([
      Validators.required,
      Validators.min(0.01),
      Validators.max(balance)
    ]);
    this.paymentForm.get('amount')?.updateValueAndValidity();
  }

  clearSelectedOrder(): void {
    this.selectedOrder.set(null);
    this.paymentForm.reset({
      amount: 0,
      payment_method: 'EFECTIVO',
      reference_code: '',
      notes: ''
    });
  }

  setPayAmount(amount: number): void {
    const rounded = Math.round(amount * 100) / 100;
    this.paymentForm.get('amount')?.setValue(rounded);
    this.paymentForm.get('amount')?.markAsDirty();
  }

  async submitPayment(): Promise<void> {
    if (this.paymentForm.invalid || !this.selectedOrder()) return;

    const ord = this.selectedOrder()!;
    const amount = Number(this.paymentForm.value.amount);

    if (amount <= 0 || amount > ord.balance_due) {
      this.snackBar.open('El monto ingresado es inválido para el saldo pendiente.', 'Cerrar', { duration: 3000 });
      return;
    }

    this.isSubmitting.set(true);
    try {
      const method = this.paymentForm.value.payment_method as PaymentMethod;
      let finalNotes = this.paymentForm.value.notes?.trim() || '';
      if (method === 'TARJETA') {
        const cardTag = `[Tarjeta: Desc. 5% -Q${this.cardDiscount().toFixed(2)}, IVA 12% -Q${this.cardIva().toFixed(2)}, Total Neto Q${this.cardTotal().toFixed(2)}]`;
        finalNotes = finalNotes ? `${finalNotes} | ${cardTag}` : cardTag;
      }

      const res = await this.paymentService.registerPayment({
        order_id: ord.id,
        amount,
        payment_method: method,
        reference_code: this.paymentForm.value.reference_code || undefined,
        notes: finalNotes || undefined
      });

      if (!res.success) {
        this.snackBar.open('Error al registrar cobro: ' + res.error, 'Cerrar', { duration: 4000 });
        return;
      }

      this.snackBar.open(`¡Pago de Q${amount.toFixed(2)} registrado exitosamente!`, 'OK', { duration: 3500 });
      this.dialogRef.close({ success: true, payment: res.data, orderId: ord.id });
    } catch (err: any) {
      this.snackBar.open('Fallo inesperado registrando el cobro: ' + err.message, 'Cerrar', { duration: 4000 });
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
