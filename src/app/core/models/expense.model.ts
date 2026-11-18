import { UserProfile } from './user.model';

export type ExpenseCategory =
  | 'REACTIVOS'
  | 'MATERIAL_MEDICO'
  | 'MANTENIMIENTO'
  | 'ALQUILER'
  | 'SERVICIOS_BASICOS'
  | 'SALARIOS'
  | 'OTROS';

export interface Expense {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  registered_by: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  user?: UserProfile;
}
