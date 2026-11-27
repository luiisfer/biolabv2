-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 20261127000002: ELIMINACIÓN DE RESULTADOS CLÍNICOS POR ADMINISTRADOR
-- ==============================================================================

-- 1. Actualizar prevent_physical_delete para permitir a administradores eliminar resultados
CREATE OR REPLACE FUNCTION public.prevent_physical_delete()
RETURNS TRIGGER AS $$
BEGIN
    -- Permitir eliminación física de resultados si el usuario en sesión es ADMIN
    IF public.get_current_user_role() = 'ADMIN' THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'No está permitida la eliminación física de registros en la tabla %. Solo un Administrador puede realizar esta acción.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- 2. Función RPC transaccional con SECURITY DEFINER para eliminación de resultados
CREATE OR REPLACE FUNCTION public.delete_clinical_result(
    p_order_test_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_user_role VARCHAR;
    v_order_id UUID;
    v_test RECORD;
    v_study_name TEXT;
    v_order_status VARCHAR(20);
    v_has_other_completed BOOLEAN;
    v_has_other_validated BOOLEAN;
    v_has_other_in_process BOOLEAN;
BEGIN
    -- 1. Validar que el usuario que ejecuta sea Administrador
    SELECT role INTO v_user_role
    FROM public.user_profiles
    WHERE id = auth.uid() AND is_active = true;

    IF v_user_role IS NULL OR v_user_role != 'ADMIN' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Operación denegada: Solo los administradores tienen autorización para eliminar resultados.'
        );
    END IF;

    -- 2. Verificar que exista el order_test
    SELECT ot.*, s.name as study_name 
    INTO v_test
    FROM public.order_tests ot
    JOIN public.studies s ON s.id = ot.study_id
    WHERE ot.id = p_order_test_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'La prueba clínica no existe.'
        );
    END IF;

    v_order_id := v_test.order_id;
    v_study_name := v_test.study_name;

    -- 3. Eliminar valores analíticos en result_values
    DELETE FROM public.result_values
    WHERE result_id IN (
        SELECT id FROM public.results WHERE order_test_id = p_order_test_id
    );

    -- 4. Eliminar encabezados en results
    DELETE FROM public.results
    WHERE order_test_id = p_order_test_id;

    -- 5. Restablecer el estado de order_tests a 'PENDIENTE'
    UPDATE public.order_tests
    SET 
        status = 'PENDIENTE',
        completed_at = NULL,
        validated_at = NULL,
        validated_by = NULL,
        updated_at = NOW()
    WHERE id = p_order_test_id;

    -- 6. Recalcular estado global de la orden clínica (orders.test_status)
    SELECT 
        EXISTS(SELECT 1 FROM public.order_tests WHERE order_id = v_order_id AND status = 'COMPLETADO'),
        EXISTS(SELECT 1 FROM public.order_tests WHERE order_id = v_order_id AND status = 'VALIDADO'),
        EXISTS(SELECT 1 FROM public.order_tests WHERE order_id = v_order_id AND status = 'EN_PROCESO')
    INTO v_has_other_completed, v_has_other_validated, v_has_other_in_process;

    IF v_has_other_validated THEN
        IF EXISTS(SELECT 1 FROM public.order_tests WHERE order_id = v_order_id AND status IN ('PENDIENTE', 'EN_PROCESO', 'COMPLETADO')) THEN
            v_order_status := 'EN_PROCESO';
        ELSE
            v_order_status := 'VALIDADO';
        END IF;
    ELSIF v_has_other_completed THEN
        v_order_status := 'EN_PROCESO';
    ELSIF v_has_other_in_process THEN
        v_order_status := 'EN_PROCESO';
    ELSE
        v_order_status := 'PENDIENTE';
    END IF;

    UPDATE public.orders
    SET 
        test_status = v_order_status,
        updated_at = NOW()
    WHERE id = v_order_id;

    RETURN jsonb_build_object(
        'success', true,
        'order_test_id', p_order_test_id,
        'order_id', v_order_id,
        'study_name', v_study_name,
        'new_order_status', v_order_status
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- Otorgar permiso de ejecución
GRANT EXECUTE ON FUNCTION public.delete_clinical_result(UUID, TEXT) TO authenticated;
