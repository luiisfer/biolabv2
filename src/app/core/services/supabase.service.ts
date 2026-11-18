import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { UserProfile, UserRole } from '../models';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;

  // Signals reactivos para el estado del usuario en la aplicación
  readonly currentUser = signal<UserProfile | null>(null);
  readonly currentRole = signal<UserRole | null>(null);
  readonly isAuthenticated = signal<boolean>(false);
  readonly isInitialized = signal<boolean>(false);

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    });

    this.initializeAuthState();
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  private async initializeAuthState(): Promise<void> {
    try {
      const { data: { session } } = await this.supabase.auth.getSession();
      if (session?.user) {
        await this.loadUserProfile(session.user.id);
      } else {
        this.clearUserState();
      }

      this.supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          await this.loadUserProfile(session.user.id);
        } else {
          this.clearUserState();
        }
      });
    } catch (error) {
      console.error('Error inicializando estado de autenticación Supabase:', error);
      this.clearUserState();
    } finally {
      this.isInitialized.set(true);
    }
  }

  public async loadUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await this.supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        // Intentar auto-aprovisionar perfil si no existía previamente
        const { data: rpcData, error: rpcError } = await this.supabase.rpc('ensure_user_profile');
        if (!rpcError && rpcData?.profile) {
          const profile: UserProfile = rpcData.profile as UserProfile;
          this.currentUser.set(profile);
          this.currentRole.set(profile.role);
          this.isAuthenticated.set(true);
          return profile;
        }

        console.warn('Perfil de usuario no encontrado o inactivo:', error?.message);
        this.clearUserState();
        return null;
      }

      const profile: UserProfile = data as UserProfile;
      this.currentUser.set(profile);
      this.currentRole.set(profile.role);
      this.isAuthenticated.set(true);
      return profile;
    } catch (err) {
      console.error('Error cargando perfil del usuario:', err);
      this.clearUserState();
      return null;
    }
  }

  public clearUserState(): void {
    this.currentUser.set(null);
    this.currentRole.set(null);
    this.isAuthenticated.set(false);
  }

  public hasRole(allowedRoles: UserRole[]): boolean {
    const role = this.currentRole();
    return !!role && allowedRoles.includes(role);
  }
}
