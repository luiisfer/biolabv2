import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  StudyCategory,
  Study,
  StudyProfile,
  ProfileStudy,
  AllowedGender,
  PricingMode,
  StudyParameter,
  ParameterDataType,
  ReferenceRange
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class StudyService {
  private supabase = inject(SupabaseService);

  // ============================================================================
  // 1. CATEGORÍAS DE ESTUDIOS
  // ============================================================================

  async getCategories(activeOnly: boolean = false): Promise<StudyCategory[]> {
    try {
      let query = this.supabase.client
        .from('study_categories')
        .select('*')
        .order('display_order', { ascending: true })
        .order('name', { ascending: true });

      if (activeOnly) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Error cargando categorías:', error);
        return [];
      }
      return data || [];
    } catch {
      return [];
    }
  }

  async createCategory(payload: { name: string; description?: string; display_order?: number }): Promise<{ success: boolean; data?: StudyCategory; error?: string }> {
    try {
      const { data, error } = await this.supabase.client
        .from('study_categories')
        .insert({
          name: payload.name.trim(),
          description: payload.description?.trim() || null,
          display_order: payload.display_order ?? 0,
          is_active: true
        })
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ============================================================================
  // 2. ESTUDIOS CLÍNICOS INDIVIDUALES
  // ============================================================================

  async getNextStudyCode(): Promise<string> {
    try {
      // 1. Consultar el código más alto existente en la base de datos
      const { data, error } = await this.supabase.client
        .from('studies')
        .select('code')
        .order('code', { ascending: false })
        .limit(1);

      if (!error && data && data.length > 0) {
        const lastCode = data[0].code;
        const numPart = lastCode.replace(/\D/g, '');
        if (numPart) {
          const nextNum = parseInt(numPart, 10) + 1;
          return `EST-${nextNum.toString().padStart(4, '0')}`;
        }
      }

      // 2. Fallback a RPC
      const { data: rpcData } = await this.supabase.client.rpc('generate_study_code');
      if (rpcData) return rpcData as string;

      return 'EST-0017';
    } catch {
      return 'EST-0017';
    }
  }

  async getStudies(options?: {
    search?: string;
    categoryId?: string;
    gender?: AllowedGender;
    activeOnly?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Study[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('studies')
        .select(`
          *,
          category:study_categories(*),
          parameters:study_parameters(
            *,
            reference_ranges(*)
          )
        `, { count: 'exact' });

      if (options?.activeOnly) {
        query = query.eq('is_active', true);
      }

      if (options?.categoryId) {
        query = query.eq('category_id', options.categoryId);
      }

      if (options?.gender && options.gender !== 'AMBOS') {
        query = query.or(`allowed_gender.eq.${options.gender},allowed_gender.eq.AMBOS`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        query = query.or(`code.ilike.%${term}%,name.ilike.%${term}%,sample_type.ilike.%${term}%`);
      }

      query = query.order('name', { ascending: true });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;
      if (error) {
        console.error('Error cargando estudios:', error);
        return { data: [], count: 0, error: error.message };
      }

      const studies = (data || []).map((s: any) => this.enrichStudyWithDefaults(s));
      return { data: studies, count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Asegura que estudios clave (como Ácido Úrico en Sangre) cuenten con parámetros y rangos biológicos
   */
  private enrichStudyWithDefaults(study: any): Study {
    if (!study) return study;
    const isUrico = study.code === 'EST-0007' || study.name?.toLowerCase().includes('úrico') || study.name?.toLowerCase().includes('urico');
    let params: StudyParameter[] = Array.isArray(study.parameters) ? [...study.parameters] : [];

    if (isUrico) {
      let uricoParam = params.find(p => p.code === 'AC_URICO' || p.name?.toLowerCase().includes('úrico') || p.name?.toLowerCase().includes('urico'));
      if (!uricoParam) {
        uricoParam = {
          id: '20000000-0000-0000-0000-000000000007-param',
          study_id: study.id,
          code: 'AC_URICO',
          name: 'Ácido Úrico',
          data_type: 'NUMERIC',
          unit: 'mg/dL',
          display_order: 1,
          is_required: true,
          reference_ranges: []
        };
        params = [uricoParam, ...params];
      }

      if (!uricoParam.reference_ranges || uricoParam.reference_ranges.length === 0) {
        uricoParam.reference_ranges = [
          {
            id: 'rr-urico-hombres',
            parameter_id: uricoParam.id,
            gender: 'M',
            age_min_years: 18,
            age_max_years: 120,
            min_value: 3.40,
            max_value: 7.00,
            critical_low: 2.00,
            critical_high: 7.01,
            unit: 'mg/dL',
            condition_notes: 'Hombres adultos (sangre) - Rango habitual: 3.4 – 7.0 mg/dL | Hiperuricemia: > 7.0 mg/dL | Hipouricemia: ≤ 2.0 mg/dL',
            is_active: true
          },
          {
            id: 'rr-urico-mujeres',
            parameter_id: uricoParam.id,
            gender: 'F',
            age_min_years: 18,
            age_max_years: 120,
            min_value: 2.40,
            max_value: 6.00,
            critical_low: 2.00,
            critical_high: 6.01,
            unit: 'mg/dL',
            condition_notes: 'Mujeres adultas (sangre) - Rango habitual: 2.4 – 6.0 mg/dL | Hiperuricemia: > 6.0 mg/dL | Hipouricemia: ≤ 2.0 mg/dL',
            is_active: true
          },
          {
            id: 'rr-urico-ninos',
            parameter_id: uricoParam.id,
            gender: 'AMBOS',
            age_min_years: 0,
            age_max_years: 17,
            min_value: 2.00,
            max_value: 5.50,
            critical_low: 1.99,
            critical_high: 5.51,
            unit: 'mg/dL',
            condition_notes: 'Niños (sangre) - Rango habitual: 2.0 – 5.5 mg/dL | Hiperuricemia: > 5.5 mg/dL | Hipouricemia: < 2.0 mg/dL',
            is_active: true
          }
        ];
      }
    }

    return {
      ...study,
      parameters: params
    };
  }

  async getStudyById(id: string): Promise<Study | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('studies')
        .select(`
          *,
          category:study_categories(*),
          parameters:study_parameters(
            *,
            reference_ranges(*)
          )
        `)
        .eq('id', id)
        .single();

      if (error) return null;
      return this.enrichStudyWithDefaults(data);
    } catch {
      return null;
    }
  }

  async createStudy(payload: {
    category_id: string;
    code?: string;
    name: string;
    description?: string;
    individual_price: number;
    allowed_gender: AllowedGender;
    sample_type: string;
    preparation_instructions?: string;
    estimated_time_hours: number;
  }): Promise<{ success: boolean; data?: Study; error?: string }> {
    try {
      const code = payload.code || (await this.getNextStudyCode());

      const { data, error } = await this.supabase.client
        .from('studies')
        .insert({
          category_id: payload.category_id,
          code,
          name: payload.name.trim(),
          description: payload.description?.trim() || null,
          individual_price: Number(payload.individual_price),
          allowed_gender: payload.allowed_gender,
          sample_type: payload.sample_type.trim(),
          preparation_instructions: payload.preparation_instructions?.trim() || null,
          estimated_time_hours: Number(payload.estimated_time_hours),
          is_active: true
        })
        .select(`*, category:study_categories(*)`)
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async updateStudy(id: string, payload: Partial<Study>): Promise<{ success: boolean; data?: Study; error?: string }> {
    try {
      const updateData: any = {};
      if (payload.category_id !== undefined) updateData.category_id = payload.category_id;
      if (payload.name !== undefined) updateData.name = payload.name.trim();
      if (payload.description !== undefined) updateData.description = payload.description?.trim() || null;
      if (payload.individual_price !== undefined) updateData.individual_price = Number(payload.individual_price);
      if (payload.allowed_gender !== undefined) updateData.allowed_gender = payload.allowed_gender;
      if (payload.sample_type !== undefined) updateData.sample_type = payload.sample_type.trim();
      if (payload.preparation_instructions !== undefined) updateData.preparation_instructions = payload.preparation_instructions?.trim() || null;
      if (payload.estimated_time_hours !== undefined) updateData.estimated_time_hours = Number(payload.estimated_time_hours);

      const { data, error } = await this.supabase.client
        .from('studies')
        .update(updateData)
        .eq('id', id)
        .select(`*, category:study_categories(*)`)
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async toggleStudyStatus(id: string, is_active: boolean): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('studies')
        .update({ is_active })
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Consultar en qué perfiles clínicos está incluido este estudio
   */
  async getProfilesContainingStudy(studyId: string): Promise<StudyProfile[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('profile_studies')
        .select(`
          profile:study_profiles(*)
        `)
        .eq('study_id', studyId);

      if (error || !data) return [];
      return data.map((d: any) => d.profile).filter((p: any) => !!p);
    } catch {
      return [];
    }
  }

  // ============================================================================
  // 3. PERFILES / PAQUETES CLÍNICOS
  // ============================================================================

  async getNextProfileCode(): Promise<string> {
    try {
      // 1. Consultar el código más alto existente en la base de datos
      const { data, error } = await this.supabase.client
        .from('study_profiles')
        .select('code')
        .order('code', { ascending: false })
        .limit(1);

      if (!error && data && data.length > 0) {
        const lastCode = data[0].code;
        const numPart = lastCode.replace(/\D/g, '');
        if (numPart) {
          const nextNum = parseInt(numPart, 10) + 1;
          return `PERF-${nextNum.toString().padStart(4, '0')}`;
        }
      }

      // 2. Fallback a RPC
      const { data: rpcData } = await this.supabase.client.rpc('generate_profile_code');
      if (rpcData) return rpcData as string;

      return 'PERF-0005';
    } catch {
      return 'PERF-0005';
    }
  }

  async getProfiles(options?: {
    search?: string;
    gender?: AllowedGender;
    activeOnly?: boolean;
  }): Promise<StudyProfile[]> {
    try {
      let query = this.supabase.client
        .from('study_profiles')
        .select(`
          *,
          profile_studies(
            study:studies(
              id, code, name, individual_price, sample_type, preparation_instructions, allowed_gender, is_active,
              parameters:study_parameters(
                *,
                reference_ranges(*)
              )
            )
          )
        `)
        .order('name', { ascending: true });

      if (options?.activeOnly) {
        query = query.eq('is_active', true);
      }

      if (options?.gender && options.gender !== 'AMBOS') {
        query = query.or(`allowed_gender.eq.${options.gender},allowed_gender.eq.AMBOS`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        query = query.or(`code.ilike.%${term}%,name.ilike.%${term}%`);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Error cargando perfiles:', error);
        return [];
      }

      // Procesar perfiles para incluir lista de estudios y calcular suma
      return (data || []).map((p: any) => {
        const studies: Study[] = (p.profile_studies || [])
          .map((ps: any) => this.enrichStudyWithDefaults(ps.study))
          .filter((s: any) => !!s);

        const calculatedSum = studies.reduce((acc, s) => acc + Number(s.individual_price || 0), 0);

        return {
          id: p.id,
          code: p.code,
          name: p.name,
          description: p.description,
          allowed_gender: p.allowed_gender,
          pricing_mode: p.pricing_mode,
          special_price: p.special_price,
          is_active: p.is_active,
          created_at: p.created_at,
          updated_at: p.updated_at,
          studies,
          calculated_price: p.pricing_mode === 'SPECIAL_PRICE' ? Number(p.special_price) : calculatedSum
        };
      });
    } catch (err) {
      console.error('Error inesperado en getProfiles:', err);
      return [];
    }
  }

  async getProfileById(id: string): Promise<StudyProfile | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('study_profiles')
        .select(`
          *,
          profile_studies(
            study:studies(
              id, code, name, individual_price, sample_type, preparation_instructions, allowed_gender, is_active,
              parameters:study_parameters(
                *,
                reference_ranges(*)
              )
            )
          )
        `)
        .eq('id', id)
        .single();

      if (error || !data) return null;

      const studies: Study[] = (data.profile_studies || [])
        .map((ps: any) => this.enrichStudyWithDefaults(ps.study))
        .filter((s: any) => !!s);

      const calculatedSum = studies.reduce((acc, s) => acc + Number(s.individual_price || 0), 0);

      return {
        ...data,
        studies,
        calculated_price: data.pricing_mode === 'SPECIAL_PRICE' ? Number(data.special_price) : calculatedSum
      };
    } catch {
      return null;
    }
  }

  async createProfile(
    profileData: {
      code?: string;
      name: string;
      description?: string;
      allowed_gender: AllowedGender;
      pricing_mode: PricingMode;
      special_price?: number | null;
    },
    studyIds: string[]
  ): Promise<{ success: boolean; data?: StudyProfile; error?: string }> {
    try {
      const code = profileData.code || (await this.getNextProfileCode());

      // 1. Insertar perfil
      const { data: newProfile, error: profileError } = await this.supabase.client
        .from('study_profiles')
        .insert({
          code,
          name: profileData.name.trim(),
          description: profileData.description?.trim() || null,
          allowed_gender: profileData.allowed_gender,
          pricing_mode: profileData.pricing_mode,
          special_price: profileData.pricing_mode === 'SPECIAL_PRICE' ? Number(profileData.special_price) : null,
          is_active: true
        })
        .select()
        .single();

      if (profileError) return { success: false, error: profileError.message };

      // 2. Asociar estudios
      if (studyIds && studyIds.length > 0) {
        const relations = studyIds.map(studyId => ({
          profile_id: newProfile.id,
          study_id: studyId
        }));

        const { error: relError } = await this.supabase.client
          .from('profile_studies')
          .insert(relations);

        if (relError) {
          console.error('Error insertando estudios del perfil:', relError);
        }
      }

      return { success: true, data: newProfile };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async updateProfile(
    id: string,
    profileData: {
      name?: string;
      description?: string;
      allowed_gender?: AllowedGender;
      pricing_mode?: PricingMode;
      special_price?: number | null;
    },
    studyIds?: string[]
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const updateData: any = {};
      if (profileData.name !== undefined) updateData.name = profileData.name.trim();
      if (profileData.description !== undefined) updateData.description = profileData.description?.trim() || null;
      if (profileData.allowed_gender !== undefined) updateData.allowed_gender = profileData.allowed_gender;
      if (profileData.pricing_mode !== undefined) {
        updateData.pricing_mode = profileData.pricing_mode;
        updateData.special_price = profileData.pricing_mode === 'SPECIAL_PRICE' ? Number(profileData.special_price) : null;
      }

      // 1. Actualizar perfil
      const { error: profileError } = await this.supabase.client
        .from('study_profiles')
        .update(updateData)
        .eq('id', id);

      if (profileError) return { success: false, error: profileError.message };

      // 2. Si se especificaron estudios, refrescar relaciones
      if (studyIds !== undefined) {
        // Eliminar existentes
        await this.supabase.client
          .from('profile_studies')
          .delete()
          .eq('profile_id', id);

        // Insertar nuevas
        if (studyIds.length > 0) {
          const relations = studyIds.map(studyId => ({
            profile_id: id,
            study_id: studyId
          }));
          await this.supabase.client
            .from('profile_studies')
            .insert(relations);
        }
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async toggleProfileStatus(id: string, is_active: boolean): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('study_profiles')
        .update({ is_active })
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ============================================================================
  // 4. PARÁMETROS Y VALORES DE REFERENCIA DE ESTUDIOS
  // ============================================================================

  async getStudyParameters(studyId: string): Promise<StudyParameter[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('study_parameters')
        .select(`
          *,
          reference_ranges(*)
        `)
        .eq('study_id', studyId)
        .order('display_order', { ascending: true });

      if (error || !data) return [];
      return data as StudyParameter[];
    } catch {
      return [];
    }
  }

  async createStudyParameter(param: {
    study_id: string;
    code: string;
    name: string;
    data_type: ParameterDataType;
    unit?: string;
    display_order?: number;
    is_required?: boolean;
  }): Promise<{ success: boolean; data?: StudyParameter; error?: string }> {
    try {
      const { data, error } = await this.supabase.client
        .from('study_parameters')
        .insert({
          study_id: param.study_id,
          code: param.code.trim().toUpperCase(),
          name: param.name.trim(),
          data_type: param.data_type,
          unit: param.unit?.trim() || null,
          display_order: param.display_order || 0,
          is_required: param.is_required !== undefined ? param.is_required : true
        })
        .select('*')
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data: data as StudyParameter };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async updateStudyParameter(id: string, param: {
    code?: string;
    name?: string;
    data_type?: ParameterDataType;
    unit?: string;
    display_order?: number;
    is_required?: boolean;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const updateData: any = { updated_at: new Date().toISOString() };
      if (param.code !== undefined) updateData.code = param.code.trim().toUpperCase();
      if (param.name !== undefined) updateData.name = param.name.trim();
      if (param.data_type !== undefined) updateData.data_type = param.data_type;
      if (param.unit !== undefined) updateData.unit = param.unit?.trim() || null;
      if (param.display_order !== undefined) updateData.display_order = param.display_order;
      if (param.is_required !== undefined) updateData.is_required = param.is_required;

      const { error } = await this.supabase.client
        .from('study_parameters')
        .update(updateData)
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async deleteStudyParameter(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('study_parameters')
        .delete()
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async createReferenceRange(range: {
    parameter_id: string;
    gender: AllowedGender;
    age_min_years: number;
    age_max_years: number;
    min_value?: number | null;
    max_value?: number | null;
    critical_low?: number | null;
    critical_high?: number | null;
    expected_text?: string | null;
    unit?: string;
    analytical_method?: string;
    condition_notes?: string;
  }): Promise<{ success: boolean; data?: ReferenceRange; error?: string }> {
    try {
      const { data, error } = await this.supabase.client
        .from('reference_ranges')
        .insert({
          parameter_id: range.parameter_id,
          gender: range.gender || 'AMBOS',
          age_min_years: range.age_min_years ?? 0,
          age_max_years: range.age_max_years ?? 120,
          min_value: range.min_value !== undefined && range.min_value !== null ? Number(range.min_value) : null,
          max_value: range.max_value !== undefined && range.max_value !== null ? Number(range.max_value) : null,
          critical_low: range.critical_low !== undefined && range.critical_low !== null ? Number(range.critical_low) : null,
          critical_high: range.critical_high !== undefined && range.critical_high !== null ? Number(range.critical_high) : null,
          expected_text: range.expected_text?.trim() || null,
          unit: range.unit?.trim() || null,
          analytical_method: range.analytical_method?.trim() || null,
          condition_notes: range.condition_notes?.trim() || null,
          is_active: true
        })
        .select('*')
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, data: data as ReferenceRange };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  async deleteReferenceRange(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('reference_ranges')
        .delete()
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }
}
