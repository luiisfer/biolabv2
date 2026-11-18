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
