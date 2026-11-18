export type AllowedGender = 'M' | 'F' | 'AMBOS';
export type PricingMode = 'SPECIAL_PRICE' | 'AUTO_SUM';
export type ParameterDataType = 'NUMERIC' | 'TEXT' | 'QUALITATIVE' | 'POSITIVE_NEGATIVE' | 'REACTIVE_NON_REACTIVE';

export interface StudyCategory {
  id: string;
  name: string;
  description?: string;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Study {
  id: string;
  category_id: string;
  code: string;
  name: string;
  description?: string;
  individual_price: number;
  allowed_gender: AllowedGender;
  sample_type: string;
  preparation_instructions?: string;
  estimated_time_hours: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  category?: StudyCategory;
  parameters?: StudyParameter[];
}

export interface StudyProfile {
  id: string;
  code: string;
  name: string;
  description?: string;
  allowed_gender: AllowedGender;
  pricing_mode: PricingMode;
  special_price?: number | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  // Relacionados
  studies?: Study[];
  calculated_price?: number;
}

export interface ProfileStudy {
  id?: string;
  profile_id: string;
  study_id: string;
  created_at?: string;
  study?: Study;
}

export interface StudyParameter {
  id: string;
  study_id: string;
  code: string;
  name: string;
  data_type: ParameterDataType;
  unit?: string;
  display_order: number;
  is_required: boolean;
  created_at?: string;
  updated_at?: string;
  reference_ranges?: ReferenceRange[];
}

export interface ReferenceRange {
  id: string;
  parameter_id: string;
  gender: AllowedGender;
  age_min_years: number;
  age_max_years: number;
  min_value?: number | null;
  max_value?: number | null;
  critical_low?: number | null;
  critical_high?: number | null;
  expected_text?: string | null;
  unit?: string;
  analytical_method?: string;
  condition_notes?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}
