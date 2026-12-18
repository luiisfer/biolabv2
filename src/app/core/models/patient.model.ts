export type Gender = 'M' | 'F';

export interface Patient {
  id: string;
  code: string;
  first_names: string;
  last_names: string;
  birth_date: string; // ISO Date YYYY-MM-DD
  gender: Gender;
  phone?: string;
  email?: string;
  address?: string;
  identification_document?: string;
  nit?: string;
  notes?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  // Propiedades calculadas en cliente
  age?: number;
  total_spent?: number;
  total_pending_balance?: number;
}
