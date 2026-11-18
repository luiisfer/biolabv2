import { UserProfile } from './user.model';
import { Order } from './order.model';
import { Patient } from './patient.model';

export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA' | 'OTROS';

export interface Payment {
  id: string;
  order_id: string;
  patient_id: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_code?: string;
  notes?: string;
  received_by: string;
  payment_date: string;
  created_at?: string;
  // Relaciones
  receiver?: UserProfile;
  order?: Order;
  patient?: Patient;
}

export interface RegisterPaymentPayload {
  order_id: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_code?: string;
  notes?: string;
}
