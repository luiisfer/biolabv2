import { Injectable, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';
import { UserProfile, UserRole } from '../models';

export interface LoginCredentials {
  email: string;
  password: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private supabase = inject(SupabaseService);
  private router = inject(Router);

  // Exponer señales del SupabaseService para componentes
  readonly currentUser = this.supabase.currentUser;
  readonly currentRole = this.supabase.currentRole;
  readonly isAuthenticated = this.supabase.isAuthenticated;
  readonly isInitialized = this.supabase.isInitialized;
  readonly isAdmin = computed(() => this.supabase.currentRole() === 'ADMIN');

  /**
   * Iniciar sesión con email y contraseña en Supabase Auth
   */
  async login(credentials: LoginCredentials): Promise<{ success: boolean; error?: string; profile?: UserProfile }> {
    try {
      const { data, error } = await this.supabase.client.auth.signInWithPassword({
        email: credentials.email.trim(),
        password: credentials.password
      });

      if (error) {
        return { success: false, error: this.translateAuthError(error.message) };
      }

      if (!data.user) {
        return { success: false, error: 'No se pudo obtener el usuario autenticado.' };
      }

      // Cargar perfil clínico y rol
      const profile = await this.supabase.loadUserProfile(data.user.id);
      if (!profile) {
        await this.supabase.client.auth.signOut();
        return { 
          success: false, 
          error: 'El usuario no tiene un perfil asignado en el laboratorio o se encuentra inactivo. Consulte al Administrador.' 
        };
      }

      return { success: true, profile };
    } catch (err: any) {
      console.error('Error durante el inicio de sesión:', err);
      return { success: false, error: err.message || 'Error inesperado al conectar con el servidor.' };
    }
  }

  /**
   * Cerrar sesión en Supabase y limpiar estado en memoria
   */
  async logout(): Promise<void> {
    try {
      await this.supabase.client.auth.signOut();
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
    } finally {
      this.supabase.clearUserState();
      this.router.navigate(['/auth/login']);
    }
  }

  /**
   * Restablecer contraseña
   */
  async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/update-password`
      });

      if (error) {
        return { success: false, error: this.translateAuthError(error.message) };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error al solicitar cambio de contraseña.' };
    }
  }

  /**
   * Verificar si el usuario cuenta con alguno de los roles requeridos
   */
  hasRole(allowedRoles: UserRole[]): boolean {
    const role = this.currentRole();
    return !!role && allowedRoles.includes(role);
  }

  /**
   * Traducir mensajes comunes de Supabase Auth a español amigable
   */
  private translateAuthError(message: string): string {
    if (message.includes('Invalid login credentials')) {
      return 'Correo electrónico o contraseña incorrectos.';
    }
    if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
      return 'No se pudo conectar con el servidor de Supabase. Verifique su conexión y configuración del proyecto.';
    }
    if (message.includes('Email not confirmed')) {
      return 'El correo electrónico no ha sido confirmado aún.';
    }
    if (message.includes('Too many requests')) {
      return 'Demasiados intentos fallidos. Intente nuevamente en unos minutos.';
    }
    return message;
  }
}
