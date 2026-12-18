-- Agregar campo NIT (opcional) a la tabla de pacientes
ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS nit VARCHAR(30);

CREATE INDEX IF NOT EXISTS idx_patients_nit ON public.patients(nit);

-- Recargar caché de esquema de PostgREST
NOTIFY pgrst, 'reload schema';
