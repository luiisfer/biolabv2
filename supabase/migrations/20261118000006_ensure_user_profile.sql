-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 06: FUNCIÓN DE AUTO-PROVISIÓN DE PERFIL DE USUARIO
-- ==============================================================================

-- 1. Sincronizar todos los usuarios existentes en auth.users con user_profiles
INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
SELECT 
    id, 
    email, 
    COALESCE(raw_user_meta_data->>'full_name', split_part(email, '@', 1)), 
    'ADMIN', 
    true
FROM auth.users
ON CONFLICT (id) DO UPDATE 
SET role = 'ADMIN', is_active = true;

-- 2. Función RPC accesible para auto-aprovisionar perfil si falta
CREATE OR REPLACE FUNCTION public.ensure_user_profile()
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT;
  v_count INT;
  v_role VARCHAR(30) := 'ADMIN';
  v_profile RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;

  -- Si ya existe el perfil, retornarlo directamente
  SELECT * INTO v_profile FROM public.user_profiles WHERE id = v_user_id;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'profile', row_to_json(v_profile));
  END IF;

  -- Obtener email de auth.users
  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;

  -- Si ya hay usuarios registrados, asignar rol según lógica o ADMIN para los primeros
  SELECT count(*) INTO v_count FROM public.user_profiles;
  IF v_count > 0 THEN
    v_role := 'RECEPCIONISTA';
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
  VALUES (
    v_user_id,
    COALESCE(v_email, 'usuario@biolab.com'),
    split_part(COALESCE(v_email, 'Personal Clínico'), '@', 1),
    v_role,
    true
  )
  RETURNING * INTO v_profile;

  RETURN jsonb_build_object('success', true, 'profile', row_to_json(v_profile));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Permitir ejecución a usuarios autenticados
GRANT EXECUTE ON FUNCTION public.ensure_user_profile() TO authenticated;
