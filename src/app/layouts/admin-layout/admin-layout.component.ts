import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { SupabaseService } from '../../core/services/supabase.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles?: ('ADMIN' | 'RECEPCIONISTA' | 'TECNICO')[];
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatListModule,
    MatMenuModule,
    MatBadgeModule
  ],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss']
})
export class AdminLayoutComponent {
  readonly supabase = inject(SupabaseService);
  private router = inject(Router);
  private breakpointObserver = inject(BreakpointObserver);
  private destroyRef = inject(DestroyRef);

  readonly isMobile = signal<boolean>(false);
  readonly isSidebarOpen = signal<boolean>(true);

  constructor() {
    this.breakpointObserver
      .observe(['(max-width: 960px)'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(result => {
        this.isMobile.set(result.matches);
        this.isSidebarOpen.set(!result.matches);
      });
  }

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', route: '/dashboard' },
    { label: 'Pacientes', icon: 'people', route: '/patients', roles: ['ADMIN', 'RECEPCIONISTA'] },
    { label: 'Órdenes Clínicas', icon: 'assignment', route: '/orders', roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] },
    { label: 'Resultados', icon: 'biotech', route: '/results', roles: ['ADMIN', 'TECNICO', 'RECEPCIONISTA'] },
    { label: 'Estudios', icon: 'science', route: '/studies', roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] },
    { label: 'Perfiles', icon: 'view_list', route: '/profiles', roles: ['ADMIN', 'RECEPCIONISTA'] },
    { label: 'Cotizaciones', icon: 'calculate', route: '/quotations', roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] },
    { label: 'Cuentas por Cobrar', icon: 'request_quote', route: '/receivables', roles: ['ADMIN', 'RECEPCIONISTA'] },
    { label: 'Pagos y Cobros', icon: 'payments', route: '/payments', roles: ['ADMIN', 'RECEPCIONISTA'] },
    { label: 'Gastos Operativos', icon: 'account_balance_wallet', route: '/expenses', roles: ['ADMIN'] },
    { label: 'Usuarios y Roles', icon: 'manage_accounts', route: '/users', roles: ['ADMIN'] },
    { label: 'Reportes', icon: 'assessment', route: '/reports', roles: ['ADMIN'] },
    { label: 'Configuración', icon: 'settings', route: '/settings', roles: ['ADMIN'] }
  ];

  toggleSidebar(): void {
    this.isSidebarOpen.update(open => !open);
  }

  onNavItemClick(): void {
    if (this.isMobile()) {
      this.isSidebarOpen.set(false);
    }
  }

  isItemVisible(item: NavItem): boolean {
    if (!item.roles || item.roles.length === 0) return true;
    const currentRole = this.supabase.currentRole();
    if (!currentRole) return true; // Para desarrollo si aún no se ha iniciado sesión
    return item.roles.includes(currentRole);
  }

  async logout(): Promise<void> {
    await this.supabase.client.auth.signOut();
    this.router.navigate(['/auth/login']);
  }
}
