-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 01: MODELO RELACIONAL DE BASE DE DATOS
-- ==============================================================================

-- Habilitar extensión UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. TABLA: laboratory_settings (Configuración General del Laboratorio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.laboratory_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_name VARCHAR(150) NOT NULL DEFAULT 'Laboratorio Clínico BioLab',
    lab_slogan VARCHAR(255) DEFAULT 'Precisión y Confianza en Diagnóstico Clínico',
    tax_id VARCHAR(50) DEFAULT '12345678-9',
    address TEXT DEFAULT 'Ciudad de Guatemala, Guatemala',
    phone VARCHAR(50) DEFAULT '+502 2200-0000',
    email VARCHAR(100) DEFAULT 'contacto@biolabclinico.com',
    website VARCHAR(100) DEFAULT 'https://biolabclinico.com',
    logo_url TEXT,
    result_footer_text TEXT DEFAULT 'Los resultados emitidos corresponden exclusivamente a la muestra analizada y deben ser correlacionados clínicamente por su médico tratante.',
    currency_symbol VARCHAR(10) NOT NULL DEFAULT 'Q',
    order_prefix VARCHAR(10) NOT NULL DEFAULT 'ORD-',
    patient_prefix VARCHAR(10) NOT NULL DEFAULT 'PAC-',
    study_prefix VARCHAR(10) NOT NULL DEFAULT 'EST-',
    profile_prefix VARCHAR(10) NOT NULL DEFAULT 'PERF-',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 2. TABLA: user_profiles (Perfiles y Roles de Usuarios vinculados a Supabase Auth)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('ADMIN', 'RECEPCIONISTA', 'TECNICO')),
    license_number VARCHAR(50), -- Colegiado / Registro profesional para técnicos/médicos
    digital_signature_url TEXT, -- Firma digital para informes de resultados
    phone VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_active ON public.user_profiles(is_active);

-- ==============================================================================
-- 3. TABLA: patients (Pacientes del Laboratorio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(30) NOT NULL UNIQUE,
    first_names VARCHAR(100) NOT NULL,
    last_names VARCHAR(100) NOT NULL,
    birth_date DATE NOT NULL,
    gender VARCHAR(1) NOT NULL CHECK (gender IN ('M', 'F')),
    phone VARCHAR(50),
    email VARCHAR(100),
    address TEXT,
    identification_document VARCHAR(50), -- DPI o pasaporte
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_patients_code ON public.patients(code);
CREATE INDEX IF NOT EXISTS idx_patients_names ON public.patients(last_names, first_names);
CREATE INDEX IF NOT EXISTS idx_patients_active ON public.patients(is_active);

-- ==============================================================================
-- 4. TABLA: study_categories (Categorías / Secciones del Laboratorio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.study_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_categories_order ON public.study_categories(display_order);

-- ==============================================================================
-- 5. TABLA: studies (Catálogo de Estudios Clínicos Individuales)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.studies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.study_categories(id) ON DELETE RESTRICT,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    individual_price NUMERIC(12,2) NOT NULL CHECK (individual_price >= 0),
    allowed_gender VARCHAR(10) NOT NULL DEFAULT 'AMBOS' CHECK (allowed_gender IN ('M', 'F', 'AMBOS')),
    sample_type VARCHAR(100) NOT NULL, -- Sangre total, Suero, Plasma, Orina, Heces, etc.
    preparation_instructions TEXT,     -- Ayuno 8h, Primera orina de la mañana, etc.
    estimated_time_hours NUMERIC(6,1) NOT NULL DEFAULT 2.0 CHECK (estimated_time_hours >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studies_category ON public.studies(category_id);
CREATE INDEX IF NOT EXISTS idx_studies_code ON public.studies(code);
CREATE INDEX IF NOT EXISTS idx_studies_gender ON public.studies(allowed_gender);
CREATE INDEX IF NOT EXISTS idx_studies_active ON public.studies(is_active);

-- ==============================================================================
-- 6. TABLA: study_profiles (Perfiles / Paquetes Clínicos)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.study_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    allowed_gender VARCHAR(10) NOT NULL DEFAULT 'AMBOS' CHECK (allowed_gender IN ('M', 'F', 'AMBOS')),
    pricing_mode VARCHAR(20) NOT NULL DEFAULT 'SPECIAL_PRICE' CHECK (pricing_mode IN ('SPECIAL_PRICE', 'AUTO_SUM')),
    special_price NUMERIC(12,2) CHECK (special_price IS NULL OR special_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT chk_pricing_mode CHECK (
        (pricing_mode = 'SPECIAL_PRICE' AND special_price IS NOT NULL) OR
        (pricing_mode = 'AUTO_SUM')
    )
);

CREATE INDEX IF NOT EXISTS idx_profiles_code ON public.study_profiles(code);
CREATE INDEX IF NOT EXISTS idx_profiles_gender ON public.study_profiles(allowed_gender);
CREATE INDEX IF NOT EXISTS idx_profiles_active ON public.study_profiles(is_active);

-- ==============================================================================
-- 7. TABLA: profile_studies (Relación Muchos a Muchos: Perfiles y Estudios)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profile_studies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID NOT NULL REFERENCES public.study_profiles(id) ON DELETE CASCADE,
    study_id UUID NOT NULL REFERENCES public.studies(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_profile_study UNIQUE (profile_id, study_id)
);

CREATE INDEX IF NOT EXISTS idx_profile_studies_profile ON public.profile_studies(profile_id);
CREATE INDEX IF NOT EXISTS idx_profile_studies_study ON public.profile_studies(study_id);

-- ==============================================================================
-- 8. TABLA: study_parameters (Parámetros / Analitos de un Estudio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.study_parameters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    study_id UUID NOT NULL REFERENCES public.studies(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    data_type VARCHAR(30) NOT NULL CHECK (data_type IN ('NUMERIC', 'TEXT', 'QUALITATIVE', 'POSITIVE_NEGATIVE', 'REACTIVE_NON_REACTIVE')),
    unit VARCHAR(50), -- mg/dL, g/dL, %, mm/h, etc.
    display_order INT NOT NULL DEFAULT 0,
    is_required BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_study_parameter_code UNIQUE (study_id, code)
);

CREATE INDEX IF NOT EXISTS idx_parameters_study ON public.study_parameters(study_id);
CREATE INDEX IF NOT EXISTS idx_parameters_order ON public.study_parameters(display_order);

-- ==============================================================================
-- 9. TABLA: reference_ranges (Valores de Referencia por Parámetro)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.reference_ranges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parameter_id UUID NOT NULL REFERENCES public.study_parameters(id) ON DELETE CASCADE,
    gender VARCHAR(10) NOT NULL DEFAULT 'AMBOS' CHECK (gender IN ('M', 'F', 'AMBOS')),
    age_min_years INT NOT NULL DEFAULT 0 CHECK (age_min_years >= 0),
    age_max_years INT NOT NULL DEFAULT 150 CHECK (age_max_years >= age_min_years),
    min_value NUMERIC(12,4),
    max_value NUMERIC(12,4),
    critical_low NUMERIC(12,4),
    critical_high NUMERIC(12,4),
    expected_text TEXT, -- Para cualitativos, ej: "Negativo", "No reactivo"
    unit VARCHAR(50),
    analytical_method VARCHAR(150),
    condition_notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_reference_param ON public.reference_ranges(parameter_id);
CREATE INDEX IF NOT EXISTS idx_reference_gender_age ON public.reference_ranges(gender, age_min_years, age_max_years);

-- ==============================================================================
-- 10. TABLA: orders (Órdenes de Laboratorio Clínico)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(30) NOT NULL UNIQUE,
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
    created_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (discount >= 0),
    total NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (total >= 0),
    amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (amount_paid >= 0),
    balance_due NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (balance_due >= 0),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (payment_status IN ('PENDIENTE', 'PARCIAL', 'PAGADO')),
    test_status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (test_status IN ('PENDIENTE', 'EN_PROCESO', 'COMPLETADO', 'VALIDADO', 'ENTREGADO')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    deleted_at TIMESTAMPTZ NULL -- Eliminación lógica (no física)
);

CREATE INDEX IF NOT EXISTS idx_orders_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_patient ON public.orders(patient_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_test_status ON public.orders(test_status);

-- ==============================================================================
-- 11. TABLA: order_items (Conceptos Comerciales Facturados en la Orden)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('STUDY', 'PROFILE')),
    study_id UUID REFERENCES public.studies(id) ON DELETE RESTRICT,
    profile_id UUID REFERENCES public.study_profiles(id) ON DELETE RESTRICT,
    item_name VARCHAR(150) NOT NULL,
    charged_price NUMERIC(12,2) NOT NULL CHECK (charged_price >= 0),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (discount >= 0),
    total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT chk_order_item_target CHECK (
        (item_type = 'STUDY' AND study_id IS NOT NULL AND profile_id IS NULL) OR
        (item_type = 'PROFILE' AND profile_id IS NOT NULL AND study_id IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- ==============================================================================
-- 12. TABLA: order_tests (Estudios Clínicos Reales que se Procesan en Laboratorio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.order_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    study_id UUID NOT NULL REFERENCES public.studies(id) ON DELETE RESTRICT,
    profile_id UUID REFERENCES public.study_profiles(id) ON DELETE SET NULL, -- Si vino por perfil
    status VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (status IN ('PENDIENTE', 'EN_PROCESO', 'BORRADOR', 'COMPLETADO', 'VALIDADO', 'ENTREGADO')),
    sample_collected_at TIMESTAMPTZ,
    sample_collector_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    completed_at TIMESTAMPTZ,
    validated_at TIMESTAMPTZ,
    validated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_order_study UNIQUE (order_id, study_id) -- Un estudio clínico no se duplica en una orden
);

CREATE INDEX IF NOT EXISTS idx_order_tests_order ON public.order_tests(order_id);
CREATE INDEX IF NOT EXISTS idx_order_tests_study ON public.order_tests(study_id);
CREATE INDEX IF NOT EXISTS idx_order_tests_status ON public.order_tests(status);

-- ==============================================================================
-- 13. TABLA: payments (Pagos y Abonos Registrados)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(30) NOT NULL CHECK (payment_method IN ('EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'OTROS')),
    reference_code VARCHAR(100),
    notes TEXT,
    received_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    payment_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_patient ON public.payments(patient_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON public.payments(payment_date);

-- ==============================================================================
-- 14. TABLA: results (Encabezado y Versión de Resultados de un Estudio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_test_id UUID NOT NULL REFERENCES public.order_tests(id) ON DELETE CASCADE,
    version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
    status VARCHAR(20) NOT NULL DEFAULT 'BORRADOR' CHECK (status IN ('BORRADOR', 'COMPLETADO', 'VALIDADO')),
    technician_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    validated_by UUID REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    validation_date TIMESTAMPTZ,
    technician_notes TEXT,
    validation_notes TEXT,
    is_latest BOOLEAN NOT NULL DEFAULT true,
    previous_version_id UUID REFERENCES public.results(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_test_version UNIQUE (order_test_id, version)
);

CREATE INDEX IF NOT EXISTS idx_results_order_test ON public.results(order_test_id);
CREATE INDEX IF NOT EXISTS idx_results_latest ON public.results(order_test_id, is_latest);

-- ==============================================================================
-- 15. TABLA: result_values (Valores Detallados de Parámetros en un Resultado)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.result_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    result_id UUID NOT NULL REFERENCES public.results(id) ON DELETE CASCADE,
    parameter_id UUID NOT NULL REFERENCES public.study_parameters(id) ON DELETE RESTRICT,
    numeric_value NUMERIC(12,4),
    text_value TEXT,
    qualitative_value VARCHAR(50),
    reference_range_id UUID REFERENCES public.reference_ranges(id) ON DELETE SET NULL,
    indicator VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (indicator IN ('NORMAL', 'BAJO', 'ALTO', 'CRITICO', 'NO_APLICA')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_result_parameter UNIQUE (result_id, parameter_id)
);

CREATE INDEX IF NOT EXISTS idx_result_values_result ON public.result_values(result_id);
CREATE INDEX IF NOT EXISTS idx_result_values_param ON public.result_values(parameter_id);

-- ==============================================================================
-- 16. TABLA: expenses (Gastos Operativos del Laboratorio)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    description VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('REACTIVOS', 'MATERIAL_MEDICO', 'MANTENIMIENTO', 'ALQUILER', 'SERVICIOS_BASICOS', 'SALARIOS', 'OTROS')),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    registered_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses(category);

-- ==============================================================================
-- 17. TABLA: documents (Comprobantes e Informes Clínicos Generados)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    document_type VARCHAR(30) NOT NULL CHECK (document_type IN ('COMPROBANTE_INGRESO', 'INFORME_RESULTADOS')),
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL, -- Ruta en Supabase Storage
    file_url TEXT NOT NULL,
    qr_code_content TEXT,
    version INT NOT NULL DEFAULT 1,
    generated_by UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_documents_order ON public.documents(order_id);
CREATE INDEX IF NOT EXISTS idx_documents_type ON public.documents(document_type);

-- ==============================================================================
-- 18. TABLA: audit_logs (Bitácora de Auditoría del Sistema)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name VARCHAR(50) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'VALIDATE', 'CANCEL')),
    old_data JSONB,
    new_data JSONB,
    performed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    performed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    ip_address VARCHAR(50)
);

CREATE INDEX IF NOT EXISTS idx_audit_table_record ON public.audit_logs(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_performed_at ON public.audit_logs(performed_at);
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 02: FUNCIONES TRANSACCIONALES, DISPARADORES Y REGLAS DE NEGOCIO
-- ==============================================================================

-- ==============================================================================
-- 1. FUNCIÓN GENÉRICA PARA ACTUALIZAR updated_at
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers de actualización de fecha
DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'laboratory_settings', 'user_profiles', 'patients', 'study_categories',
        'studies', 'study_profiles', 'study_parameters', 'reference_ranges',
        'orders', 'order_tests', 'results', 'expenses'
    ]
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS trg_update_timestamp ON public.%I;
            CREATE TRIGGER trg_update_timestamp
                BEFORE UPDATE ON public.%I
                FOR EACH ROW
                EXECUTE FUNCTION public.handle_updated_at();
        ', tbl, tbl);
    END LOOP;
END;
$$;

-- ==============================================================================
-- 2. FUNCIÓN DE SEGURIDAD: OBTENER ROL DEL USUARIO ACTUAL (Para RLS)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS VARCHAR AS $$
DECLARE
    v_role VARCHAR;
BEGIN
    SELECT role INTO v_role
    FROM public.user_profiles
    WHERE id = auth.uid() AND is_active = true;

    RETURN COALESCE(v_role, 'ANONYMOUS');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ==============================================================================
-- 3. SECUENCIAS Y GENERADORES DE CÓDIGOS CORRELATIVOS
-- ==============================================================================
CREATE SEQUENCE IF NOT EXISTS public.seq_patient_code START WITH 1;
CREATE SEQUENCE IF NOT EXISTS public.seq_order_number START WITH 1;
CREATE SEQUENCE IF NOT EXISTS public.seq_study_code START WITH 1;
CREATE SEQUENCE IF NOT EXISTS public.seq_profile_code START WITH 1;

CREATE OR REPLACE FUNCTION public.generate_patient_code()
RETURNS TEXT AS $$
DECLARE
    v_seq BIGINT;
    v_prefix TEXT;
BEGIN
    SELECT patient_prefix INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'PAC-');
    v_seq := nextval('public.seq_patient_code');
    RETURN v_prefix || LPAD(v_seq::text, 6, '0');
END;
$$ LANGUAGE plpgsql VOLATILE;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT AS $$
DECLARE
    v_seq BIGINT;
    v_prefix TEXT;
    v_date TEXT;
BEGIN
    SELECT order_prefix INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'ORD-');
    v_date := to_char(now(), 'YYYYMMDD');
    v_seq := nextval('public.seq_order_number');
    RETURN v_prefix || v_date || '-' || LPAD(v_seq::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE;

CREATE OR REPLACE FUNCTION public.generate_study_code()
RETURNS TEXT AS $$
DECLARE
    v_seq BIGINT;
    v_prefix TEXT;
BEGIN
    SELECT study_prefix INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'EST-');
    v_seq := nextval('public.seq_study_code');
    RETURN v_prefix || LPAD(v_seq::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE;

CREATE OR REPLACE FUNCTION public.generate_profile_code()
RETURNS TEXT AS $$
DECLARE
    v_seq BIGINT;
    v_prefix TEXT;
BEGIN
    SELECT profile_prefix INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'PERF-');
    v_seq := nextval('public.seq_profile_code');
    RETURN v_prefix || LPAD(v_seq::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE;

-- ==============================================================================
-- 4. FUNCIÓN TRANSACCIONAL: CREACIÓN DE ÓRDENES DE LABORATORIO
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.create_clinical_order(
    p_patient_id UUID,
    p_discount NUMERIC,
    p_notes TEXT,
    p_items JSONB -- Array de objetos: [{"item_type": "STUDY"|"PROFILE", "id": UUID, "custom_discount": 0}]
)
RETURNS JSONB AS $$
DECLARE
    v_order_id UUID;
    v_order_number TEXT;
    v_patient RECORD;
    v_item JSONB;
    v_item_type TEXT;
    v_target_id UUID;
    v_custom_discount NUMERIC;
    v_study RECORD;
    v_profile RECORD;
    v_item_price NUMERIC(12,2);
    v_item_total NUMERIC(12,2);
    v_subtotal NUMERIC(12,2) := 0.00;
    v_total_discount NUMERIC(12,2) := 0.00;
    v_final_total NUMERIC(12,2) := 0.00;
    v_rec_ps RECORD;
BEGIN
    -- 1. Validar paciente
    SELECT * INTO v_patient FROM public.patients WHERE id = p_patient_id AND is_active = true;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El paciente no existe o se encuentra inactivo.';
    END IF;

    -- 2. Generar número de orden
    v_order_number := public.generate_order_number();

    -- 3. Crear cabecera inicial de la orden
    INSERT INTO public.orders (
        order_number, patient_id, created_by, subtotal, discount, total, amount_paid, balance_due, payment_status, test_status, notes
    ) VALUES (
        v_order_number, p_patient_id, auth.uid(), 0, 0, 0, 0, 0, 'PENDIENTE', 'PENDIENTE', p_notes
    ) RETURNING id INTO v_order_id;

    -- 4. Iterar sobre cada item solicitado
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_item_type := v_item->>'item_type';
        v_target_id := (v_item->>'id')::UUID;
        v_custom_discount := COALESCE((v_item->>'custom_discount')::NUMERIC, 0.00);

        IF v_item_type = 'STUDY' THEN
            SELECT * INTO v_study FROM public.studies WHERE id = v_target_id AND is_active = true;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Estudio con ID % no disponible o inactivo.', v_target_id;
            END IF;

            -- Validar compatibilidad de sexo
            IF v_study.allowed_gender != 'AMBOS' AND v_study.allowed_gender != v_patient.gender THEN
                RAISE EXCEPTION 'El estudio % no es compatible con el sexo del paciente (%).', v_study.name, v_patient.gender;
            END IF;

            v_item_price := v_study.individual_price;
            v_item_total := GREATEST(0.00, v_item_price - v_custom_discount);
            v_subtotal := v_subtotal + v_item_price;
            v_total_discount := v_total_discount + v_custom_discount;

            -- Registrar en order_items
            INSERT INTO public.order_items (order_id, item_type, study_id, item_name, charged_price, discount, total)
            VALUES (v_order_id, 'STUDY', v_study.id, v_study.name, v_item_price, v_custom_discount, v_item_total);

            -- Registrar en order_tests (evitando duplicar con ON CONFLICT DO NOTHING)
            INSERT INTO public.order_tests (order_id, study_id, profile_id, status)
            VALUES (v_order_id, v_study.id, NULL, 'PENDIENTE')
            ON CONFLICT (order_id, study_id) DO NOTHING;

        ELSIF v_item_type = 'PROFILE' THEN
            SELECT * INTO v_profile FROM public.study_profiles WHERE id = v_target_id AND is_active = true;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Perfil con ID % no disponible o inactivo.', v_target_id;
            END IF;

            -- Validar sexo para el perfil
            IF v_profile.allowed_gender != 'AMBOS' AND v_profile.allowed_gender != v_patient.gender THEN
                RAISE EXCEPTION 'El perfil % no es compatible con el sexo del paciente (%).', v_profile.name, v_patient.gender;
            END IF;

            -- Determinar precio según modalidad
            IF v_profile.pricing_mode = 'SPECIAL_PRICE' THEN
                v_item_price := v_profile.special_price;
            ELSE
                SELECT COALESCE(SUM(s.individual_price), 0.00) INTO v_item_price
                FROM public.profile_studies ps
                JOIN public.studies s ON s.id = ps.study_id
                WHERE ps.profile_id = v_profile.id;
            END IF;

            v_item_total := GREATEST(0.00, v_item_price - v_custom_discount);
            v_subtotal := v_subtotal + v_item_price;
            v_total_discount := v_total_discount + v_custom_discount;

            -- Registrar en order_items
            INSERT INTO public.order_items (order_id, item_type, profile_id, item_name, charged_price, discount, total)
            VALUES (v_order_id, 'PROFILE', v_profile.id, v_profile.name, v_item_price, v_custom_discount, v_item_total);

            -- Expandir los estudios del perfil en order_tests
            FOR v_rec_ps IN (
                SELECT s.* FROM public.profile_studies ps
                JOIN public.studies s ON s.id = ps.study_id
                WHERE ps.profile_id = v_profile.id AND s.is_active = true
            )
            LOOP
                -- Insertar estudio; si ya estaba agregado no duplica el análisis
                INSERT INTO public.order_tests (order_id, study_id, profile_id, status)
                VALUES (v_order_id, v_rec_ps.id, v_profile.id, 'PENDIENTE')
                ON CONFLICT (order_id, study_id) DO NOTHING;
            END LOOP;

        ELSE
            RAISE EXCEPTION 'Tipo de item no válido: %', v_item_type;
        END IF;
    END LOOP;

    -- Aplicar descuento global de orden si existe
    v_total_discount := v_total_discount + COALESCE(p_discount, 0.00);
    v_final_total := GREATEST(0.00, v_subtotal - v_total_discount);

    -- Actualizar totales en la orden
    UPDATE public.orders
    SET subtotal = v_subtotal,
        discount = v_total_discount,
        total = v_final_total,
        balance_due = v_final_total
    WHERE id = v_order_id;

    -- Registrar auditoría
    INSERT INTO public.audit_logs (table_name, record_id, action, new_data, performed_by)
    VALUES ('orders', v_order_id, 'INSERT', jsonb_build_object('order_number', v_order_number, 'total', v_final_total), auth.uid());

    RETURN jsonb_build_object(
        'success', true,
        'order_id', v_order_id,
        'order_number', v_order_number,
        'subtotal', v_subtotal,
        'discount', v_total_discount,
        'total', v_final_total
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 5. FUNCIÓN TRANSACCIONAL: REGISTRO DE PAGOS / ABONOS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.register_payment(
    p_order_id UUID,
    p_amount NUMERIC,
    p_method VARCHAR,
    p_reference VARCHAR,
    p_notes TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_order RECORD;
    v_payment_id UUID;
    v_new_amount_paid NUMERIC(12,2);
    v_new_balance NUMERIC(12,2);
    v_new_status VARCHAR(20);
BEGIN
    -- Validar monto
    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'El monto del pago debe ser mayor a cero.';
    END IF;

    -- Bloquear y obtener orden
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La orden especificada no existe.';
    END IF;

    IF v_order.balance_due <= 0 THEN
        RAISE EXCEPTION 'Esta orden ya se encuentra totalmente cancelada.';
    END IF;

    IF p_amount > v_order.balance_due THEN
        RAISE EXCEPTION 'El monto ingresado (Q%) excede el saldo pendiente (Q%).', p_amount, v_order.balance_due;
    END IF;

    -- Insertar pago
    INSERT INTO public.payments (
        order_id, patient_id, amount, payment_method, reference_code, notes, received_by
    ) VALUES (
        p_order_id, v_order.patient_id, p_amount, p_method, p_reference, p_notes, auth.uid()
    ) RETURNING id INTO v_payment_id;

    -- Calcular nuevo balance
    v_new_amount_paid := v_order.amount_paid + p_amount;
    v_new_balance := GREATEST(0.00, v_order.total - v_new_amount_paid);

    IF v_new_balance = 0 THEN
        v_new_status := 'PAGADO';
    ELSE
        v_new_status := 'PARCIAL';
    END IF;

    -- Actualizar orden
    UPDATE public.orders
    SET amount_paid = v_new_amount_paid,
        balance_due = v_new_balance,
        payment_status = v_new_status
    WHERE id = p_order_id;

    -- Registrar auditoría
    INSERT INTO public.audit_logs (table_name, record_id, action, new_data, performed_by)
    VALUES ('payments', v_payment_id, 'INSERT', jsonb_build_object('order_id', p_order_id, 'amount', p_amount, 'balance_left', v_new_balance), auth.uid());

    RETURN jsonb_build_object(
        'success', true,
        'payment_id', v_payment_id,
        'amount_paid', v_new_amount_paid,
        'balance_due', v_new_balance,
        'payment_status', v_new_status
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 6. PROTECCIÓN CONTRA ELIMINACIÓN FÍSICA EN TABLAS CRÍTICAS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.prevent_physical_delete()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'No está permitida la eliminación física de registros en la tabla %. Utilice desactivación o borrado lógico.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_no_delete_orders BEFORE DELETE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.prevent_physical_delete();
CREATE TRIGGER trg_no_delete_payments BEFORE DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.prevent_physical_delete();
CREATE TRIGGER trg_no_delete_results BEFORE DELETE ON public.results FOR EACH ROW EXECUTE FUNCTION public.prevent_physical_delete();
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 03: POLÍTICAS DE SEGURIDAD ROW LEVEL SECURITY (RLS)
-- ==============================================================================

-- 1. Habilitar RLS en todas las tablas expuestas
ALTER TABLE public.laboratory_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_ranges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.result_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. POLÍTICAS: laboratory_settings
-- ==============================================================================
-- Lectura permitida a cualquier usuario autenticado
CREATE POLICY "settings_select_authenticated" ON public.laboratory_settings
    FOR SELECT TO authenticated USING (true);

-- Modificación solo permitida a ADMIN
CREATE POLICY "settings_modify_admin" ON public.laboratory_settings
    FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 3. POLÍTICAS: user_profiles
-- ==============================================================================
-- Cada usuario autenticado puede leer su propio perfil y el listado de personal activo
CREATE POLICY "user_profiles_select" ON public.user_profiles
    FOR SELECT TO authenticated USING (true);

-- El propio usuario puede actualizar su información básica (excepto rol)
CREATE POLICY "user_profiles_update_self" ON public.user_profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.get_current_user_role() = 'ADMIN');

-- Solo ADMIN puede insertar nuevos perfiles o administrarlos totalmente
CREATE POLICY "user_profiles_admin_all" ON public.user_profiles
    FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 4. POLÍTICAS: patients
-- ==============================================================================
CREATE POLICY "patients_select" ON public.patients
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "patients_insert" ON public.patients
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "patients_update" ON public.patients
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'))
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 5. POLÍTICAS: study_categories, studies, study_profiles, profile_studies
-- ==============================================================================
-- Lectura para todo el personal clínico
CREATE POLICY "categories_select" ON public.study_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "studies_select" ON public.studies FOR SELECT TO authenticated USING (true);
CREATE POLICY "study_profiles_select" ON public.study_profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profile_studies_select" ON public.profile_studies FOR SELECT TO authenticated USING (true);

-- Solo ADMIN puede crear, editar o eliminar catálogo
CREATE POLICY "categories_admin" ON public.study_categories FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "studies_admin" ON public.studies FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "study_profiles_admin" ON public.study_profiles FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "profile_studies_admin" ON public.profile_studies FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 6. POLÍTICAS: study_parameters, reference_ranges
-- ==============================================================================
CREATE POLICY "parameters_select" ON public.study_parameters FOR SELECT TO authenticated USING (true);
CREATE POLICY "ranges_select" ON public.reference_ranges FOR SELECT TO authenticated USING (true);

CREATE POLICY "parameters_admin" ON public.study_parameters FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "ranges_admin" ON public.reference_ranges FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 7. POLÍTICAS: orders, order_items, order_tests
-- ==============================================================================
CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "order_items_select" ON public.order_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "order_tests_select" ON public.order_tests FOR SELECT TO authenticated USING (true);

CREATE POLICY "orders_insert" ON public.orders FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_items_insert" ON public.order_items FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_tests_insert" ON public.order_tests FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_tests_update" ON public.order_tests FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO', 'RECEPCIONISTA'));

CREATE POLICY "orders_update_admin_recep" ON public.orders FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 8. POLÍTICAS: payments
-- ==============================================================================
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "payments_insert" ON public.payments FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 9. POLÍTICAS: results, result_values
-- ==============================================================================
CREATE POLICY "results_select" ON public.results FOR SELECT TO authenticated USING (true);
CREATE POLICY "result_values_select" ON public.result_values FOR SELECT TO authenticated USING (true);

CREATE POLICY "results_insert_technician" ON public.results FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "results_update_technician" ON public.results FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "result_values_insert" ON public.result_values FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "result_values_update" ON public.result_values FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

-- ==============================================================================
-- 10. POLÍTICAS: expenses
-- ==============================================================================
CREATE POLICY "expenses_select" ON public.expenses FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "expenses_all_admin" ON public.expenses FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 11. POLÍTICAS: documents
-- ==============================================================================
CREATE POLICY "documents_select" ON public.documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "documents_insert" ON public.documents FOR INSERT TO authenticated WITH CHECK (true);

-- ==============================================================================
-- 12. POLÍTICAS: audit_logs
-- ==============================================================================
CREATE POLICY "audit_select_admin" ON public.audit_logs FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 04: DATOS INICIALES Y CATÁLOGOS BASE (SEED DATA)
-- ==============================================================================

-- 1. Configuración del Laboratorio
INSERT INTO public.laboratory_settings (
    id, lab_name, lab_slogan, tax_id, address, phone, email, website, currency_symbol, order_prefix, patient_prefix, study_prefix, profile_prefix
) VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Laboratorio Clínico BioLab',
    'Excelencia diagnóstica, tecnología avanzada y calidez humana',
    '98765432-1',
    'Av. Las Américas 12-45, Zona 14, Edificio Clínico Nivel 3, Ciudad de Guatemala',
    '+502 2345-6789 / +502 5555-0199',
    'info@biolabdiagnostico.com',
    'https://biolabdiagnostico.com',
    'Q',
    'ORD-',
    'PAC-',
    'EST-',
    'PERF-'
) ON CONFLICT (id) DO NOTHING;

-- 2. Categorías de Estudios
INSERT INTO public.study_categories (id, name, description, display_order) VALUES
('10000000-0000-0000-0000-000000000001', 'Hematología', 'Análisis de elementos formes de la sangre y coagulación', 1),
('10000000-0000-0000-0000-000000000002', 'Bioquímica Clínica', 'Determinación cuantitativa de metabolitos y enzimas séricas', 2),
('10000000-0000-0000-0000-000000000003', 'Endocrinología', 'Pruebas hormonales y marcadores metabólicos', 3),
('10000000-0000-0000-0000-000000000004', 'Inmunología', 'Detección de anticuerpos, antígenos e inmunoglobulinas', 4),
('10000000-0000-0000-0000-000000000005', 'Urianálisis', 'Examen físico, químico y microscópico de orina', 5),
('10000000-0000-0000-0000-000000000006', 'Coprología', 'Examen físico, químico y parasitológico de heces', 6)
ON CONFLICT (name) DO NOTHING;

-- 3. Estudios Clínicos
INSERT INTO public.studies (id, category_id, code, name, description, individual_price, allowed_gender, sample_type, preparation_instructions, estimated_time_hours) VALUES
-- Hematología
('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'EST-0001', 'Hemograma Completo', 'Recuento eritrocitario, leucocitario, plaquetario y fórmula diferencial automatizada', 65.00, 'AMBOS', 'Sangre total con EDTA (Tubo lila)', 'No requiere ayuno estricto, preferible 4 horas', 2.0),
-- Bioquímica (Lípidos)
('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'EST-0002', 'Colesterol Total', 'Cuantificación enzimática de colesterol total en suero', 50.00, 'AMBOS', 'Suero (Tubo rojo o amarillo con gel)', 'Ayuno obligatorio de 10 a 12 horas', 2.0),
('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'EST-0003', 'Colesterol HDL', 'Lipoproteínas de alta densidad', 60.00, 'AMBOS', 'Suero (Tubo rojo o amarillo con gel)', 'Ayuno obligatorio de 10 a 12 horas', 2.0),
('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'EST-0004', 'Colesterol LDL', 'Lipoproteínas de baja densidad', 55.00, 'AMBOS', 'Suero (Tubo rojo o amarillo con gel)', 'Ayuno obligatorio de 10 a 12 horas', 2.0),
('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002', 'EST-0005', 'Triglicéridos', 'Cuantificación de triglicéridos en suero', 55.00, 'AMBOS', 'Suero (Tubo rojo o amarillo con gel)', 'Ayuno obligatorio de 12 horas, evitar alcohol 24h previas', 2.0),
-- Bioquímica (Renal)
('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000002', 'EST-0006', 'Creatinina Sérica', 'Evaluación de función de filtración glomerular', 45.00, 'AMBOS', 'Suero', 'Ayuno mínimo de 6 horas', 2.0),
('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000002', 'EST-0007', 'Ácido Úrico', 'Monitoreo metabólico de purinas', 35.00, 'AMBOS', 'Suero', 'Ayuno mínimo de 6 horas', 2.0),
('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000002', 'EST-0008', 'Nitrógeno de Urea (BUN)', 'Parámetro de función excretora renal', 40.00, 'AMBOS', 'Suero', 'Ayuno mínimo de 6 horas', 2.0),
('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000002', 'EST-0009', 'Urea', 'Cuantificación de urea sérica', 35.00, 'AMBOS', 'Suero', 'Ayuno mínimo de 6 horas', 2.0),
-- Bioquímica (Metabolismo Glucosa)
('20000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000002', 'EST-0010', 'Glucosa en Ayunas', 'Glicemia basal en suero o plasma fluorurado', 35.00, 'AMBOS', 'Suero o plasma con fluoruro', 'Ayuno estricto de 8 a 10 horas', 1.5),
-- Hormonales
('20000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000003', 'EST-0011', 'Estradiol (E2)', 'Cuantificación por quimioluminiscencia', 120.00, 'F', 'Suero', 'Registrar día del ciclo menstrual', 4.0),
('20000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000003', 'EST-0012', 'Progesterona', 'Cuantificación hormonal femenina', 120.00, 'F', 'Suero', 'Registrar día del ciclo menstrual', 4.0),
('20000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000003', 'EST-0013', 'Hormona Folículo Estimulante (FSH)', 'Gonadotropina hipofisaria', 110.00, 'AMBOS', 'Suero', 'Ayuno de 4 horas', 4.0),
('20000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000003', 'EST-0014', 'Hormona Luteinizante (LH)', 'Gonadotropina hipofisaria', 110.00, 'AMBOS', 'Suero', 'Ayuno de 4 horas', 4.0),
('20000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000003', 'EST-0015', 'Testosterona Total', 'Hormona androgénica principal', 130.00, 'M', 'Suero', 'Toma matutina obligatoria (entre 7:00 y 9:00 AM)', 4.0),
-- Orina
('20000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000005', 'EST-0016', 'Examen General de Orina (EGO)', 'Tira reactiva y sedimento urinario al microscopio', 40.00, 'AMBOS', 'Orina limpia matutina', 'Primera micción de la mañana, chorro medio en frasco estéril', 1.5)
ON CONFLICT (code) DO NOTHING;

-- 4. Parámetros de Hemograma Completo
INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required) VALUES
('20000000-0000-0000-0000-000000000001', 'HEM_LEUC', 'Leucocitos Totales', 'NUMERIC', '10^3/µL', 1, true),
('20000000-0000-0000-0000-000000000001', 'HEM_ERIT', 'Eritrocitos', 'NUMERIC', '10^6/µL', 2, true),
('20000000-0000-0000-0000-000000000001', 'HEM_HB', 'Hemoglobina', 'NUMERIC', 'g/dL', 3, true),
('20000000-0000-0000-0000-000000000001', 'HEM_HTO', 'Hematocrito', 'NUMERIC', '%', 4, true),
('20000000-0000-0000-0000-000000000001', 'HEM_PLAQ', 'Plaquetas', 'NUMERIC', '10^3/µL', 5, true),
('20000000-0000-0000-0000-000000000001', 'HEM_OBS', 'Morfología Celular / Observaciones', 'TEXT', NULL, 6, false)
ON CONFLICT (study_id, code) DO NOTHING;

-- 5. Parámetros de Glucosa y Renal
INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required) VALUES
('20000000-0000-0000-0000-000000000010', 'GLU_BASAL', 'Glucosa en Ayunas', 'NUMERIC', 'mg/dL', 1, true),
('20000000-0000-0000-0000-000000000006', 'CREAT_SER', 'Creatinina Sérica', 'NUMERIC', 'mg/dL', 1, true),
('20000000-0000-0000-0000-000000000007', 'AC_URICO', 'Ácido Úrico', 'NUMERIC', 'mg/dL', 1, true),
('20000000-0000-0000-0000-000000000008', 'BUN', 'Nitrógeno de Urea', 'NUMERIC', 'mg/dL', 1, true),
('20000000-0000-0000-0000-000000000009', 'UREA', 'Urea', 'NUMERIC', 'mg/dL', 1, true)
ON CONFLICT (study_id, code) DO NOTHING;

-- 6. Valores de Referencia para Hemoglobina, Glucosa y Renal
DO $$
DECLARE
    v_param_hb UUID;
    v_param_glu UUID;
    v_param_creat UUID;
BEGIN
    SELECT id INTO v_param_hb FROM public.study_parameters WHERE code = 'HEM_HB' LIMIT 1;
    SELECT id INTO v_param_glu FROM public.study_parameters WHERE code = 'GLU_BASAL' LIMIT 1;
    SELECT id INTO v_param_creat FROM public.study_parameters WHERE code = 'CREAT_SER' LIMIT 1;

    -- Hemoglobina Hombres
    IF v_param_hb IS NOT NULL THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit)
        VALUES (v_param_hb, 'M', 18, 120, 13.80, 17.20, 7.00, 20.00, 'g/dL');

        -- Hemoglobina Mujeres
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit)
        VALUES (v_param_hb, 'F', 18, 120, 12.10, 15.10, 7.00, 20.00, 'g/dL');
    END IF;

    -- Glucosa Adultos
    IF v_param_glu IS NOT NULL THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit)
        VALUES (v_param_glu, 'AMBOS', 18, 120, 70.00, 99.00, 45.00, 400.00, 'mg/dL');
    END IF;

    -- Creatinina
    IF v_param_creat IS NOT NULL THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit)
        VALUES 
        (v_param_creat, 'M', 18, 120, 0.70, 1.30, 'mg/dL'),
        (v_param_creat, 'F', 18, 120, 0.50, 1.10, 'mg/dL');
    END IF;
END $$;

-- 7. Perfiles / Paquetes Clínicos
INSERT INTO public.study_profiles (id, code, name, description, allowed_gender, pricing_mode, special_price) VALUES
-- Perfil Lipídico (Modalidad 1: Precio Especial Q180 vs Suma Q220)
('30000000-0000-0000-0000-000000000001', 'PERF-0001', 'Perfil Lipídico', 'Evaluación integral del riesgo cardiovascular (Colesterol Total, HDL, LDL, Triglicéridos)', 'AMBOS', 'SPECIAL_PRICE', 180.00),

-- Perfil Renal (Modalidad 2: Suma Automática Q155 = 45 + 35 + 40 + 35)
('30000000-0000-0000-0000-000000000002', 'PERF-0002', 'Perfil Renal', 'Evaluación de filtración y depuración renal (Creatinina, Ácido Úrico, BUN, Urea)', 'AMBOS', 'AUTO_SUM', NULL),

-- Perfil Hormonal Femenino (Modalidad 1: Precio Especial Q390 vs Suma Q460)
('30000000-0000-0000-0000-000000000003', 'PERF-0003', 'Perfil Hormonal Femenino', 'Panel ovárico e hipofisario femenino (Estradiol, Progesterona, FSH, LH)', 'F', 'SPECIAL_PRICE', 390.00),

-- Perfil Hormonal Masculino (Modalidad 1: Precio Especial Q300 vs Suma Q350)
('30000000-0000-0000-0000-000000000004', 'PERF-0004', 'Perfil Hormonal Masculino', 'Panel androgénico e hipofisario masculino (Testosterona Total, FSH, LH)', 'M', 'SPECIAL_PRICE', 300.00)
ON CONFLICT (code) DO NOTHING;

-- 8. Relación profile_studies
-- Perfil Lipídico
INSERT INTO public.profile_studies (profile_id, study_id) VALUES
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002'), -- Colesterol Total
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003'), -- HDL
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004'), -- LDL
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000005')  -- Triglicéridos
ON CONFLICT (profile_id, study_id) DO NOTHING;

-- Perfil Renal
INSERT INTO public.profile_studies (profile_id, study_id) VALUES
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006'), -- Creatinina
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000007'), -- Ácido Úrico
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000008'), -- BUN
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000009')  -- Urea
ON CONFLICT (profile_id, study_id) DO NOTHING;

-- Perfil Hormonal Femenino
INSERT INTO public.profile_studies (profile_id, study_id) VALUES
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000011'), -- Estradiol
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000012'), -- Progesterona
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000013'), -- FSH
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000014')  -- LH
ON CONFLICT (profile_id, study_id) DO NOTHING;

-- Perfil Hormonal Masculino
INSERT INTO public.profile_studies (profile_id, study_id) VALUES
('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000015'), -- Testosterona Total
('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000013'), -- FSH
('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000014')  -- LH
ON CONFLICT (profile_id, study_id) DO NOTHING;
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 05: DISPARADOR AUTOMÁTICO DE USUARIOS (Supabase Auth -> user_profiles)
-- ==============================================================================

-- Función para aprovisionar el perfil clínico al crearse un usuario en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'role', 'ADMIN'),
    true
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Disparador en auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 06: FUNCIÓN DE AUTO-PROVISIÓN DE PERFIL DE USUARIO
-- ==============================================================================

-- 1. Sincronizar todos los usuarios existentes en auth.users con user_profiles
INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
SELECT 
    id, 
    email, 
    COALESCE(raw_user_meta_data->>'full_name', split_part(email, '@', 1)), 
    'ADMIN', 
    true
FROM auth.users
ON CONFLICT (id) DO UPDATE 
SET role = 'ADMIN', is_active = true;

-- 2. Función RPC accesible para auto-aprovisionar perfil si falta
CREATE OR REPLACE FUNCTION public.ensure_user_profile()
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT;
  v_count INT;
  v_role VARCHAR(30) := 'ADMIN';
  v_profile RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;

  -- Si ya existe el perfil, retornarlo directamente
  SELECT * INTO v_profile FROM public.user_profiles WHERE id = v_user_id;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'profile', row_to_json(v_profile));
  END IF;

  -- Obtener email de auth.users
  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;

  -- Si ya hay usuarios registrados, asignar rol según lógica o ADMIN para los primeros
  SELECT count(*) INTO v_count FROM public.user_profiles;
  IF v_count > 0 THEN
    v_role := 'RECEPCIONISTA';
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
  VALUES (
    v_user_id,
    COALESCE(v_email, 'usuario@biolab.com'),
    split_part(COALESCE(v_email, 'Personal Clínico'), '@', 1),
    v_role,
    true
  )
  RETURNING * INTO v_profile;

  RETURN jsonb_build_object('success', true, 'profile', row_to_json(v_profile));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Permitir ejecución a usuarios autenticados
GRANT EXECUTE ON FUNCTION public.ensure_user_profile() TO authenticated;
-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 07: CORRECCIÓN Y SINCRONIZACIÓN DINÁMICA DE GENERADORES DE CÓDIGO
-- ==============================================================================

-- 1. Generador Robusto de Códigos de Estudio
CREATE OR REPLACE FUNCTION public.generate_study_code()
RETURNS TEXT AS $$
DECLARE
    v_prefix TEXT;
    v_max_num INT;
BEGIN
    SELECT COALESCE(study_prefix, 'EST-') INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'EST-');

    -- Extraer el número más alto existente en la tabla studies
    SELECT COALESCE(MAX(
        CASE 
            WHEN code ~ ('^' || v_prefix || '[0-9]+$') 
            THEN SUBSTRING(code FROM LENGTH(v_prefix) + 1)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1 INTO v_max_num
    FROM public.studies;

    -- Sincronizar la secuencia
    PERFORM setval('public.seq_study_code', v_max_num, false);

    RETURN v_prefix || LPAD(v_max_num::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- 2. Generador Robusto de Códigos de Perfil
CREATE OR REPLACE FUNCTION public.generate_profile_code()
RETURNS TEXT AS $$
DECLARE
    v_prefix TEXT;
    v_max_num INT;
BEGIN
    SELECT COALESCE(profile_prefix, 'PERF-') INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'PERF-');

    SELECT COALESCE(MAX(
        CASE 
            WHEN code ~ ('^' || v_prefix || '[0-9]+$') 
            THEN SUBSTRING(code FROM LENGTH(v_prefix) + 1)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1 INTO v_max_num
    FROM public.study_profiles;

    PERFORM setval('public.seq_profile_code', v_max_num, false);

    RETURN v_prefix || LPAD(v_max_num::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- 3. Generador Robusto de Códigos de Paciente
CREATE OR REPLACE FUNCTION public.generate_patient_code()
RETURNS TEXT AS $$
DECLARE
    v_prefix TEXT;
    v_max_num INT;
BEGIN
    SELECT COALESCE(patient_prefix, 'PAC-') INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'PAC-');

    SELECT COALESCE(MAX(
        CASE 
            WHEN code ~ ('^' || v_prefix || '[0-9]+$') 
            THEN SUBSTRING(code FROM LENGTH(v_prefix) + 1)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1 INTO v_max_num
    FROM public.patients;

    PERFORM setval('public.seq_patient_code', v_max_num, false);

    RETURN v_prefix || LPAD(v_max_num::text, 6, '0');
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- 4. Generador Robusto de Número de Orden (Por día YYYYMMDD)
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT AS $$
DECLARE
    v_prefix TEXT;
    v_date TEXT;
    v_today_prefix TEXT;
    v_max_num INT;
BEGIN
    SELECT COALESCE(order_prefix, 'ORD-') INTO v_prefix FROM public.laboratory_settings LIMIT 1;
    v_prefix := COALESCE(v_prefix, 'ORD-');
    v_date := to_char(now(), 'YYYYMMDD');
    v_today_prefix := v_prefix || v_date || '-';

    SELECT COALESCE(MAX(
        CASE 
            WHEN order_number ~ ('^' || v_today_prefix || '[0-9]+$') 
            THEN SUBSTRING(order_number FROM LENGTH(v_today_prefix) + 1)::INTEGER 
            ELSE 0 
        END
    ), 0) + 1 INTO v_max_num
    FROM public.orders;

    RETURN v_today_prefix || LPAD(v_max_num::text, 4, '0');
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;
