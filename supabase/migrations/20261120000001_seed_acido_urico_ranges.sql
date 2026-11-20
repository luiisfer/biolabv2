-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 20261120000001: RANGOS DE REFERENCIA EXACTOS PARA ÁCIDO ÚRICO EN SANGRE
-- ==============================================================================

DO $$
DECLARE
    v_study_id UUID;
    v_param_id UUID;
BEGIN
    -- 1. Buscar o verificar el estudio de Ácido Úrico
    SELECT id INTO v_study_id 
    FROM public.studies 
    WHERE code = 'EST-0007' OR name ILIKE '%Ácido Úrico%' OR name ILIKE '%Acido Urico%'
    LIMIT 1;

    -- Si no existe, crear el estudio
    IF v_study_id IS NULL THEN
        INSERT INTO public.studies (
            code, name, description, individual_price, allowed_gender, sample_type, preparation_instructions, estimated_time_hours
        ) VALUES (
            'EST-0007',
            'Ácido Úrico en Sangre',
            'Monitoreo metabólico de purinas y evaluación de hiperuricemia/hipouricemia',
            35.00,
            'AMBOS',
            'Suero (Tubo rojo o amarillo con gel)',
            'Ayuno mínimo de 6 a 8 horas',
            2.0
        ) RETURNING id INTO v_study_id;
    ELSE
        -- Asegurar el nombre completo
        UPDATE public.studies
        SET name = 'Ácido Úrico en Sangre',
            sample_type = 'Suero (Tubo rojo o amarillo con gel)'
        WHERE id = v_study_id;
    END IF;

    -- 2. Buscar o crear el parámetro AC_URICO
    SELECT id INTO v_param_id 
    FROM public.study_parameters 
    WHERE study_id = v_study_id AND (code = 'AC_URICO' OR name ILIKE '%Ácido Úrico%' OR name ILIKE '%Acido Urico%')
    LIMIT 1;

    IF v_param_id IS NULL THEN
        INSERT INTO public.study_parameters (
            study_id, code, name, data_type, unit, display_order, is_required
        ) VALUES (
            v_study_id, 'AC_URICO', 'Ácido Úrico', 'NUMERIC', 'mg/dL', 1, true
        ) RETURNING id INTO v_param_id;
    ELSE
        UPDATE public.study_parameters
        SET unit = 'mg/dL', data_type = 'NUMERIC'
        WHERE id = v_param_id;
    END IF;

    -- 3. Limpiar rangos anteriores del parámetro para evitar duplicaciones
    DELETE FROM public.reference_ranges WHERE parameter_id = v_param_id;

    -- 4. Insertar los 3 rangos exactos solicitados:
    -- A) Hombres adultos (sangre): Rango habitual 3.4 – 7.0 mg/dL | Alto > 7.0 mg/dL | Bajo <= 2.0 mg/dL
    INSERT INTO public.reference_ranges (
        parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes, is_active
    ) VALUES (
        v_param_id, 'M', 18, 120, 3.40, 7.00, 2.00, 7.01, 'mg/dL', 'Hombres adultos (sangre) - Rango habitual: 3.4 – 7.0 mg/dL | Hiperuricemia: > 7.0 mg/dL | Hipouricemia: ≤ 2.0 mg/dL', true
    );

    -- B) Mujeres adultas (sangre): Rango habitual 2.4 – 6.0 mg/dL | Alto > 6.0 mg/dL | Bajo <= 2.0 mg/dL
    INSERT INTO public.reference_ranges (
        parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes, is_active
    ) VALUES (
        v_param_id, 'F', 18, 120, 2.40, 6.00, 2.00, 6.01, 'mg/dL', 'Mujeres adultas (sangre) - Rango habitual: 2.4 – 6.0 mg/dL | Hiperuricemia: > 6.0 mg/dL | Hipouricemia: ≤ 2.0 mg/dL', true
    );

    -- C) Niños (sangre): Rango habitual 2.0 – 5.5 mg/dL | Alto > 5.5 mg/dL | Bajo < 2.0 mg/dL
    INSERT INTO public.reference_ranges (
        parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes, is_active
    ) VALUES (
        v_param_id, 'AMBOS', 0, 17, 2.00, 5.50, 1.99, 5.51, 'mg/dL', 'Niños (sangre) - Rango habitual: 2.0 – 5.5 mg/dL | Hiperuricemia: > 5.5 mg/dL | Hipouricemia: < 2.0 mg/dL', true
    );

END $$;
