import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  ClinicalResult,
  ResultValue,
  ResultStatus,
  ResultIndicator,
  SaveResultPayload,
  StudyParameter,
  ReferenceRange,
  OrderTest,
  TestStatus
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class ResultService {
  private supabase = inject(SupabaseService);

  /**
   * Calcular edad exacta en años a partir de fecha de nacimiento
   */
  calculateAge(birthDate?: string | null): number {
    if (!birthDate) return 0;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }

  /**
   * Identificar automáticamente el rango de referencia que corresponde a la edad y sexo del paciente
   */
  matchReferenceRange(param: StudyParameter, patientAge: number, patientGender: string): ReferenceRange | null {
    if (!param) return null;

    const hasValidBounds = (r?: ReferenceRange | null) =>
      !!r && (
        (r.min_value !== null && r.min_value !== undefined) ||
        (r.max_value !== null && r.max_value !== undefined) ||
        !!r.expected_text ||
        (r.critical_low !== null && r.critical_low !== undefined) ||
        (r.critical_high !== null && r.critical_high !== undefined)
      );

    if (param.reference_ranges && param.reference_ranges.length > 0) {
      // 1. Filtrar por sexo, edad y que tenga valores definidos
      const matchedValid = param.reference_ranges.find(r => {
        const matchGender = r.gender === 'AMBOS' || r.gender === patientGender;
        const matchAge = patientAge >= (r.age_min_years ?? 0) && patientAge <= (r.age_max_years ?? 120);
        return matchGender && matchAge && (r.is_active !== false) && hasValidBounds(r);
      });
      if (matchedValid) return matchedValid;

      // 2. Filtrar por sexo y que tenga valores definidos
      const genderValid = param.reference_ranges.find(r =>
        (r.gender === 'AMBOS' || r.gender === patientGender) && (r.is_active !== false) && hasValidBounds(r)
      );
      if (genderValid) return genderValid;

      // 3. Cualquier rango configurado con valores definidos en ese parámetro
      const anyValid = param.reference_ranges.find(r => hasValidBounds(r));
      if (anyValid) return anyValid;
    }

    // 4. Respaldo clínico estándar cuando el parámetro aún no tiene rangos cargados en base de datos
    return this.getStandardClinicalRangeFallback(param, patientAge, patientGender);
  }

  /**
   * Respaldo de rangos clínicos de referencia estándar por código/nombre del parámetro
   */
  private getStandardClinicalRangeFallback(param: StudyParameter, patientAge: number, patientGender: string): ReferenceRange | null {
    const rawKey = `${param.code || ''} ${param.name || ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const makeRange = (min: number | null, max: number | null, unit?: string, expectedText?: string): ReferenceRange => ({
      id: `fallback-${param.id}`,
      parameter_id: param.id,
      gender: (patientGender === 'M' || patientGender === 'F') ? patientGender : 'AMBOS',
      age_min_years: 0,
      age_max_years: 120,
      min_value: min,
      max_value: max,
      expected_text: expectedText || null,
      unit: unit || param.unit,
      is_active: true
    });

    if (rawKey.includes('urico')) {
      if (patientAge < 18) return makeRange(2.0, 5.5, 'mg/dL');
      return patientGender === 'F' ? makeRange(2.4, 6.0, 'mg/dL') : makeRange(3.4, 7.0, 'mg/dL');
    }
    if (rawKey.includes('hdl')) {
      if (patientAge < 18) return makeRange(45, 85, 'mg/dL');
      return patientGender === 'F' ? makeRange(50, 90, 'mg/dL') : makeRange(40, 80, 'mg/dL');
    }
    if (rawKey.includes('ldl')) {
      return patientAge < 18 ? makeRange(0, 110, 'mg/dL') : makeRange(0, 100, 'mg/dL');
    }
    if (rawKey.includes('colesterol')) {
      return patientAge < 18 ? makeRange(100, 170, 'mg/dL') : makeRange(100, 200, 'mg/dL');
    }
    if (rawKey.includes('triglicerido')) {
      return patientAge < 18 ? makeRange(30, 90, 'mg/dL') : makeRange(35, 150, 'mg/dL');
    }
    if (rawKey.includes('glucosa') && !rawKey.includes('orina') && !rawKey.includes('ego')) {
      return makeRange(70, 100, 'mg/dL');
    }
    if (rawKey.includes('creatinina')) {
      if (patientAge < 18) return makeRange(0.3, 0.9, 'mg/dL');
      return patientGender === 'F' ? makeRange(0.6, 1.1, 'mg/dL') : makeRange(0.7, 1.3, 'mg/dL');
    }
    if (rawKey.includes('bun') || rawKey.includes('nitrogeno')) {
      return patientAge < 18 ? makeRange(5, 18, 'mg/dL') : makeRange(7, 20, 'mg/dL');
    }
    if (rawKey.includes('urea')) {
      return patientAge < 18 ? makeRange(11, 39, 'mg/dL') : makeRange(15, 45, 'mg/dL');
    }
    if (rawKey.includes('folico')) {
      return makeRange(3.1, 20.5, 'ng/mL');
    }
    if (rawKey.includes('hemoglobina') && !rawKey.includes('orina') && !rawKey.includes('ego')) {
      if (patientAge < 18) return makeRange(11.5, 15.5, 'g/dL');
      return patientGender === 'F' ? makeRange(12.0, 16.0, 'g/dL') : makeRange(13.5, 17.5, 'g/dL');
    }
    if (rawKey.includes('hematocrito')) {
      if (patientAge < 18) return makeRange(34, 44, '%');
      return patientGender === 'F' ? makeRange(36.1, 44.3, '%') : makeRange(40.7, 50.3, '%');
    }
    if (rawKey.includes('plaqueta')) {
      return makeRange(150, 450, '10^3/µL');
    }
    if (rawKey.includes('densidad')) {
      return makeRange(1.010, 1.030, 'g/mL');
    }
    if (rawKey === 'ph' || rawKey.includes('ph ')) {
      return makeRange(5.0, 7.0, 'pH');
    }
    if (param.data_type === 'POSITIVE_NEGATIVE') {
      return makeRange(null, null, param.unit, 'NEGATIVO');
    }
    if (param.data_type === 'REACTIVE_NON_REACTIVE') {
      return makeRange(null, null, param.unit, 'NO REACTIVO');
    }

    return null;
  }

  /**
   * Obtiene la interpretación diagnóstica completa y detallada (ej. Hiperuricemia, Hipouricemia, Rango habitual)
   */
  getInterpretationInfo(
    value: any,
    param: StudyParameter,
    range?: ReferenceRange | null,
    patientAge: number = 25,
    patientGender: string = 'AMBOS'
  ): {
    indicator: ResultIndicator;
    label: string;
    rangeText: string;
    groupName: string;
    lowThreshold?: number;
    highThreshold?: number;
  } {
    const isUrico = param.code === 'AC_URICO' || param.name?.toLowerCase().includes('úrico') || param.name?.toLowerCase().includes('urico');

    let groupName = 'Población General';
    let rangeText = 'Valores de referencia';
    let lowThreshold: number | undefined;
    let highThreshold: number | undefined;

    if (isUrico) {
      if (patientAge < 18) {
        groupName = 'Niños (sangre)';
        rangeText = '2,0 – 5,5 mg/dL';
        lowThreshold = 2.0;
        highThreshold = 5.5;
      } else if (patientGender === 'F') {
        groupName = 'Mujeres adultas (sangre)';
        rangeText = '2,4 – 6,0 mg/dL';
        lowThreshold = 2.0;
        highThreshold = 6.0;
      } else {
        groupName = 'Hombres adultos (sangre)';
        rangeText = '3,4 – 7,0 mg/dL';
        lowThreshold = 2.0;
        highThreshold = 7.0;
      }
    } else if (range) {
      const gStr = range.gender === 'M' ? 'Hombres' : (range.gender === 'F' ? 'Mujeres' : 'Adultos');
      groupName = `${gStr} (${range.age_min_years}-${range.age_max_years} años)`;
      rangeText = (range.min_value !== null && range.min_value !== undefined && range.max_value !== null && range.max_value !== undefined)
        ? `${range.min_value} – ${range.max_value} ${range.unit || param.unit || ''}`.trim()
        : (range.expected_text || 'Rango estándar');
      lowThreshold = range.critical_low !== null && range.critical_low !== undefined ? Number(range.critical_low) : undefined;
      highThreshold = range.critical_high !== null && range.critical_high !== undefined ? Number(range.critical_high) : undefined;
    }

    if (value === null || value === undefined || value === '') {
      return {
        indicator: 'NO_APLICA',
        label: 'Pendiente en laboratorio',
        rangeText,
        groupName,
        lowThreshold,
        highThreshold
      };
    }

    const num = Number(value);
    if (isNaN(num)) {
      return {
        indicator: 'NO_APLICA',
        label: 'Valor no numérico',
        rangeText,
        groupName,
        lowThreshold,
        highThreshold
      };
    }

    if (isUrico) {
      if (patientAge < 18) {
        // Niños (sangre): 2,0 – 5,5 mg/dL | Varía según edad y desarrollo | < 2,0 mg/dL
        if (num < 2.0) {
          return { indicator: 'CRITICO', label: 'Hipouricemia (Nivel bajo)', rangeText, groupName, lowThreshold, highThreshold };
        }
        if (num > 5.5) {
          return { indicator: 'ALTO', label: 'Hiperuricemia (Nivel alto)', rangeText, groupName, lowThreshold, highThreshold };
        }
        return { indicator: 'NORMAL', label: 'Rango habitual', rangeText, groupName, lowThreshold, highThreshold };
      } else if (patientGender === 'F') {
        // Mujeres adultas (sangre): 2,4 – 6,0 mg/dL | > 6,0 mg/dL | ≤ 2,0 mg/dL
        if (num <= 2.0) {
          return { indicator: 'CRITICO', label: 'Hipouricemia (Nivel bajo)', rangeText, groupName, lowThreshold, highThreshold };
        }
        if (num < 2.4) {
          return { indicator: 'BAJO', label: 'Hipouricemia (Nivel bajo)', rangeText, groupName, lowThreshold, highThreshold };
        }
        if (num > 6.0) {
          return { indicator: 'CRITICO', label: 'Hiperuricemia (Nivel alto)', rangeText, groupName, lowThreshold, highThreshold };
        }
        return { indicator: 'NORMAL', label: 'Rango habitual', rangeText, groupName, lowThreshold, highThreshold };
      } else {
        // Hombres adultos (sangre): 3,4 – 7,0 mg/dL | > 7,0 mg/dL | ≤ 2,0 mg/dL
        if (num <= 2.0) {
          return { indicator: 'CRITICO', label: 'Hipouricemia (Nivel bajo)', rangeText, groupName, lowThreshold, highThreshold };
        }
        if (num < 3.4) {
          return { indicator: 'BAJO', label: 'Hipouricemia (Nivel bajo)', rangeText, groupName, lowThreshold, highThreshold };
        }
        if (num > 7.0) {
          return { indicator: 'CRITICO', label: 'Hiperuricemia (Nivel alto)', rangeText, groupName, lowThreshold, highThreshold };
        }
        return { indicator: 'NORMAL', label: 'Rango habitual', rangeText, groupName, lowThreshold, highThreshold };
      }
    }

    // Evaluación general
    const baseInd = this.evaluateIndicator(num, param, range);
    let label = 'Rango habitual';
    if (baseInd === 'ALTO') label = 'Nivel Alto';
    if (baseInd === 'BAJO') label = 'Nivel Bajo';
    if (baseInd === 'CRITICO') label = 'Nivel Crítico';

    return {
      indicator: baseInd,
      label,
      rangeText,
      groupName,
      lowThreshold,
      highThreshold
    };
  }

  /**
   * Evaluar indicador clínico (NORMAL, BAJO, ALTO, CRÍTICO)
   */
  evaluateIndicator(value: any, param: StudyParameter, range?: ReferenceRange | null): ResultIndicator {
    if (value === null || value === undefined || value === '') {
      return 'NO_APLICA';
    }

    if (param.data_type === 'NUMERIC') {
      const num = Number(value);
      if (isNaN(num)) return 'NO_APLICA';

      if (range) {
        // Alertas Críticas
        if (range.critical_low !== null && range.critical_low !== undefined && num <= range.critical_low) {
          return 'CRITICO';
        }
        if (range.critical_high !== null && range.critical_high !== undefined && num >= range.critical_high) {
          return 'CRITICO';
        }

        // Rangos Normales
        if (range.min_value !== null && range.min_value !== undefined && num < range.min_value) {
          return 'BAJO';
        }
        if (range.max_value !== null && range.max_value !== undefined && num > range.max_value) {
          return 'ALTO';
        }

        return 'NORMAL';
      }
      return 'NORMAL';
    }

    if (param.data_type === 'POSITIVE_NEGATIVE') {
      const str = String(value).toUpperCase().trim();
      if (str === 'POSITIVO' || str === 'POSITIVE') {
        return 'ALTO'; // o reactivo anormal
      }
      return 'NORMAL';
    }

    if (param.data_type === 'REACTIVE_NON_REACTIVE') {
      const str = String(value).toUpperCase().trim();
      if (str === 'REACTIVO' || str === 'REACTIVE') {
        return 'ALTO';
      }
      return 'NORMAL';
    }

    return 'NORMAL';
  }

  /**
   * Consultar cola de trabajo de estudios clínicos
   */
  async getOrderTests(options?: {
    status?: TestStatus;
    search?: string;
    orderId?: string;
    patientId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: any[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('order_tests')
        .select(`
          *,
          study:studies(*),
          order:orders!inner(
            id, order_number, created_at, test_status, payment_status, deleted_at,
            patient:patients(id, code, first_names, last_names, gender, birth_date, identification_document, phone, email)
          ),
          results(
            id, version, status, is_latest, technician_id, validated_by, validation_date, technician_notes, validation_notes, created_at,
            values:result_values(
              id, parameter_id, numeric_value, text_value, qualitative_value, indicator, notes, reference_range_id
            ),
            technician:user_profiles!technician_id(id, full_name),
            validator:user_profiles!validated_by(id, full_name)
          )
        `, { count: 'exact' })
        .is('order.deleted_at', null)
        .neq('status', 'CANCELADO');

      if (options?.status) {
        query = query.eq('status', options.status);
      }

      if (options?.orderId) {
        query = query.eq('order_id', options.orderId);
      }

      if (options?.startDate) {
        query = query.gte('created_at', `${options.startDate}T00:00:00Z`);
      }

      if (options?.endDate) {
        query = query.lte('created_at', `${options.endDate}T23:59:59Z`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        const { data: matchedOrders } = await this.supabase.client
          .from('orders')
          .select('id')
          .is('deleted_at', null)
          .ilike('order_number', `%${term}%`);

        const { data: matchedPatients } = await this.supabase.client
          .from('patients')
          .select('id')
          .or(`first_names.ilike.%${term}%,last_names.ilike.%${term}%,code.ilike.%${term}%`);

        const orderIds = matchedOrders?.map(o => o.id) || [];
        const patientIds = matchedPatients?.map(p => p.id) || [];

        const orClauses: string[] = [];
        if (orderIds.length > 0) orClauses.push(`order_id.in.(${orderIds.join(',')})`);

        if (patientIds.length > 0) {
          // Obtener ordenes de esos pacientes
          const { data: pOrders } = await this.supabase.client
            .from('orders')
            .select('id')
            .is('deleted_at', null)
            .in('patient_id', patientIds);
          const pOrderIds = pOrders?.map(o => o.id) || [];
          if (pOrderIds.length > 0) orClauses.push(`order_id.in.(${pOrderIds.join(',')})`);
        }

        if (orClauses.length > 0) {
          query = query.or(orClauses.join(','));
        }
      }

      query = query.order('created_at', { ascending: false });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;
      if (error) {
        return { data: [], count: 0, error: error.message };
      }

      return { data: data || [], count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Obtener detalle completo de un estudio con sus parámetros y valores de referencia
   */
  async getOrderTestById(orderTestId: string): Promise<any | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('order_tests')
        .select(`
          *,
          study:studies(
            *,
            parameters:study_parameters(
              *,
              reference_ranges(*)
            )
          ),
          order:orders(
            *,
            patient:patients(*)
          ),
          results(
            *,
            values:result_values(
              *,
              parameter:study_parameters(*),
              reference_range:reference_ranges(*)
            ),
            technician:user_profiles!technician_id(id, full_name, email),
            validator:user_profiles!validated_by(id, full_name, license_number)
          )
        `)
        .eq('id', orderTestId)
        .single();

      if (error || !data) return null;

      // Ordenar parámetros por display_order
      if (data.study?.parameters) {
        data.study.parameters.sort((a: any, b: any) => (a.display_order || 0) - (b.display_order || 0));
      }

      // Ordenar resultados por versión descendente
      if (data.results) {
        data.results.sort((a: any, b: any) => (b.version || 0) - (a.version || 0));
      }

      return data;
    } catch {
      return null;
    }
  }

  /**
   * Guardar resultado clínico (Borrador, Completado o Validado)
   */
  async saveResult(payload: SaveResultPayload): Promise<{ success: boolean; resultId?: string; error?: string }> {
    try {
      const user = this.supabase.currentUser();
      if (!user) return { success: false, error: 'Usuario no autenticado.' };

      // 1. Verificar si ya existe una versión previa
      const { data: existingResults } = await this.supabase.client
        .from('results')
        .select('*')
        .eq('order_test_id', payload.order_test_id)
        .order('version', { ascending: false });

      const latest = existingResults?.find(r => r.is_latest) || existingResults?.[0];
      let targetResultId: string;
      let targetVersion = 1;

      // Si el último ya estaba VALIDADO y se requiere una corrección, creamos una nueva versión
      if (latest && latest.status === 'VALIDADO') {
        targetVersion = (latest.version || 1) + 1;

        // Desactivar is_latest de la versión anterior
        await this.supabase.client
          .from('results')
          .update({ is_latest: false })
          .eq('id', latest.id);

        const { data: newResult, error: insertErr } = await this.supabase.client
          .from('results')
          .insert({
            order_test_id: payload.order_test_id,
            version: targetVersion,
            status: payload.status,
            technician_id: user.id,
            technician_notes: payload.technician_notes || null,
            validation_notes: payload.validation_notes || null,
            is_latest: true,
            previous_version_id: latest.id,
            validated_by: payload.status === 'VALIDADO' ? user.id : null,
            validation_date: payload.status === 'VALIDADO' ? new Date().toISOString() : null
          })
          .select('id')
          .single();

        if (insertErr || !newResult) {
          return { success: false, error: insertErr?.message || 'Error al crear versión corregida.' };
        }
        targetResultId = newResult.id;
      } else if (latest) {
        // Actualizar el resultado en borrador o completado existente
        targetResultId = latest.id;
        const updateData: any = {
          status: payload.status,
          technician_notes: payload.technician_notes || null,
          validation_notes: payload.validation_notes || null,
          updated_at: new Date().toISOString()
        };

        if (payload.status === 'VALIDADO') {
          updateData.validated_by = user.id;
          updateData.validation_date = new Date().toISOString();
        }

        await this.supabase.client
          .from('results')
          .update(updateData)
          .eq('id', targetResultId);

        // Borrar valores anteriores para reinsertar actualizados
        await this.supabase.client
          .from('result_values')
          .delete()
          .eq('result_id', targetResultId);
      } else {
        // Crear primer resultado versión 1
        const { data: newResult, error: insertErr } = await this.supabase.client
          .from('results')
          .insert({
            order_test_id: payload.order_test_id,
            version: 1,
            status: payload.status,
            technician_id: user.id,
            technician_notes: payload.technician_notes || null,
            validation_notes: payload.validation_notes || null,
            is_latest: true,
            validated_by: payload.status === 'VALIDADO' ? user.id : null,
            validation_date: payload.status === 'VALIDADO' ? new Date().toISOString() : null
          })
          .select('id')
          .single();

        if (insertErr || !newResult) {
          return { success: false, error: insertErr?.message || 'Error al crear resultado.' };
        }
        targetResultId = newResult.id;
      }

      // 2. Insertar valores analíticos en result_values
      if (payload.values && payload.values.length > 0) {
        const isValidUuid = (val?: string | null) => !!val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

        const valuesToInsert = [];
        for (const v of payload.values) {
          let paramId = v.parameter_id;
          if (!isValidUuid(paramId)) {
            const { data: realParam } = await this.supabase.client
              .from('study_parameters')
              .select('id')
              .eq('code', 'AC_URICO')
              .limit(1)
              .maybeSingle();
            if (realParam?.id) {
              paramId = realParam.id;
            }
          }

          if (isValidUuid(paramId)) {
            valuesToInsert.push({
              result_id: targetResultId,
              parameter_id: paramId,
              numeric_value: v.numeric_value !== undefined && v.numeric_value !== null ? Number(v.numeric_value) : null,
              text_value: v.text_value || null,
              qualitative_value: v.qualitative_value || null,
              reference_range_id: isValidUuid(v.reference_range_id) ? v.reference_range_id : null,
              indicator: v.indicator || 'NORMAL',
              notes: v.notes || null
            });
          }
        }

        if (valuesToInsert.length > 0) {
          const { error: valErr } = await this.supabase.client
            .from('result_values')
            .insert(valuesToInsert);

          if (valErr) {
            return { success: false, error: valErr.message };
          }
        }
      }

      // 3. Actualizar estado de order_tests
      let testStatus: TestStatus = 'EN_PROCESO';
      if (payload.status === 'COMPLETADO') testStatus = 'COMPLETADO';
      if (payload.status === 'VALIDADO') testStatus = 'VALIDADO';

      const orderTestUpdate: any = {
        status: testStatus,
        updated_at: new Date().toISOString()
      };
      if (payload.status === 'COMPLETADO') {
        orderTestUpdate.completed_at = new Date().toISOString();
      }
      if (payload.status === 'VALIDADO') {
        orderTestUpdate.validated_at = new Date().toISOString();
        orderTestUpdate.validated_by = user.id;
      }

      await this.supabase.client
        .from('order_tests')
        .update(orderTestUpdate)
        .eq('id', payload.order_test_id);

      // 4. Comprobar si todos los estudios de la orden están listos o validados
      await this.updateOrderAggregateStatus(payload.order_test_id);

      return { success: true, resultId: targetResultId };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Validar resultado formalmente por profesional facultativo
   */
  async validateResult(orderTestId: string, resultId: string, validationNotes?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const user = this.supabase.currentUser();
      if (!user) return { success: false, error: 'Usuario no autenticado.' };

      const now = new Date().toISOString();

      // Actualizar resultado
      const { error: rErr } = await this.supabase.client
        .from('results')
        .update({
          status: 'VALIDADO',
          validated_by: user.id,
          validation_date: now,
          validation_notes: validationNotes || null,
          updated_at: now
        })
        .eq('id', resultId);

      if (rErr) return { success: false, error: rErr.message };

      // Actualizar order_tests
      await this.supabase.client
        .from('order_tests')
        .update({
          status: 'VALIDADO',
          validated_at: now,
          validated_by: user.id,
          updated_at: now
        })
        .eq('id', orderTestId);

      // Actualizar orden general
      await this.updateOrderAggregateStatus(orderTestId);

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Eliminar resultados de un estudio (exclusivo para Administrador)
   * Invoca la función RPC delete_clinical_result o borra los registros de result_values y results,
   * y restablece order_tests a 'PENDIENTE' recalculando el estado de la orden.
   */
  async deleteResult(orderTestId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const role = this.supabase.currentRole();
      if (role && role !== 'ADMIN') {
        return {
          success: false,
          error: 'Operación denegada: Solo los administradores tienen autorización para eliminar resultados.'
        };
      }

      // 1. Intentar primero con la función RPC delete_clinical_result (SECURITY DEFINER)
      const { data: rpcRes, error: rpcError } = await this.supabase.client.rpc('delete_clinical_result', {
        p_order_test_id: orderTestId,
        p_reason: reason?.trim() || null
      });

      if (!rpcError && rpcRes) {
        if (rpcRes.success) {
          return { success: true };
        } else {
          return { success: false, error: rpcRes.error || 'No se pudo eliminar el resultado.' };
        }
      }

      const isMissingRpc = rpcError && (
        rpcError.message?.includes('function') ||
        rpcError.message?.includes('does not exist') ||
        rpcError.code === '42883'
      );

      if (!isMissingRpc && rpcError) {
        console.error('Error en RPC delete_clinical_result:', rpcError);
        return { success: false, error: rpcError.message };
      }

      // Fallback directo a la tabla
      const { data: results } = await this.supabase.client
        .from('results')
        .select('id')
        .eq('order_test_id', orderTestId);

      const resultIds = results?.map(r => r.id) || [];
      if (resultIds.length > 0) {
        await this.supabase.client
          .from('result_values')
          .delete()
          .in('result_id', resultIds);

        await this.supabase.client
          .from('results')
          .delete()
          .eq('order_test_id', orderTestId);
      }

      // Restablecer order_tests a PENDIENTE
      await this.supabase.client
        .from('order_tests')
        .update({
          status: 'PENDIENTE',
          completed_at: null,
          validated_at: null,
          validated_by: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', orderTestId);

      // Recalcular estado de la orden
      await this.updateOrderAggregateStatus(orderTestId);

      return { success: true };
    } catch (err: any) {
      console.error('Error inesperado al eliminar resultados:', err);
      return { success: false, error: err.message || 'Error inesperado al eliminar el resultado.' };
    }
  }

  /**
   * Actualizar el estado agregado de la orden en función del progreso de todos sus estudios
   */
  private async updateOrderAggregateStatus(orderTestId: string): Promise<void> {
    try {
      // Obtener order_id
      const { data: ot } = await this.supabase.client
        .from('order_tests')
        .select('order_id')
        .eq('id', orderTestId)
        .single();

      if (!ot?.order_id) return;
      const orderId = ot.order_id;

      // Obtener todos los tests de la orden
      const { data: allTests } = await this.supabase.client
        .from('order_tests')
        .select('status')
        .eq('order_id', orderId);

      if (!allTests || allTests.length === 0) return;

      const allStatuses = allTests.map(t => t.status);
      let newOrderStatus: TestStatus = 'EN_PROCESO';

      if (allStatuses.every(s => s === 'VALIDADO' || s === 'ENTREGADO')) {
        newOrderStatus = 'VALIDADO';
      } else if (allStatuses.every(s => s === 'COMPLETADO' || s === 'VALIDADO')) {
        newOrderStatus = 'COMPLETADO';
      } else if (allStatuses.every(s => s === 'PENDIENTE')) {
        newOrderStatus = 'PENDIENTE';
      }

      await this.supabase.client
        .from('orders')
        .update({ test_status: newOrderStatus, updated_at: new Date().toISOString() })
        .eq('id', orderId);
    } catch (err) {
      console.warn('Error sincronizando estado general de la orden:', err);
    }
  }

  /**
   * Obtener todas las pruebas clínicas y sus últimos resultados para imprimir el Informe Completo
   */
  async getOrderResultsForReport(orderId: string): Promise<{ order: any; tests: any[]; error?: string }> {
    try {
      // 1. Obtener orden
      const { data: order, error: oErr } = await this.supabase.client
        .from('orders')
        .select(`
          *,
          patient:patients(*),
          creator:user_profiles!created_by(id, full_name, role)
        `)
        .eq('id', orderId)
        .single();

      if (oErr || !order) return { order: null, tests: [], error: oErr?.message || 'Orden no encontrada.' };

      // 2. Obtener tests con resultados, categorías, parámetros y todos sus rangos de referencia
      const { data: tests, error: tErr } = await this.supabase.client
        .from('order_tests')
        .select(`
          *,
          study:studies(
            *,
            category:study_categories(*),
            parameters:study_parameters(
              *,
              reference_ranges(*)
            )
          ),
          validator:user_profiles!order_tests_validated_by_fkey(id, full_name, license_number, role),
          results(
            id, version, status, is_latest, technician_notes, validation_notes,
            values:result_values(
              id, parameter_id, numeric_value, text_value, qualitative_value, indicator, notes,
              parameter:study_parameters(
                *,
                reference_ranges(*)
              ),
              reference_range:reference_ranges(*)
            )
          )
        `)
        .eq('order_id', orderId);

      if (tErr) return { order, tests: [], error: tErr.message };

      // 3. Resolver automáticamente el rango de referencia de cada parámetro según edad y sexo del paciente
      const patientAge = order.patient?.age ?? this.calculateAge(order.patient?.birth_date);
      const patientGender = order.patient?.gender || 'AMBOS';

      const hasValidRange = (r: any) =>
        !!r && (
          (r.min_value !== null && r.min_value !== undefined) ||
          (r.max_value !== null && r.max_value !== undefined) ||
          !!r.expected_text ||
          (r.critical_low !== null && r.critical_low !== undefined) ||
          (r.critical_high !== null && r.critical_high !== undefined)
        );

      const enrichedTests = (tests || []).map((t: any) => {
        const studyParams: StudyParameter[] = (t.study?.parameters || [])
          .map((sp: StudyParameter) => ({
            ...sp,
            matched_range: this.matchReferenceRange(sp, patientAge, patientGender)
          }))
          .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0));
        if (t.study) {
          t.study = { ...t.study, parameters: studyParams };
        }
        const results = (t.results || []).map((res: any) => {
          const values = (res.values || [])
            .map((rv: any) => {
              const fullParam: StudyParameter =
                rv.parameter ||
                studyParams.find(sp => sp.id === rv.parameter_id) ||
                null;

              let resolvedRange = hasValidRange(rv.reference_range) ? rv.reference_range : null;
              if (!resolvedRange && fullParam) {
                resolvedRange = this.matchReferenceRange(fullParam, patientAge, patientGender);
              }

              return {
                ...rv,
                parameter: fullParam,
                reference_range: resolvedRange
              };
            })
            .sort((a: any, b: any) => (a.parameter?.display_order ?? 0) - (b.parameter?.display_order ?? 0));

          return { ...res, values };
        });

        return { ...t, results };
      });

      return { order, tests: enrichedTests };
    } catch (err: any) {
      return { order: null, tests: [], error: err.message };
    }
  }
}
