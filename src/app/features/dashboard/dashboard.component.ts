import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { SupabaseService } from '../../core/services/supabase.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatDividerModule
  ],
  template: `
    <div class="dashboard-header">
      <div>
        <h1 class="page-title">Panel de Control Principal</h1>
        <p class="page-subtitle">Sistema Integral de Gestión de Laboratorio Clínico - BioLab</p>
      </div>
      <div class="system-chip">
        <mat-chip-set>
          <mat-chip class="status-online" highlighted>
            <mat-icon>check_circle</mat-icon>
            Etapa 1: Arquitectura y Base de Datos Configurada
          </mat-chip>
        </mat-chip-set>
      </div>
    </div>

    <!-- Tarjetas de Estadísticas Principales -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon bg-blue">
          <mat-icon>people</mat-icon>
        </div>
        <div class="stat-content">
          <span class="stat-label">Total Pacientes</span>
          <span class="stat-value">0</span>
          <span class="stat-help">Registros en el sistema</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon bg-emerald">
          <mat-icon>receipt_long</mat-icon>
        </div>
        <div class="stat-content">
          <span class="stat-label">Órdenes del Día</span>
          <span class="stat-value">0</span>
          <span class="stat-help">Ingresos hoy</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon bg-amber">
          <mat-icon>biotech</mat-icon>
        </div>
        <div class="stat-content">
          <span class="stat-label">Estudios Pendientes</span>
          <span class="stat-value">0</span>
          <span class="stat-help">En espera de resultados</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon bg-purple">
          <mat-icon>payments</mat-icon>
        </div>
        <div class="stat-content">
          <span class="stat-label">Ingresos del Día</span>
          <span class="stat-value">Q0.00</span>
          <span class="stat-help">Pagos procesados</span>
        </div>
      </div>
    </div>

    <!-- Tarjeta de Estado de la Arquitectura y Supabase -->
    <div class="architecture-card medical-card">
      <div class="card-header-custom">
        <div class="title-group">
          <mat-icon color="primary">hub</mat-icon>
          <h2>Estado de la Infraestructura (Etapa 1)</h2>
        </div>
      </div>
      <mat-divider></mat-divider>
      <div class="tech-grid">
        <div class="tech-item">
          <div class="tech-badge">Frontend</div>
          <strong>Angular 19 + TypeScript + Material</strong>
          <p>Componentes Standalone, SCSS moderno, Formularios Reactivos y navegación por roles.</p>
        </div>

        <div class="tech-item">
          <div class="tech-badge">Backend & BD</div>
          <strong>PostgreSQL en Supabase</strong>
          <p>18 tablas normalizadas, UUIDs nativos, NUMERIC financiero, funciones transaccionales y Row Level Security (RLS).</p>
        </div>

        <div class="tech-item">
          <div class="tech-badge">Seguridad</div>
          <strong>Roles: ADMIN, RECEPCIONISTA, TECNICO</strong>
          <p>Políticas RLS en PostgreSQL con validación por usuario activo y triggers de integridad.</p>
        </div>

        <div class="tech-item">
          <div class="tech-badge">Conexión Supabase</div>
          <strong>Endpoint Configurado</strong>
          <p class="code-text">{{ envSupabaseUrl }}</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
      gap: 1rem;

      .page-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }
      .page-subtitle {
        font-size: 0.875rem;
        color: var(--biolab-text-muted);
        margin: 0.25rem 0 0 0;
      }
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1.25rem;
      margin-bottom: 1.5rem;
    }

    .stat-card {
      background: #ffffff;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      padding: 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);

      .stat-icon {
        width: 48px;
        height: 48px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;

        mat-icon {
          font-size: 24px;
          color: #ffffff;
        }

        &.bg-blue { background-color: #0284c7; }
        &.bg-emerald { background-color: #10b981; }
        &.bg-amber { background-color: #f59e0b; }
        &.bg-purple { background-color: #8b5cf6; }
      }

      .stat-content {
        display: flex;
        flex-direction: column;

        .stat-label {
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--biolab-text-muted);
          text-transform: uppercase;
        }
        .stat-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--biolab-text-main);
        }
        .stat-help {
          font-size: 0.75rem;
          color: var(--biolab-text-muted);
        }
      }
    }

    .architecture-card {
      .card-header-custom {
        padding-bottom: 1rem;
        .title-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          h2 {
            font-size: 1.15rem;
            font-weight: 600;
            margin: 0;
          }
        }
      }

      .tech-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 1.25rem;
        margin-top: 1.25rem;

        .tech-item {
          background: #f8fafc;
          border: 1px solid var(--biolab-border);
          border-radius: 6px;
          padding: 1rem;

          .tech-badge {
            display: inline-block;
            font-size: 0.7rem;
            font-weight: 700;
            text-transform: uppercase;
            padding: 0.15rem 0.5rem;
            background: #e2e8f0;
            color: #334155;
            border-radius: 4px;
            margin-bottom: 0.5rem;
          }

          strong {
            display: block;
            font-size: 0.95rem;
            margin-bottom: 0.35rem;
            color: var(--biolab-text-main);
          }

          p {
            font-size: 0.825rem;
            color: var(--biolab-text-muted);
            margin: 0;
            line-height: 1.4;
          }

          .code-text {
            font-family: monospace;
            background: #ffffff;
            padding: 0.25rem 0.5rem;
            border-radius: 4px;
            border: 1px solid #cbd5e1;
            display: inline-block;
            margin-top: 0.25rem;
          }
        }
      }
    }
  `]
})
export class DashboardComponent {
  readonly supabase = inject(SupabaseService);
  readonly envSupabaseUrl = environment.supabaseUrl;
}
