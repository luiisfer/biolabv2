import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="login-container">
      <mat-card class="login-card">
        <!-- Logo y Encabezado Clínico -->
        <div class="login-header">
          <div class="brand-badge">
            <mat-icon>health_and_safety</mat-icon>
          </div>
          <h1 class="brand-title">BioLab</h1>
          <p class="brand-subtitle">Sistema de Gestión de Laboratorio Clínico</p>
        </div>

        @if (errorMessage()) {
          <div class="alert-box alert-error">
            <mat-icon>error_outline</mat-icon>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <!-- Formulario Reactivo de Autenticación -->
        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="login-form">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Correo Electrónico</mat-label>
            <input 
              matInput 
              type="email" 
              formControlName="email" 
              placeholder="usuario@biolab.com" 
              autocomplete="email"
            />
            <mat-icon matPrefix>mail_outline</mat-icon>
            @if (loginForm.get('email')?.hasError('required') && loginForm.get('email')?.touched) {
              <mat-error>El correo electrónico es obligatorio.</mat-error>
            }
            @if (loginForm.get('email')?.hasError('email') && loginForm.get('email')?.touched) {
              <mat-error>Ingrese un formato de correo válido.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Contraseña</mat-label>
            <input 
              matInput 
              [type]="hidePassword() ? 'password' : 'text'" 
              formControlName="password" 
              placeholder="••••••••" 
              autocomplete="current-password"
            />
            <mat-icon matPrefix>lock_outline</mat-icon>
            <button 
              type="button" 
              mat-icon-button 
              matSuffix 
              (click)="hidePassword.set(!hidePassword())" 
              [attr.aria-label]="'Ocultar contraseña'">
              <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (loginForm.get('password')?.hasError('required') && loginForm.get('password')?.touched) {
              <mat-error>La contraseña es obligatoria.</mat-error>
            }
          </mat-form-field>

          <button 
            type="submit" 
            mat-flat-button 
            color="primary" 
            class="submit-button" 
            [disabled]="loginForm.invalid || isLoading()">
            @if (isLoading()) {
              <mat-progress-spinner diameter="20" mode="indeterminate" class="spinner"></mat-progress-spinner>
              <span>Autenticando...</span>
            } @else {
              <span class="btn-content">
                <mat-icon>login</mat-icon>
                <span>Iniciar Sesión</span>
              </span>
            }
          </button>
        </form>

        <div class="login-footer">
          <p class="security-notice">
            <mat-icon class="shield-icon">security</mat-icon>
            Acceso restringido únicamente para personal autorizado del laboratorio.
          </p>
        </div>
      </mat-card>
    </div>
  `,
  styles: [`
    .login-container {
      width: 100%;
    }
    .login-card {
      border-radius: 12px;
      padding: 2.25rem 2rem;
      background: #ffffff;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
      border: 1px solid var(--biolab-border);

      @media (max-width: 480px) {
        padding: 1.5rem 1.25rem;
      }
    }
    .login-header {
      text-align: center;
      margin-bottom: 1.75rem;

      .brand-badge {
        width: 56px;
        height: 56px;
        background: #e0f2fe;
        color: #0284c7;
        border-radius: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 0.75rem;

        mat-icon {
          font-size: 32px;
          width: 32px;
          height: 32px;
        }
      }

      .brand-title {
        font-size: 1.6rem;
        font-weight: 700;
        margin: 0;
        color: #0f172a;
        letter-spacing: -0.025em;
      }

      .brand-subtitle {
        font-size: 0.85rem;
        color: #64748b;
        margin: 0.25rem 0 0 0;
      }
    }

    .alert-box {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      border-radius: 6px;
      margin-bottom: 1.25rem;
      font-size: 0.85rem;

      &.alert-error {
        background-color: #fee2e2;
        color: #b91c1c;
        border: 1px solid #fca5a5;

        mat-icon {
          font-size: 20px;
          width: 20px;
          height: 20px;
        }
      }
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      .full-width {
        width: 100%;
      }

      .submit-button {
        height: 48px;
        font-size: 0.95rem;
        font-weight: 600;
        margin-top: 0.5rem;
        background-color: #0284c7 !important;

        .btn-content {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          line-height: 1;

          mat-icon {
            font-size: 20px;
            width: 20px;
            height: 20px;
            line-height: 20px;
            margin: 0;
          }
        }
      }
    }

    .login-footer {
      margin-top: 1.75rem;
      padding-top: 1rem;
      border-top: 1px solid #f1f5f9;
      text-align: center;

      .security-notice {
        font-size: 0.75rem;
        color: #94a3b8;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;

        .shield-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
        }
      }
    }
  `]
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  readonly hidePassword = signal<boolean>(true);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const result = await this.authService.login(this.loginForm.value);

    this.isLoading.set(false);

    if (result.success) {
      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    } else {
      this.errorMessage.set(result.error || 'Credenciales inválidas.');
    }
  }
}
