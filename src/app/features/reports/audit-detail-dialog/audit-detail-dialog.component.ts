import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { AuditLog } from '../../../core/models/audit.model';

@Component({
  selector: 'app-audit-detail-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule
  ],
  template: `
    <div class="audit-dialog-header">
      <div class="header-title">
        <mat-icon color="primary">history_edu</mat-icon>
        <h2>Detalle de Registro de Auditoría</h2>
      </div>
      <button mat-icon-button (click)="dialogRef.close()">
        <mat-icon>close</mat-icon>
      </button>
    </div>

    <mat-dialog-content class="audit-dialog-content">
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">ID de Registro de Auditoría:</span>
          <span class="meta-value code">{{ log.id }}</span>
        </div>

        <div class="meta-item">
          <span class="meta-label">Fecha y Hora:</span>
          <span class="meta-value">{{ formatDateTime(log.performed_at) }}</span>
        </div>

        <div class="meta-item">
          <span class="meta-label">Acción Registrada:</span>
          <span class="action-badge" [ngClass]="getActionClass(log.action)">{{ log.action }}</span>
        </div>

        <div class="meta-item">
          <span class="meta-label">Tabla / Entidad Afectada:</span>
          <strong class="meta-value">{{ log.table_name }}</strong>
        </div>

        <div class="meta-item">
          <span class="meta-label">ID del Objeto Modificado:</span>
          <span class="meta-value code">{{ log.record_id }}</span>
        </div>

        <div class="meta-item">
          <span class="meta-label">Usuario Responsable:</span>
          <span class="meta-value">{{ log.user?.full_name || 'Sistema / Trigger Automático' }} ({{ log.user?.role || 'N/A' }})</span>
        </div>
      </div>

      <mat-divider class="my-3"></mat-divider>

      <div class="payloads-container">
        <!-- Datos Anteriores (si aplica) -->
        @if (log.old_data) {
          <div class="payload-box old-payload">
            <div class="payload-header">
              <mat-icon>undo</mat-icon>
              <strong>Estado Anterior (old_data)</strong>
            </div>
            <pre class="json-viewer">{{ log.old_data | json }}</pre>
          </div>
        }

        <!-- Datos Nuevos -->
        @if (log.new_data) {
          <div class="payload-box new-payload">
            <div class="payload-header">
              <mat-icon>check_circle</mat-icon>
              <strong>Estado Nuevo / Insertado (new_data)</strong>
            </div>
            <pre class="json-viewer">{{ log.new_data | json }}</pre>
          </div>
        }

        @if (!log.old_data && !log.new_data) {
          <div class="empty-payload">
            <mat-icon>info</mat-icon>
            <p>No se registraron cambios de propiedades en JSON para esta acción.</p>
          </div>
        }
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .audit-dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem 0.5rem 1.5rem;

      .header-title {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        h2 {
          font-size: 1.2rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }
      }
    }

    .audit-dialog-content {
      padding: 1rem 1.5rem;
      max-height: 75vh;
    }

    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.85rem;

      @media (max-width: 600px) {
        grid-template-columns: 1fr;
      }

      .meta-item {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;

        .meta-label {
          font-size: 0.725rem;
          color: #64748b;
          font-weight: 600;
          text-transform: uppercase;
        }

        .meta-value {
          font-size: 0.85rem;
          color: #1e293b;

          &.code {
            font-family: monospace;
            background: #f1f5f9;
            padding: 0.1rem 0.35rem;
            border-radius: 4px;
            font-size: 0.775rem;
            display: inline-block;
          }
        }
      }
    }

    .my-3 {
      margin-top: 1rem;
      margin-bottom: 1rem;
    }

    .action-badge {
      display: inline-block;
      padding: 0.2rem 0.55rem;
      border-radius: 9999px;
      font-size: 0.7rem;
      font-weight: 700;
      width: fit-content;

      &.action-insert { background: #d1fae5; color: #047857; }
      &.action-update { background: #e0f2fe; color: #0369a1; }
      &.action-validate { background: #ede9fe; color: #6d28d9; }
      &.action-delete { background: #fee2e2; color: #b91c1c; }
      &.action-cancel { background: #fef3c7; color: #b45309; }
    }

    .payloads-container {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .payload-box {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;

      .payload-header {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.6rem 0.85rem;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        font-size: 0.8rem;

        mat-icon {
          font-size: 16px;
          width: 16px;
          height: 16px;
        }
      }

      &.old-payload {
        border-color: #fed7aa;
        .payload-header { background: #fff7ed; color: #c2410c; }
      }

      &.new-payload {
        border-color: #bbf7d0;
        .payload-header { background: #f0fdf4; color: #15803d; }
      }
    }

    .json-viewer {
      margin: 0;
      padding: 0.85rem;
      font-family: monospace;
      font-size: 0.775rem;
      background: #0f172a;
      color: #38bdf8;
      overflow-x: auto;
      max-height: 220px;
    }

    .empty-payload {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 1rem;
      background: #f8fafc;
      border-radius: 8px;
      color: #64748b;
      font-size: 0.825rem;

      p { margin: 0; }
    }
  `]
})
export class AuditDetailDialogComponent {
  readonly dialogRef = inject(MatDialogRef<AuditDetailDialogComponent>);
  readonly log = inject<AuditLog>(MAT_DIALOG_DATA);

  formatDateTime(iso: string): string {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('es-GT', {
      dateStyle: 'medium',
      timeStyle: 'medium'
    });
  }

  getActionClass(action: string): string {
    switch (action) {
      case 'INSERT': return 'action-insert';
      case 'UPDATE': return 'action-update';
      case 'VALIDATE': return 'action-validate';
      case 'DELETE': return 'action-delete';
      case 'CANCEL': return 'action-cancel';
      default: return '';
    }
  }
}
