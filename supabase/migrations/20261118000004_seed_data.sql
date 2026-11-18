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
