-- ==============================================================================
-- MIGRACIÓN 20261214000002: ASEGURAR EXAMEN GENERAL DE ORINA (EGO) Y AGREGAR EXAMEN GENERAL DE HECES
-- ==============================================================================

DO $$
DECLARE
    v_cat_orina UUID := '10000000-0000-0000-0000-000000000005';
    v_cat_heces UUID := '10000000-0000-0000-0000-000000000006';
    v_study_heces UUID;
    v_param_id UUID;
BEGIN
    -- 1. Asegurar categoría de Urianálisis y Coprología
    INSERT INTO public.study_categories (id, name, description, display_order)
    VALUES
      (v_cat_orina, 'Urianálisis', 'Examen físico, químico y microscópico de orina', 5),
      (v_cat_heces, 'Coprología', 'Examen físico, químico y parasitológico de heces', 6)
    ON CONFLICT (id) DO NOTHING;

    -- 2. Asegurar Examen General de Orina (EGO)
    INSERT INTO public.studies (id, category_id, code, name, description, individual_price, allowed_gender, sample_type, preparation_instructions, estimated_time_hours, is_active)
    VALUES (
      '20000000-0000-0000-0000-000000000016',
      v_cat_orina,
      'EST-0016',
      'Examen General de Orina (EGO)',
      'Tira reactiva y sedimento urinario al microscopio',
      40.00,
      'AMBOS',
      'Orina limpia matutina',
      'Primera micción de la mañana, chorro medio en frasco estéril',
      1.5,
      true
    )
    ON CONFLICT (code) DO NOTHING;

    -- 3. Insertar Examen General de Heces (Coprológico) con código dinámico libre si no existe
    SELECT id INTO v_study_heces FROM public.studies WHERE name ILIKE '%Heces%' LIMIT 1;

    IF v_study_heces IS NULL THEN
        DECLARE
            v_next_num INT;
            v_next_code VARCHAR(30);
        BEGIN
            SELECT COALESCE(MAX(NULLIF(regexp_replace(code, '\D', '', 'g'), '')::INT), 16) + 1
            INTO v_next_num
            FROM public.studies
            WHERE code ~ '^EST-\d+$';

            v_next_code := 'EST-' || LPAD(v_next_num::TEXT, 4, '0');

            INSERT INTO public.studies (category_id, code, name, description, individual_price, allowed_gender, sample_type, preparation_instructions, estimated_time_hours, is_active)
            VALUES (
              v_cat_heces,
              v_next_code,
              'Examen General de Heces (Coprológico)',
              'Examen físico, microscópico y parasitológico de heces',
              40.00,
              'AMBOS',
              'Heces frescas en recipiente estéril',
              'Recolectar muestra reciente de heces en frasco estéril limpio y seco; evitar contaminación con orina.',
              1.5,
              true
            )
            RETURNING id INTO v_study_heces;
        END;
    END IF;

    IF v_study_heces IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required) VALUES
        (v_study_heces, 'HECES_COLOR', 'Color', 'TEXT', NULL, 1, true),
        (v_study_heces, 'HECES_CONSISTENCIA', 'Consistencia', 'TEXT', NULL, 2, true),
        (v_study_heces, 'HECES_MOCO', 'Moco', 'POSITIVE_NEGATIVE', NULL, 3, true),
        (v_study_heces, 'HECES_SANGRE', 'Sangre Macroscópica / Oculta', 'POSITIVE_NEGATIVE', NULL, 4, true),
        (v_study_heces, 'HECES_LEUCOCITOS', 'Leucocitos', 'TEXT', '/campo', 5, true),
        (v_study_heces, 'HECES_ERITROCITOS', 'Eritrocitos', 'TEXT', '/campo', 6, true),
        (v_study_heces, 'HECES_PARASITOS', 'Parásitos / Huevos / Quistes', 'POSITIVE_NEGATIVE', NULL, 7, true),
        (v_study_heces, 'HECES_LEVADURAS', 'Levaduras', 'POSITIVE_NEGATIVE', NULL, 8, true),
        (v_study_heces, 'HECES_RESTOS', 'Restos Alimenticios', 'TEXT', NULL, 9, false)
        ON CONFLICT (study_id, code) DO NOTHING;

        -- Rangos de referencia para Examen General de Heces
        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_heces AND code = 'HECES_COLOR' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'Café / Marrón', 'Examen físico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_heces AND code = 'HECES_CONSISTENCIA' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'Blanda / Formada', 'Examen físico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_heces AND code = 'HECES_LEUCOCITOS' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'No se observan (0-2 / campo)', 'Examen microscópico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_heces AND code = 'HECES_ERITROCITOS' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'No se observan', 'Examen microscópico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_heces AND code = 'HECES_RESTOS' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'Escasos', 'Examen microscópico');
        END IF;

        -- Cualitativos de Heces (NEGATIVO esperado)
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text)
        SELECT sp.id, 'AMBOS', 0, 120, 'NEGATIVO'
        FROM public.study_parameters sp
        WHERE sp.study_id = v_study_heces
          AND sp.code IN ('HECES_MOCO', 'HECES_SANGRE', 'HECES_PARASITOS', 'HECES_LEVADURAS')
          AND NOT EXISTS (SELECT 1 FROM public.reference_ranges rr WHERE rr.parameter_id = sp.id);
    END IF;
END $$;
