-- ==============================================================================
-- SISTEMA DE GESTIÓN PARA LABORATORIO CLÍNICO (BioLab)
-- MIGRACIÓN 03: POLÍTICAS DE SEGURIDAD ROW LEVEL SECURITY (RLS)
-- ==============================================================================

-- 1. Habilitar RLS en todas las tablas expuestas
ALTER TABLE public.laboratory_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_ranges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.result_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. POLÍTICAS: laboratory_settings
-- ==============================================================================
-- Lectura permitida a cualquier usuario autenticado
CREATE POLICY "settings_select_authenticated" ON public.laboratory_settings
    FOR SELECT TO authenticated USING (true);

-- Modificación solo permitida a ADMIN
CREATE POLICY "settings_modify_admin" ON public.laboratory_settings
    FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 3. POLÍTICAS: user_profiles
-- ==============================================================================
-- Cada usuario autenticado puede leer su propio perfil y el listado de personal activo
CREATE POLICY "user_profiles_select" ON public.user_profiles
    FOR SELECT TO authenticated USING (true);

-- El propio usuario puede actualizar su información básica (excepto rol)
CREATE POLICY "user_profiles_update_self" ON public.user_profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.get_current_user_role() = 'ADMIN');

-- Solo ADMIN puede insertar nuevos perfiles o administrarlos totalmente
CREATE POLICY "user_profiles_admin_all" ON public.user_profiles
    FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 4. POLÍTICAS: patients
-- ==============================================================================
CREATE POLICY "patients_select" ON public.patients
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "patients_insert" ON public.patients
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "patients_update" ON public.patients
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'))
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 5. POLÍTICAS: study_categories, studies, study_profiles, profile_studies
-- ==============================================================================
-- Lectura para todo el personal clínico
CREATE POLICY "categories_select" ON public.study_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "studies_select" ON public.studies FOR SELECT TO authenticated USING (true);
CREATE POLICY "study_profiles_select" ON public.study_profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profile_studies_select" ON public.profile_studies FOR SELECT TO authenticated USING (true);

-- Solo ADMIN puede crear, editar o eliminar catálogo
CREATE POLICY "categories_admin" ON public.study_categories FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "studies_admin" ON public.studies FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "study_profiles_admin" ON public.study_profiles FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "profile_studies_admin" ON public.profile_studies FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 6. POLÍTICAS: study_parameters, reference_ranges
-- ==============================================================================
CREATE POLICY "parameters_select" ON public.study_parameters FOR SELECT TO authenticated USING (true);
CREATE POLICY "ranges_select" ON public.reference_ranges FOR SELECT TO authenticated USING (true);

CREATE POLICY "parameters_admin" ON public.study_parameters FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "ranges_admin" ON public.reference_ranges FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 7. POLÍTICAS: orders, order_items, order_tests
-- ==============================================================================
CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "order_items_select" ON public.order_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "order_tests_select" ON public.order_tests FOR SELECT TO authenticated USING (true);

CREATE POLICY "orders_insert" ON public.orders FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_items_insert" ON public.order_items FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_tests_insert" ON public.order_tests FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "order_tests_update" ON public.order_tests FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO', 'RECEPCIONISTA'));

CREATE POLICY "orders_update_admin_recep" ON public.orders FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 8. POLÍTICAS: payments
-- ==============================================================================
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

CREATE POLICY "payments_insert" ON public.payments FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'RECEPCIONISTA'));

-- ==============================================================================
-- 9. POLÍTICAS: results, result_values
-- ==============================================================================
CREATE POLICY "results_select" ON public.results FOR SELECT TO authenticated USING (true);
CREATE POLICY "result_values_select" ON public.result_values FOR SELECT TO authenticated USING (true);

CREATE POLICY "results_insert_technician" ON public.results FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "results_update_technician" ON public.results FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "result_values_insert" ON public.result_values FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

CREATE POLICY "result_values_update" ON public.result_values FOR UPDATE TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'TECNICO'));

-- ==============================================================================
-- 10. POLÍTICAS: expenses
-- ==============================================================================
CREATE POLICY "expenses_select" ON public.expenses FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "expenses_all_admin" ON public.expenses FOR ALL TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ==============================================================================
-- 11. POLÍTICAS: documents
-- ==============================================================================
CREATE POLICY "documents_select" ON public.documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "documents_insert" ON public.documents FOR INSERT TO authenticated WITH CHECK (true);

-- ==============================================================================
-- 12. POLÍTICAS: audit_logs
-- ==============================================================================
CREATE POLICY "audit_select_admin" ON public.audit_logs FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
