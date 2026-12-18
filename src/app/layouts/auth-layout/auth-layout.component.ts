import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card-container">
        <router-outlet></router-outlet>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
      padding: 1.5rem;

      @media (max-width: 480px) {
        padding: 1rem;
      }
    }
    .auth-card-container {
      width: 100%;
      max-width: 440px;
    }
  `]
})
export class AuthLayoutComponent {}
