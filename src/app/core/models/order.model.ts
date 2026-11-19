import { Patient } from './patient.model';
import { UserProfile } from './user.model';
import { Study, StudyProfile } from './study.model';
import { ClinicalResult } from './result.model';
import { Payment } from './payment.model';

export type PaymentStatus = 'PENDIENTE' | 'PARCIAL' | 'PAGADO';
export type TestStatus = 'PENDIENTE' | 'EN_PROCESO' | 'BORRADOR' | 'COMPLETADO' | 'VALIDADO' | 'ENTREGADO';
export type OrderItemType = 'STUDY' | 'PROFILE';

export interface Order {
  id: string;
  order_number: string;
  patient_id: string;
  created_by: string;
  subtotal: number;
  discount: number;
  total: number;
  amount_paid: number;
  balance_due: number;
  payment_status: PaymentStatus;
  test_status: TestStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  // Relaciones
  patient?: Patient;
  creator?: UserProfile;
  items?: OrderItem[];
  tests?: OrderTest[];
  payments?: Payment[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_type: OrderItemType;
  study_id?: string | null;
  profile_id?: string | null;
  item_name: string;
  charged_price: number;
  discount: number;
  total: number;
  created_at?: string;
  study?: Study;
  profile?: StudyProfile;
}

export interface OrderTest {
  id: string;
  order_id: string;
  study_id: string;
  profile_id?: string | null;
  status: TestStatus;
  sample_collected_at?: string | null;
  sample_collector_id?: string | null;
  completed_at?: string | null;
  validated_at?: string | null;
  validated_by?: string | null;
  created_at?: string;
  updated_at?: string;
  study?: Study;
  profile?: StudyProfile;
  validator?: UserProfile;
  results?: ClinicalResult[];
}

export interface CreateOrderPayload {
  patient_id: string;
  discount: number;
  notes?: string;
  items: {
    item_type: OrderItemType;
    id: string;
    custom_discount?: number;
  }[];
}
