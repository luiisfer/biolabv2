import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  // Verificar si ya está autenticado en memoria
  if (supabase.isAuthenticated()) {
    return true;
  }

  // Si aún no se ha verificado el estado de sesión inicial, consultar a Supabase
  try {
    const { data: { session } } = await supabase.client.auth.getSession();
    if (session?.user) {
      const profile = await supabase.loadUserProfile(session.user.id);
      if (profile && profile.is_active) {
        return true;
      }
    }
  } catch (err) {
    console.error('Error en verificación de authGuard:', err);
  }

  // Redirigir a login preservando la URL de destino
  return router.createUrlTree(['/auth/login'], {
    queryParams: { returnUrl: state.url }
  });
};
