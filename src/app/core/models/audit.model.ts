import { UserProfile } from './user.model';

export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE' | 'VALIDATE' | 'CANCEL';

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: AuditAction;
  old_data?: Record<string, any>;
  new_data?: Record<string, any>;
  performed_by?: string;
  performed_at: string;
  ip_address?: string;
  user?: UserProfile;
}
