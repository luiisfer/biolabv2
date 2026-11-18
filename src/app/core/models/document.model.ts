export type DocumentType = 'COMPROBANTE_INGRESO' | 'INFORME_RESULTADOS';

export interface LabDocument {
  id: string;
  order_id: string;
  document_type: DocumentType;
  file_name: string;
  file_path: string;
  file_url: string;
  qr_code_content?: string;
  version: number;
  generated_by: string;
  created_at: string;
}
