import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout.component';
import { AuthLayoutComponent } from './layouts/auth-layout/auth-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { LoginComponent } from './features/auth/login/login.component';
import { PatientListComponent } from './features/patients/patient-list/patient-list.component';
import { PatientDetailComponent } from './features/patients/patient-detail/patient-detail.component';
import { UserListComponent } from './features/users/user-list/user-list.component';
import { StudyListComponent } from './features/studies/study-list/study-list.component';
import { ProfileListComponent } from './features/profiles/profile-list/profile-list.component';
import { OrderListComponent } from './features/orders/order-list/order-list.component';
import { OrderCreateComponent } from './features/orders/order-create/order-create.component';
import { OrderDetailComponent } from './features/orders/order-detail/order-detail.component';
import { PaymentListComponent } from './features/payments/payment-list/payment-list.component';
import { ReceivableListComponent } from './features/receivables/receivable-list/receivable-list.component';
import { ExpenseListComponent } from './features/expenses/expense-list/expense-list.component';
import { ResultListComponent } from './features/results/result-list/result-list.component';
import { ReportDashboardComponent } from './features/reports/report-dashboard/report-dashboard.component';
import { QuotationBuilderComponent } from './features/quotations/quotation-builder/quotation-builder.component';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  // Rutas protegidas bajo el Layout Administrativo
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        component: DashboardComponent
      },
      // Módulo de Pacientes
      {
        path: 'patients',
        component: PatientListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      {
        path: 'patients/:id',
        component: PatientDetailComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      // Módulo de Órdenes Clínicas
      {
        path: 'orders',
        component: OrderListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] }
      },
      {
        path: 'orders/new',
        component: OrderCreateComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      {
        path: 'orders/:id',
        component: OrderDetailComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] }
      },
      // Módulo de Resultados Clínicos y Validación
      {
        path: 'results',
        component: ResultListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'TECNICO', 'RECEPCIONISTA'] }
      },
      // Módulo de Estudios Clínicos
      {
        path: 'studies',
        component: StudyListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] }
      },
      // Módulo de Perfiles Clínicos
      {
        path: 'profiles',
        component: ProfileListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      // Módulo de Cotizaciones por WhatsApp
      {
        path: 'quotations',
        component: QuotationBuilderComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA', 'TECNICO'] }
      },
      // Módulo de Usuarios (Personal Clínico)
      {
        path: 'users',
        component: UserListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] }
      },
      // Módulo de Cuentas y Saldos por Cobrar
      {
        path: 'receivables',
        component: ReceivableListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      // Módulo de Pagos y Arqueo de Caja
      {
        path: 'payments',
        component: PaymentListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'RECEPCIONISTA'] }
      },
      // Módulo de Gastos Operativos
      {
        path: 'expenses',
        component: ExpenseListComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] }
      },
      // Módulo de Reportes Estadísticos y Auditoría
      {
        path: 'reports',
        component: ReportDashboardComponent,
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] }
      }
    ]
  },

  // Rutas públicas de Autenticación
  {
    path: 'auth',
    component: AuthLayoutComponent,
    children: [
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      },
      {
        path: 'login',
        component: LoginComponent
      }
    ]
  },

  // Ruta por defecto para cualquier URL no encontrada
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
