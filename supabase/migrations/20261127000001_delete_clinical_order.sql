-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 20261127000001: FUNCIÓN RPC Y POLÍTICAS RLS PARA ELIMINACIÓN DE ÓRDENES
-- ==============================================================================

-- 1. Actualizar políticas RLS de la tabla orders
-- Permitir que usuarios con rol ADMIN puedan actualizar órdenes sin conflicto con el SELECT de PostgREST
DROP POLICY IF EXISTS "orders_update_admin_recep" ON public.orders;
CREATE POLICY "orders_update_admin_recep" ON public.orders FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'))
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- Ajustar política de selección para que ADMIN pueda acceder para auditoría y retorno tras actualización
DROP POLICY IF EXISTS "orders_select" ON public.orders;
CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated
    USING (deleted_at IS NULL OR public.get_current_user_role() = 'ADMIN');

-- 2. Función RPC transaccional con SECURITY DEFINER para eliminación segura de órdenes
CREATE OR REPLACE FUNCTION public.delete_clinical_order(
    p_order_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_user_role VARCHAR;
    v_current_notes TEXT;
    v_audit_tag TEXT;
BEGIN
    -- Validar que el usuario en sesión sea Administrador
    SELECT role INTO v_user_role
    FROM public.user_profiles
    WHERE id = auth.uid() AND is_active = true;

    -- Si no se encuentra perfil o no es ADMIN, denegar acceso
    IF v_user_role IS NULL OR v_user_role != 'ADMIN' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Operación denegada: Solo los administradores tienen autorización para eliminar órdenes.'
        );
    END IF;

    -- Verificar que la orden clínica exista
    SELECT notes INTO v_current_notes
    FROM public.orders
    WHERE id = p_order_id;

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

    -- Actualizar pruebas de la orden que estén pendientes o en proceso a CANCELADO
    UPDATE public.order_tests
    SET status = 'CANCELADO'
    WHERE order_id = p_order_id AND status IN ('PENDIENTE', 'EN_PROCESO');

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

-- Otorgar permisos de ejecución a los usuarios autenticados
GRANT EXECUTE ON FUNCTION public.delete_clinical_order(UUID, TEXT) TO authenticated;
