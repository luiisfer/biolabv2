import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  color?: 'primary' | 'warn' | 'accent';
  icon?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="confirm-dialog-container">
      <div class="dialog-icon-wrapper" [ngClass]="data.color || 'primary'">
        <mat-icon>{{ data.icon || 'warning' }}</mat-icon>
      </div>
      <h2 mat-dialog-title class="dialog-title">{{ data.title }}</h2>
      <mat-dialog-content class="dialog-content">
        <p>{{ data.message }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="dialog-actions">
        <button mat-button (click)="dialogRef.close(false)">
          {{ data.cancelText || 'Cancelar' }}
        </button>
        <button 
          mat-flat-button 
          [color]="data.color || 'primary'" 
          (click)="dialogRef.close(true)">
          {{ data.confirmText || 'Confirmar' }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .confirm-dialog-container {
      padding: 1rem 0.5rem 0.5rem;
      text-align: center;
    }
    .dialog-icon-wrapper {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.75rem;

      mat-icon {
        font-size: 28px;
        width: 28px;
        height: 28px;
      }

      &.primary {
        background-color: #e0f2fe;
        color: #0284c7;
      }
      &.warn {
        background-color: #fee2e2;
        color: #ef4444;
      }
      &.accent {
        background-color: #fef3c7;
        color: #d97706;
      }
    }
    .dialog-title {
      font-size: 1.15rem;
      font-weight: 600;
      margin: 0 0 0.5rem;
      color: var(--biolab-text-main);
    }
    .dialog-content p {
      font-size: 0.9rem;
      color: var(--biolab-text-muted);
      margin: 0;
      line-height: 1.5;
    }
    .dialog-actions {
      margin-top: 1.25rem;
      gap: 0.5rem;
    }
  `]
})
export class ConfirmDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent>);
  readonly data: ConfirmDialogData = inject(MAT_DIALOG_DATA);
}
