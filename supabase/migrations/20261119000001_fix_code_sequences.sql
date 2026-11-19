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
