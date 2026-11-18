import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { UserProfile, UserRole } from '../models';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private supabase = inject(SupabaseService);

  /**
   * Obtener todos los perfiles de usuario del laboratorio
   */
  async getUsers(): Promise<{ data: UserProfile[]; error?: string }> {
    try {
      const { data, error } = await this.supabase.client
        .from('user_profiles')
        .select('*')
        .order('full_name', { ascending: true });

      if (error) {
        return { data: [], error: error.message };
      }

      return { data: (data as UserProfile[]) || [] };
    } catch (err: any) {
      return { data: [], error: err.message };
    }
  }

  /**
   * Actualizar rol y datos del usuario (Solo ADMIN)
   */
  async updateUser(
    userId: string,
    payload: {
      full_name?: string;
      role?: UserRole;
      license_number?: string;
      phone?: string;
      is_active?: boolean;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('user_profiles')
        .update(payload)
        .eq('id', userId);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Cambiar estado activo/inactivo de un usuario
   */
  async toggleUserActive(userId: string, is_active: boolean): Promise<{ success: boolean; error?: string }> {
    return this.updateUser(userId, { is_active });
  }
}
