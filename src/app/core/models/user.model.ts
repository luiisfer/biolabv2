export type UserRole = 'ADMIN' | 'RECEPCIONISTA' | 'TECNICO';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  license_number?: string;
  digital_signature_url?: string;
  phone?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AuthSession {
  user: UserProfile | null;
  token: string | null;
}
