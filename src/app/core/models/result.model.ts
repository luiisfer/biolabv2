import { UserProfile } from './user.model';
import { StudyParameter, ReferenceRange } from './study.model';

export type ResultStatus = 'BORRADOR' | 'COMPLETADO' | 'VALIDADO';
export type ResultIndicator = 'NORMAL' | 'BAJO' | 'ALTO' | 'CRITICO' | 'NO_APLICA';

export interface ClinicalResult {
  id: string;
  order_test_id: string;
  version: number;
  status: ResultStatus;
  technician_id: string;
  validated_by?: string | null;
  validation_date?: string | null;
  technician_notes?: string | null;
  validation_notes?: string | null;
  is_latest: boolean;
  previous_version_id?: string | null;
  created_at: string;
  updated_at: string;
  // Relaciones
  values?: ResultValue[];
  technician?: UserProfile;
  validator?: UserProfile;
}

export interface ResultValue {
  id: string;
  result_id: string;
  parameter_id: string;
  numeric_value?: number | null;
  text_value?: string | null;
  qualitative_value?: string | null;
  reference_range_id?: string | null;
  indicator: ResultIndicator;
  notes?: string | null;
  created_at?: string;
  // Relaciones
  parameter?: StudyParameter;
  reference_range?: ReferenceRange;
}

export interface SaveResultPayload {
  order_test_id: string;
  status: ResultStatus;
  technician_notes?: string;
  validation_notes?: string;
  values: {
    parameter_id: string;
    numeric_value?: number | null;
    text_value?: string | null;
    qualitative_value?: string | null;
    reference_range_id?: string | null;
    indicator: ResultIndicator;
    notes?: string;
  }[];
}
