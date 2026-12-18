import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../../core/services/user.service';
import { UserProfile, UserRole } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule
  ],
  template: `
    <div class="users-page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Administración de Personal y Roles</h1>
          <p class="page-subtitle">Gestión de accesos, roles clínicos y técnicos del laboratorio</p>
        </div>
      </div>

      <div class="table-card medical-card">
        @if (isLoading()) {
          <div class="loading-box">
            <mat-progress-spinner mode="indeterminate" diameter="40"></mat-progress-spinner>
            <span>Cargando lista de usuarios...</span>
          </div>
        } @else if (users().length === 0) {
          <div class="empty-state">
            <mat-icon>people_outline</mat-icon>
            <h3>No hay usuarios registrados</h3>
            <p>Los usuarios registrados en Supabase Auth con perfil aparecerán aquí.</p>
          </div>
        } @else {
          <div class="biolab-table-container desktop-only-table">
            <table mat-table [dataSource]="users()">
              <!-- Nombre y Avatar -->
              <ng-container matColumnDef="full_name">
                <th mat-header-cell *matHeaderCellDef>Nombre Completo</th>
                <td mat-cell *matCellDef="let u">
                  <div class="user-cell">
                    <mat-icon class="user-icon">account_circle</mat-icon>
                    <div>
                      <strong>{{ u.full_name }}</strong>
                      <span class="user-email">{{ u.email }}</span>
                    </div>
                  </div>
                </td>
              </ng-container>

              <!-- Rol -->
              <ng-container matColumnDef="role">
                <th mat-header-cell *matHeaderCellDef>Rol de Acceso</th>
                <td mat-cell *matCellDef="let u">
                  <span class="role-badge" [ngClass]="'role-' + u.role.toLowerCase()">
                    <mat-icon>{{ getRoleIcon(u.role) }}</mat-icon>
                    {{ u.role }}
                  </span>
                </td>
              </ng-container>

              <!-- Colegiado / Licencia -->
              <ng-container matColumnDef="license_number">
                <th mat-header-cell *matHeaderCellDef>No. Colegiado / Licencia</th>
                <td mat-cell *matCellDef="let u">{{ u.license_number || 'N/A' }}</td>
              </ng-container>

              <!-- Teléfono -->
              <ng-container matColumnDef="phone">
                <th mat-header-cell *matHeaderCellDef>Teléfono</th>
                <td mat-cell *matCellDef="let u">{{ u.phone || 'N/A' }}</td>
              </ng-container>

              <!-- Estado -->
              <ng-container matColumnDef="is_active">
                <th mat-header-cell *matHeaderCellDef>Estado</th>
                <td mat-cell *matCellDef="let u">
                  <span class="status-badge" [ngClass]="u.is_active ? 'status-validado' : 'status-borrador'">
                    {{ u.is_active ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
              </ng-container>

              <!-- Acciones -->
              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef>Cambiar Rol / Estado</th>
                <td mat-cell *matCellDef="let u">
                  <div class="actions-group">
                    <mat-form-field appearance="outline" class="role-select" subscriptSizing="dynamic">
                      <mat-label>Rol de Acceso</mat-label>
                      <mat-select [value]="u.role" (selectionChange)="onRoleChange(u, $event.value)">
                        <mat-option value="ADMIN">ADMIN</mat-option>
                        <mat-option value="RECEPCIONISTA">RECEPCIONISTA</mat-option>
                        <mat-option value="TECNICO">TECNICO</mat-option>
                      </mat-select>
                    </mat-form-field>

                    <button 
                      mat-button 
                      [color]="u.is_active ? 'warn' : 'primary'"
                      (click)="confirmToggleActive(u)">
                      {{ u.is_active ? 'Desactivar' : 'Activar' }}
                    </button>
                  </div>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="columns"></tr>
              <tr mat-row *matRowDef="let row; columns: columns;"></tr>
            </table>
          </div>

          <!-- Tarjetas Operativas para Móviles -->
          <div class="mobile-cards-list">
            @for (u of users(); track u.id) {
              <div class="mobile-data-card">
                <div class="m-card-header">
                  <span class="role-badge" [ngClass]="'role-' + u.role.toLowerCase()">
                    <mat-icon>{{ getRoleIcon(u.role) }}</mat-icon>
                    {{ u.role }}
                  </span>
                  <span class="status-badge" [ngClass]="u.is_active ? 'status-validado' : 'status-borrador'">
                    {{ u.is_active ? 'Activo' : 'Inactivo' }}
                  </span>
                </div>

                <div class="m-card-body">
                  <span class="m-card-title">{{ u.full_name }}</span>
                  <span class="m-card-subtitle">{{ u.email }}</span>
                </div>

                <div class="m-card-grid">
                  <div class="m-field">
                    <span class="m-label">Colegiado</span>
                    <span class="m-val">{{ u.license_number || 'N/A' }}</span>
                  </div>
                  <div class="m-field">
                    <span class="m-label">Teléfono</span>
                    <span class="m-val">{{ u.phone || 'N/A' }}</span>
                  </div>
                </div>

                <div class="m-card-actions">
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" style="flex: 1 1 140px;">
                    <mat-label>Rol de Acceso</mat-label>
                    <mat-select [value]="u.role" (selectionChange)="onRoleChange(u, $event.value)">
                      <mat-option value="ADMIN">ADMIN</mat-option>
                      <mat-option value="RECEPCIONISTA">RECEPCIONISTA</mat-option>
                      <mat-option value="TECNICO">TECNICO</mat-option>
                    </mat-select>
                  </mat-form-field>
                  <button mat-stroked-button [color]="u.is_active ? 'warn' : 'primary'" (click)="confirmToggleActive(u)">
                    {{ u.is_active ? 'Desactivar' : 'Activar' }}
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .users-page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .page-header {
      .page-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0;
      }
      .page-subtitle {
        font-size: 0.875rem;
        color: var(--biolab-text-muted);
        margin: 0.25rem 0 0;
      }
    }
    .table-card {
      @media (max-width: 768px) {
        padding: 0 !important;
        overflow: hidden;
      }
    }
    .loading-box, .empty-state {
      text-align: center;
      padding: 3rem;
      color: var(--biolab-text-muted);
    }
    .user-cell {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      .user-icon {
        font-size: 32px;
        width: 32px;
        height: 32px;
        color: #0284c7;
      }
      .user-email {
        display: block;
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
      }
    }
    .role-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.25rem 0.65rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 700;

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }

      &.role-admin {
        background-color: #ede9fe;
        color: #6d28d9;
      }
      &.role-recepcionista {
        background-color: #e0f2fe;
        color: #0369a1;
      }
      &.role-tecnico {
        background-color: #ecfdf5;
        color: #047857;
      }
    }
    .actions-group {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 10px 0;
      .role-select {
        width: 175px;
      }
    }
  `]
})
export class UserListComponent implements OnInit {
  private userService = inject(UserService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  readonly users = signal<UserProfile[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly columns: string[] = ['full_name', 'role', 'license_number', 'phone', 'is_active', 'actions'];

  ngOnInit(): void {
    this.loadUsers();
  }

  async loadUsers(): Promise<void> {
    this.isLoading.set(true);
    const res = await this.userService.getUsers();
    this.isLoading.set(false);
    this.users.set(res.data);
  }

  getRoleIcon(role: UserRole): string {
    switch (role) {
      case 'ADMIN': return 'admin_panel_settings';
      case 'RECEPCIONISTA': return 'support_agent';
      case 'TECNICO': return 'biotech';
      default: return 'person';
    }
  }

  async onRoleChange(user: UserProfile, newRole: UserRole): Promise<void> {
    const res = await this.userService.updateUser(user.id, { role: newRole });
    if (res.success) {
      this.snackBar.open(`Rol de ${user.full_name} actualizado a ${newRole}.`, 'Cerrar', { duration: 3000 });
      this.loadUsers();
    } else {
      this.snackBar.open(`Error: ${res.error}`, 'Cerrar', { duration: 4000 });
    }
  }

  confirmToggleActive(user: UserProfile): void {
    const targetState = !user.is_active;
    const action = targetState ? 'activar' : 'desactivar';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: `¿${action.charAt(0).toUpperCase() + action.slice(1)} usuario?`,
        message: `¿Está seguro de ${action} a ${user.full_name}? ${targetState ? 'Podrá volver a iniciar sesión.' : 'No podrá iniciar sesión en el sistema.'}`,
        confirmText: targetState ? 'Activar' : 'Desactivar',
        color: targetState ? 'primary' : 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean) => {
      if (confirmed) {
        const res = await this.userService.toggleUserActive(user.id, targetState);
        if (res.success) {
          this.snackBar.open(`Usuario ${action}do correctamente.`, 'Cerrar', { duration: 3000 });
          this.loadUsers();
        } else {
          this.snackBar.open(`Error: ${res.error}`, 'Cerrar', { duration: 4000 });
        }
      }
    });
  }
}
