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
