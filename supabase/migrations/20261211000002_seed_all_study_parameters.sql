-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 20261211000002: PARÁMETROS Y RANGOS DE REFERENCIA PARA TODOS LOS ESTUDIOS
-- Basado en valores de referencia clínicos estándar internacionales (Mayo Clinic / MedlinePlus / IFCC)
-- ==============================================================================

DO $$
DECLARE
    v_study_id UUID;
    v_param_id UUID;
BEGIN
    -- ==========================================================================
    -- 1. COMPLETAR RANGOS DEL HEMOGRAMA COMPLETO (EST-0001)
    -- ==========================================================================
    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'HEM_LEUC' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes)
        VALUES
        (v_param_id, 'AMBOS', 18, 120, 4.50, 11.00, 2.00, 30.00, '10^3/µL', 'Adultos - Leucocitos totales'),
        (v_param_id, 'AMBOS', 0, 17, 5.00, 13.50, 2.00, 30.00, '10^3/µL', 'Pediátrico - Leucocitos totales');
    END IF;

    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'HEM_ERIT' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
        VALUES
        (v_param_id, 'M', 18, 120, 4.70, 6.10, '10^6/µL', 'Hombres adultos'),
        (v_param_id, 'F', 18, 120, 4.20, 5.40, '10^6/µL', 'Mujeres adultas'),
        (v_param_id, 'AMBOS', 0, 17, 4.00, 5.50, '10^6/µL', 'Niños y adolescentes');
    END IF;

    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'HEM_HTO' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes)
        VALUES
        (v_param_id, 'M', 18, 120, 40.70, 50.30, 20.00, 60.00, '%', 'Hombres adultos'),
        (v_param_id, 'F', 18, 120, 36.10, 44.30, 20.00, 60.00, '%', 'Mujeres adultas'),
        (v_param_id, 'AMBOS', 0, 17, 34.00, 44.00, 20.00, 60.00, '%', 'Niños y adolescentes');
    END IF;

    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'HEM_PLAQ' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, critical_high, unit, condition_notes)
        VALUES
        (v_param_id, 'AMBOS', 0, 120, 150.00, 450.00, 50.00, 1000.00, '10^3/µL', 'Población general');
    END IF;

    -- ==========================================================================
    -- 2. COLESTEROL TOTAL (EST-0002)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0002' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'COL_TOTAL', 'Colesterol Total', 'NUMERIC', 'mg/dL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'COL_TOTAL' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_high, unit, condition_notes)
            VALUES
            (v_param_id, 'AMBOS', 18, 120, 100.00, 199.90, 240.00, 'mg/dL', 'Deseable < 200 mg/dL | Límite alto: 200-239 | Alto >= 240 mg/dL'),
            (v_param_id, 'AMBOS', 0, 17, 100.00, 170.00, 200.00, 'mg/dL', 'Pediátrico deseable < 170 mg/dL');
        END IF;
    END IF;

    -- ==========================================================================
    -- 3. COLESTEROL HDL (EST-0003)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0003' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'COL_HDL', 'Colesterol HDL', 'NUMERIC', 'mg/dL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'COL_HDL' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, unit, condition_notes)
            VALUES
            (v_param_id, 'M', 18, 120, 40.00, 80.00, 35.00, 'mg/dL', 'Hombres adultos - Protector >= 40 mg/dL (Óptimo >= 60 mg/dL)'),
            (v_param_id, 'F', 18, 120, 50.00, 90.00, 40.00, 'mg/dL', 'Mujeres adultas - Protector >= 50 mg/dL (Óptimo >= 60 mg/dL)'),
            (v_param_id, 'AMBOS', 0, 17, 45.00, 85.00, 35.00, 'mg/dL', 'Niños y adolescentes');
        END IF;
    END IF;

    -- ==========================================================================
    -- 4. COLESTEROL LDL (EST-0004)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0004' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'COL_LDL', 'Colesterol LDL', 'NUMERIC', 'mg/dL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'COL_LDL' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_high, unit, condition_notes)
            VALUES
            (v_param_id, 'AMBOS', 18, 120, 0.00, 99.90, 160.00, 'mg/dL', 'Óptimo < 100 mg/dL | Cercano al óptimo 100-129 | Alto >= 160 mg/dL'),
            (v_param_id, 'AMBOS', 0, 17, 0.00, 110.00, 130.00, 'mg/dL', 'Pediátrico aceptable < 110 mg/dL');
        END IF;
    END IF;

    -- ==========================================================================
    -- 5. TRIGLICÉRIDOS (EST-0005)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0005' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'TRIGLICERIDOS', 'Triglicéridos', 'NUMERIC', 'mg/dL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'TRIGLICERIDOS' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_high, unit, condition_notes)
            VALUES
            (v_param_id, 'AMBOS', 18, 120, 35.00, 149.90, 500.00, 'mg/dL', 'Normal < 150 mg/dL | Alto 200-499 | Muy alto >= 500 mg/dL'),
            (v_param_id, 'AMBOS', 0, 17, 30.00, 90.00, 130.00, 'mg/dL', 'Pediátrico normal < 90 mg/dL');
        END IF;
    END IF;

    -- ==========================================================================
    -- 6. NITRÓGENO DE UREA - BUN (EST-0008)
    -- ==========================================================================
    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'BUN' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_high, unit, condition_notes)
        VALUES
        (v_param_id, 'AMBOS', 18, 120, 7.00, 20.00, 50.00, 'mg/dL', 'Adultos - Nitrógeno ureico en sangre'),
        (v_param_id, 'AMBOS', 0, 17, 5.00, 18.00, 40.00, 'mg/dL', 'Pediátrico - Nitrógeno ureico en sangre');
    END IF;

    -- ==========================================================================
    -- 7. UREA SÉRICA (EST-0009)
    -- ==========================================================================
    SELECT id INTO v_param_id FROM public.study_parameters WHERE code = 'UREA' LIMIT 1;
    IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_high, unit, condition_notes)
        VALUES
        (v_param_id, 'AMBOS', 18, 120, 15.00, 45.00, 100.00, 'mg/dL', 'Adultos - Urea sérica'),
        (v_param_id, 'AMBOS', 0, 17, 11.00, 39.00, 80.00, 'mg/dL', 'Pediátrico - Urea sérica');
    END IF;

    -- ==========================================================================
    -- 8. ESTRADIOL - E2 (EST-0011)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0011' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'ESTRADIOL', 'Estradiol (E2)', 'NUMERIC', 'pg/mL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'ESTRADIOL' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES
            (v_param_id, 'F', 18, 50, 30.00, 400.00, 'pg/mL', 'Mujeres edad fértil (Folicular: 20-150 | Ovulación: 150-400 | Lútea: 30-450)'),
            (v_param_id, 'F', 51, 120, 0.00, 30.00, 'pg/mL', 'Mujeres postmenopáusicas (< 30 pg/mL)');
        END IF;
    END IF;

    -- ==========================================================================
    -- 9. PROGESTERONA (EST-0012)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0012' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'PROGESTERONA', 'Progesterona', 'NUMERIC', 'ng/mL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'PROGESTERONA' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES
            (v_param_id, 'F', 18, 50, 0.20, 25.00, 'ng/mL', 'Folicular: 0.2-1.5 | Ovulación: 0.8-3.0 | Lútea: 1.7-27.0 ng/mL'),
            (v_param_id, 'F', 51, 120, 0.00, 0.80, 'ng/mL', 'Postmenopausia (< 0.8 ng/mL)');
        END IF;
    END IF;

    -- ==========================================================================
    -- 10. HORMONA FOLÍCULO ESTIMULANTE - FSH (EST-0013)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0013' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'FSH', 'Hormona Folículo Estimulante (FSH)', 'NUMERIC', 'mUI/mL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'FSH' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES
            (v_param_id, 'M', 18, 120, 1.50, 12.40, 'mUI/mL', 'Hombres adultos'),
            (v_param_id, 'F', 18, 50, 3.50, 21.50, 'mUI/mL', 'Mujeres edad fértil (Folicular: 3.5-12.5 | Ovulación: 4.7-21.5 | Lútea: 1.7-7.7)'),
            (v_param_id, 'F', 51, 120, 25.80, 134.80, 'mUI/mL', 'Mujeres postmenopáusicas');
        END IF;
    END IF;

    -- ==========================================================================
    -- 11. HORMONA LUTEINIZANTE - LH (EST-0014)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0014' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'LH', 'Hormona Luteinizante (LH)', 'NUMERIC', 'mUI/mL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'LH' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES
            (v_param_id, 'M', 18, 120, 1.70, 8.60, 'mUI/mL', 'Hombres adultos'),
            (v_param_id, 'F', 18, 50, 2.40, 12.60, 'mUI/mL', 'Mujeres edad fértil (Pico ovulatorio: 14.0-95.6 mUI/mL)'),
            (v_param_id, 'F', 51, 120, 7.70, 58.50, 'mUI/mL', 'Mujeres postmenopáusicas');
        END IF;
    END IF;

    -- ==========================================================================
    -- 12. TESTOSTERONA TOTAL (EST-0015)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0015' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required)
        VALUES (v_study_id, 'TESTOSTERONA', 'Testosterona Total', 'NUMERIC', 'ng/dL', 1, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'TESTOSTERONA' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, critical_low, unit, condition_notes)
            VALUES
            (v_param_id, 'M', 18, 120, 300.00, 1000.00, 200.00, 'ng/dL', 'Hombres adultos (Toma matutina)'),
            (v_param_id, 'M', 0, 17, 7.00, 800.00, NULL, 'ng/dL', 'Varía según etapa puberal');
        END IF;
    END IF;

    -- ==========================================================================
    -- 13. EXAMEN GENERAL DE ORINA - EGO (EST-0016)
    -- ==========================================================================
    SELECT id INTO v_study_id FROM public.studies WHERE code = 'EST-0016' LIMIT 1;
    IF v_study_id IS NOT NULL THEN
        INSERT INTO public.study_parameters (study_id, code, name, data_type, unit, display_order, is_required) VALUES
        (v_study_id, 'EGO_COLOR', 'Color', 'TEXT', NULL, 1, true),
        (v_study_id, 'EGO_ASPECTO', 'Aspecto', 'TEXT', NULL, 2, true),
        (v_study_id, 'EGO_DENSIDAD', 'Densidad Urinaria', 'NUMERIC', 'g/mL', 3, true),
        (v_study_id, 'EGO_PH', 'pH Urinario', 'NUMERIC', 'pH', 4, true),
        (v_study_id, 'EGO_GLUCOSA', 'Glucosa en Orina', 'POSITIVE_NEGATIVE', NULL, 5, true),
        (v_study_id, 'EGO_PROTEINAS', 'Proteínas en Orina', 'POSITIVE_NEGATIVE', NULL, 6, true),
        (v_study_id, 'EGO_CETONAS', 'Cuerpos Cetónicos', 'POSITIVE_NEGATIVE', NULL, 7, true),
        (v_study_id, 'EGO_SANGRE', 'Sangre / Hemoglobina', 'POSITIVE_NEGATIVE', NULL, 8, true),
        (v_study_id, 'EGO_NITRITOS', 'Nitritos', 'POSITIVE_NEGATIVE', NULL, 9, true),
        (v_study_id, 'EGO_LEUC_CAMPO', 'Leucocitos (Sedimento)', 'NUMERIC', '/campo', 10, true),
        (v_study_id, 'EGO_ERIT_CAMPO', 'Eritrocitos (Sedimento)', 'NUMERIC', '/campo', 11, true)
        ON CONFLICT (study_id, code) DO NOTHING;

        -- Rangos de EGO
        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_COLOR' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'Amarillo claro / Ámbar', 'Examen físico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_ASPECTO' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 'Límpido / Transparente', 'Examen físico');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_DENSIDAD' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 1.0050, 1.0300, 'g/mL', 'Rango fisiológico normal');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_PH' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 4.50, 8.00, 'pH', 'Rango fisiológico normal');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_LEUC_CAMPO' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 0.00, 5.00, '/campo', 'Sedimento urinario normal');
        END IF;

        SELECT id INTO v_param_id FROM public.study_parameters WHERE study_id = v_study_id AND code = 'EGO_ERIT_CAMPO' LIMIT 1;
        IF v_param_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.reference_ranges WHERE parameter_id = v_param_id) THEN
            INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, min_value, max_value, unit, condition_notes)
            VALUES (v_param_id, 'AMBOS', 0, 120, 0.00, 2.00, '/campo', 'Sedimento urinario normal');
        END IF;

        -- Cualitativos de EGO (NEGATIVO esperado)
        INSERT INTO public.reference_ranges (parameter_id, gender, age_min_years, age_max_years, expected_text)
        SELECT sp.id, 'AMBOS', 0, 120, 'NEGATIVO'
        FROM public.study_parameters sp
        WHERE sp.study_id = v_study_id
          AND sp.code IN ('EGO_GLUCOSA', 'EGO_PROTEINAS', 'EGO_CETONAS', 'EGO_SANGRE', 'EGO_NITRITOS')
          AND NOT EXISTS (SELECT 1 FROM public.reference_ranges rr WHERE rr.parameter_id = sp.id);
    END IF;

END $$;
