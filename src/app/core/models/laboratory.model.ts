export interface LaboratorySettings {
  id: string;
  lab_name: string;
  lab_slogan?: string;
  tax_id?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo_url?: string;
  result_footer_text?: string;
  currency_symbol: string;
  order_prefix: string;
  patient_prefix: string;
  study_prefix: string;
  profile_prefix: string;
  created_at?: string;
  updated_at?: string;
}
