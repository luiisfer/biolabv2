import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { EmailService } from '../../../core/services/email.service';

export interface SendEmailDialogData {
  orderId: string;
  orderNumber: string;
  patientId?: string;
  patientName: string;
  patientEmail?: string;
}

@Component({
  selector: 'app-send-email-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="email-dialog">
      <div class="dialog-header">
        <div class="header-title">
          <div class="header-icon">
            <mat-icon>forward_to_inbox</mat-icon>
          </div>
          <div>
            <h2>Enviar Informe Clínico por Correo</h2>
            <p class="subtitle">Orden <strong>{{ data.orderNumber }}</strong> • {{ data.patientName }}</p>
          </div>
        </div>
        <button mat-icon-button (click)="close()" [disabled]="isSending()" aria-label="Cerrar">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-dialog-content class="dialog-body">
        <div class="attachment-banner">
          <mat-icon class="pdf-icon">picture_as_pdf</mat-icon>
          <div class="att-info">
            <span class="att-name">Informe_Clinico_{{ data.orderNumber }}.pdf</span>
            <span class="att-desc">Se generará y adjuntará automáticamente con logo, valores de referencia y firma</span>
          </div>
        </div>

        <form [formGroup]="form" class="email-form">
          <div class="field-block">
            <label class="explicit-label">Correo Electrónico del Destinatario *</label>
            <mat-form-field appearance="outline" class="w-full">
              <mat-icon matPrefix>mail_outline</mat-icon>
              <input
                matInput
                type="email"
                formControlName="to"
                placeholder="ejemplo@gmail.com"
                autocomplete="email" />
              @if (form.get('to')?.hasError('required') && form.get('to')?.touched) {
                <mat-error>Ingrese el correo electrónico del destinatario</mat-error>
              } @else if (form.get('to')?.hasError('email') && form.get('to')?.touched) {
                <mat-error>Ingrese una dirección de correo válida</mat-error>
              }
            </mat-form-field>
          </div>

          @if (data.patientId) {
            <div class="save-email-check">
              <mat-checkbox formControlName="saveEmailToPatient" color="primary">
                Guardar este correo en el expediente del paciente
              </mat-checkbox>
            </div>
          }

          <div class="field-block">
            <label class="explicit-label">Asunto del Correo *</label>
            <mat-form-field appearance="outline" class="w-full">
              <input matInput formControlName="subject" placeholder="Asunto del mensaje" />
            </mat-form-field>
          </div>

          <div class="field-block">
            <label class="explicit-label">Mensaje *</label>
            <mat-form-field appearance="outline" class="w-full">
              <textarea
                matInput
                rows="4"
                formControlName="message"
                placeholder="Escriba un mensaje para el paciente o médico..."></textarea>
            </mat-form-field>
          </div>
        </form>

        @if (configWarning()) {
          <div class="warning-box">
            <mat-icon>info</mat-icon>
            <div class="warn-text">
              <strong>Envío directo Gmail pendiente de activar:</strong>
              <span>{{ configWarning() }}</span>
              <button mat-stroked-button color="primary" class="btn-gmail-web" (click)="openInGmailWeb()">
                <span class="btn-inline"><mat-icon>open_in_new</mat-icon> Descargar PDF y abrir en Gmail Web</span>
              </button>
            </div>
          </div>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end" class="dialog-footer">
        <button mat-stroked-button (click)="close()" [disabled]="isSending()">
          Cancelar
        </button>
        <button
          mat-flat-button
          color="primary"
          class="btn-send"
          [disabled]="form.invalid || isSending()"
          (click)="sendEmail()">
          @if (isSending()) {
            <span class="btn-inline">
              <mat-spinner diameter="18"></mat-spinner>
              <span>Enviando PDF...</span>
            </span>
          } @else {
            <span class="btn-inline">
              <mat-icon>send</mat-icon>
              <span>Enviar Informe PDF</span>
            </span>
          }
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .email-dialog {
      display: flex;
      flex-direction: column;
    }

    .dialog-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px 12px;
      border-bottom: 1px solid #e2e8f0;
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .header-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #e0f2fe;
      color: #0284c7;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .header-title h2 {
      margin: 0;
      font-size: 1.08rem;
      font-weight: 700;
      color: #0f172a;
    }

    .subtitle {
      margin: 2px 0 0;
      font-size: 0.82rem;
      color: #64748b;
    }

    .dialog-body {
      padding: 16px 20px !important;
      max-height: 72vh;
    }

    .attachment-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 14px;
      margin-bottom: 16px;
    }

    .pdf-icon {
      color: #dc2626;
      font-size: 28px;
      width: 28px;
      height: 28px;
      flex-shrink: 0;
    }

    .att-info {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .att-name {
      font-weight: 700;
      font-size: 0.86rem;
      color: #0f172a;
      word-break: break-all;
    }

    .att-desc {
      font-size: 0.76rem;
      color: #64748b;
    }

    .email-form {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .field-block {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .explicit-label {
      font-size: 0.82rem;
      font-weight: 600;
      color: #334155;
    }

    .w-full {
      width: 100%;
    }

    .save-email-check {
      margin: -6px 0 10px;
    }

    .warning-box {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 10px;
      padding: 12px;
      margin-top: 6px;
      color: #92400e;
      font-size: 0.82rem;
    }

    .warn-text {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .btn-gmail-web {
      margin-top: 4px;
      align-self: flex-start;
    }

    .dialog-footer {
      padding: 12px 20px 16px !important;
      border-top: 1px solid #e2e8f0;
      gap: 8px;
    }

    .btn-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .btn-inline mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      line-height: 18px;
    }
  `]
})
export class SendEmailDialogComponent {
  private fb = inject(FormBuilder);
  private emailService = inject(EmailService);
  private snackBar = inject(MatSnackBar);
  private dialogRef = inject(MatDialogRef<SendEmailDialogComponent>);

  isSending = signal(false);
  configWarning = signal<string | null>(null);

  form = this.fb.group({
    to: ['', [Validators.required, Validators.email]],
    saveEmailToPatient: [false],
    subject: ['', [Validators.required]],
    message: ['', [Validators.required]]
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: SendEmailDialogData) {
    this.form.patchValue({
      to: data.patientEmail || '',
      saveEmailToPatient: !data.patientEmail,
      subject: `Informe de Resultados - Orden ${data.orderNumber} | BioSalud Huehuetenango`,
      message:
        `Estimado(a) ${data.patientName},\n\n` +
        `Reciba un cordial saludo de Laboratorio Clínico BioSalud Huehuetenango. ` +
        `Adjunto a este correo encontrará el informe oficial en formato PDF con los resultados de sus estudios clínicos correspondientes a la orden ${data.orderNumber}.\n\n` +
        `Quedamos a su disposición ante cualquier consulta.`
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  async sendEmail(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSending.set(true);
    this.configWarning.set(null);

    const val = this.form.getRawValue();
    const res = await this.emailService.sendClinicalReportEmail({
      orderId: this.data.orderId,
      to: val.to || '',
      subject: val.subject || '',
      message: val.message || '',
      patientId: this.data.patientId,
      saveEmailToPatient: !!val.saveEmailToPatient
    });

    this.isSending.set(false);

    if (res.success) {
      this.snackBar.open(`Informe enviado exitosamente a ${val.to}`, 'OK', { duration: 4000 });
      this.dialogRef.close({ sent: true, email: val.to });
    } else if (res.notConfigured) {
      this.configWarning.set(res.error || 'Falta configurar las credenciales de Gmail en Supabase.');
    } else {
      this.snackBar.open('Error al enviar correo: ' + res.error, 'Cerrar', { duration: 5000 });
    }
  }

  async openInGmailWeb(): Promise<void> {
    const val = this.form.getRawValue();
    const res = await this.emailService.downloadAndOpenGmailCompose({
      orderId: this.data.orderId,
      to: val.to || '',
      subject: val.subject || '',
      message: val.message || ''
    });

    if (res.success) {
      this.snackBar.open('PDF descargado y ventana de Gmail abierta.', 'OK', { duration: 3500 });
      this.dialogRef.close({ openedGmailWeb: true });
    } else {
      this.snackBar.open(res.error || 'No se pudo abrir Gmail Web.', 'Cerrar', { duration: 4000 });
    }
  }
}
