-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 20261211000001: CORRECCIÓN DE RESTRICCIÓN order_tests_status_check Y delete_clinical_order
-- ==============================================================================

-- 1. Ampliar restricción CHECK de estados en order_tests para admitir 'CANCELADO'
ALTER TABLE public.order_tests
    DROP CONSTRAINT IF EXISTS order_tests_status_check;

ALTER TABLE public.order_tests
    ADD CONSTRAINT order_tests_status_check
    CHECK (status IN ('PENDIENTE', 'EN_PROCESO', 'BORRADOR', 'COMPLETADO', 'VALIDADO', 'ENTREGADO', 'CANCELADO'));

-- 2. Actualizar función RPC delete_clinical_order para eliminar lógicamente la orden sin errores de restricción
CREATE OR REPLACE FUNCTION public.delete_clinical_order(
    p_order_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_user_role VARCHAR;
    v_current_notes TEXT;
    v_order_number VARCHAR;
    v_audit_tag TEXT;
BEGIN
    -- Validar que el usuario en sesión sea Administrador
    SELECT role INTO v_user_role
    FROM public.user_profiles
    WHERE id = auth.uid() AND is_active = true;

    IF v_user_role IS NULL OR v_user_role != 'ADMIN' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Operación denegada: Solo los administradores tienen autorización para eliminar órdenes.'
        );
    END IF;

    -- Verificar que la orden clínica exista y esté activa
    SELECT notes, order_number INTO v_current_notes, v_order_number
    FROM public.orders
    WHERE id = p_order_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'La orden clínica solicitada no existe o ya fue eliminada.'
        );
    END IF;

    -- Construir la nota de bitácora
    v_audit_tag := CASE 
        WHEN p_reason IS NOT NULL AND trim(p_reason) != '' THEN '[ELIMINADA: ' || trim(p_reason) || ']'
        ELSE '[ELIMINADA POR ADMINISTRADOR]'
    END;

    -- Ejecutar borrado lógico en orders
    UPDATE public.orders
    SET 
        deleted_at = NOW(),
        notes = CASE 
            WHEN v_current_notes IS NOT NULL AND v_current_notes != '' 
            THEN v_current_notes || ' | ' || v_audit_tag
            ELSE v_audit_tag
        END
    WHERE id = p_order_id;

    -- Cancelar estudios pendientes/borrador si la restricción lo permite
    UPDATE public.order_tests
    SET status = 'CANCELADO'
    WHERE order_id = p_order_id AND status IN ('PENDIENTE', 'EN_PROCESO', 'BORRADOR');

    -- Registrar en bitácora de auditoría
    INSERT INTO public.audit_logs (table_name, record_id, action, old_data, new_data, performed_by)
    VALUES (
        'orders',
        p_order_id,
        'DELETE',
        jsonb_build_object('order_number', v_order_number),
        jsonb_build_object('deleted_at', NOW(), 'reason', v_audit_tag),
        auth.uid()
    );

    RETURN jsonb_build_object(
        'success', true,
        'order_id', p_order_id
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
        'success', false,
        'error', SQLERRM
    );
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.delete_clinical_order(UUID, TEXT) TO authenticated;
