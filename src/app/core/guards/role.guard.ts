import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';
import { UserRole } from '../models';

export const roleGuard: CanActivateFn = (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  const allowedRoles = route.data?.['roles'] as UserRole[] | undefined;

  // Si la ruta no especifica roles, permitir acceso a cualquier usuario autenticado
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }

  const currentRole = supabase.currentRole();

  if (currentRole && allowedRoles.includes(currentRole)) {
    return true;
  }

  // Si no tiene el rol necesario, redirigir a dashboard
  return router.createUrlTree(['/dashboard']);
};
