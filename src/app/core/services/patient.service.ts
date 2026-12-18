import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Patient, Order, Payment } from '../models';

export interface PatientFinancialSummary {
  totalOrdersCount: number;
  totalBilled: number;
  totalPaid: number;
  totalBalanceDue: number;
}

@Injectable({
  providedIn: 'root'
})
export class PatientService {
  private supabase = inject(SupabaseService);

  /**
   * Calcular la edad cronológica a partir de la fecha de nacimiento
   */
  calculateAge(birthDateString: string): number {
    if (!birthDateString) return 0;
    const birthDate = new Date(birthDateString);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }

  /**
   * Obtener listado de pacientes con filtros de búsqueda y paginación
   */
  async getPatients(options?: {
    search?: string;
    activeOnly?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Patient[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('patients')
        .select('*', { count: 'exact' });

      if (options?.activeOnly) {
        query = query.eq('is_active', true);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        query = query.or(
          `code.ilike.%${term}%,first_names.ilike.%${term}%,last_names.ilike.%${term}%,identification_document.ilike.%${term}%`
        );
      }

      query = query.order('last_names', { ascending: true })
                   .order('first_names', { ascending: true });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;

      if (error) {
        console.error('Error al consultar pacientes:', error);
        return { data: [], count: 0, error: error.message };
      }

      // Enriquecer pacientes con edad calculada
      const enriched: Patient[] = (data || []).map(p => ({
        ...p,
        age: this.calculateAge(p.birth_date)
      }));

      return { data: enriched, count: count || 0 };
    } catch (err: any) {
      console.error('Error inesperado en getPatients:', err);
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Obtener un paciente por su ID único
   */
  async getPatientById(id: string): Promise<{ data?: Patient; error?: string }> {
    try {
      const { data, error } = await this.supabase.client
        .from('patients')
        .select('*')
        .eq('id', id)
        .single();

      if (error) return { error: error.message };
      if (!data) return { error: 'Paciente no encontrado.' };

      const patient: Patient = {
        ...data,
        age: this.calculateAge(data.birth_date)
      };

      return { data: patient };
    } catch (err: any) {
      return { error: err.message };
    }
  }

  /**
   * Generar el siguiente código de paciente disponible vía función SQL
   */
  async getNextPatientCode(): Promise<string> {
    try {
      const { data, error } = await this.supabase.client
        .from('patients')
        .select('code')
        .order('code', { ascending: false })
        .limit(1);

      if (!error && data && data.length > 0) {
        const lastCode = data[0].code;
        const numPart = lastCode.replace(/\D/g, '');
        if (numPart) {
          const nextNum = parseInt(numPart, 10) + 1;
          return `PAC-${nextNum.toString().padStart(6, '0')}`;
        }
      }

      const { data: rpcData } = await this.supabase.client.rpc('generate_patient_code');
      if (rpcData) return rpcData as string;

      return 'PAC-000001';
    } catch {
      return 'PAC-000001';
    }
  }

  /**
   * Registrar un nuevo paciente
   */
  async createPatient(payload: {
    first_names: string;
    last_names: string;
    birth_date: string;
    gender: 'M' | 'F';
    phone?: string;
    email?: string;
    address?: string;
    identification_document?: string;
    nit?: string;
    notes?: string;
    code?: string;
  }): Promise<{ success: boolean; data?: Patient; error?: string }> {
    try {
      const code = payload.code || (await this.getNextPatientCode());

      const { data, error } = await this.supabase.client
        .from('patients')
        .insert({
          code,
          first_names: payload.first_names.trim(),
          last_names: payload.last_names.trim(),
          birth_date: payload.birth_date,
          gender: payload.gender,
          phone: payload.phone?.trim() || null,
          email: payload.email?.trim() || null,
          address: payload.address?.trim() || null,
          identification_document: payload.identification_document?.trim() || null,
          ...(payload.nit?.trim() ? { nit: payload.nit.trim() } : {}),
          notes: payload.notes?.trim() || null,
          is_active: true
        })
        .select()
        .single();

      if (error) {
        return { success: false, error: this.translateDbError(error.message) };
      }

      const patient: Patient = {
        ...data,
        age: this.calculateAge(data.birth_date)
      };

      return { success: true, data: patient };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Actualizar los datos de un paciente existente
   */
  async updatePatient(id: string, payload: Partial<Patient>): Promise<{ success: boolean; data?: Patient; error?: string }> {
    try {
      const updateData: any = {};
      if (payload.first_names !== undefined) updateData.first_names = payload.first_names.trim();
      if (payload.last_names !== undefined) updateData.last_names = payload.last_names.trim();
      if (payload.birth_date !== undefined) updateData.birth_date = payload.birth_date;
      if (payload.gender !== undefined) updateData.gender = payload.gender;
      if (payload.phone !== undefined) updateData.phone = payload.phone?.trim() || null;
      if (payload.email !== undefined) updateData.email = payload.email?.trim() || null;
      if (payload.address !== undefined) updateData.address = payload.address?.trim() || null;
      if (payload.identification_document !== undefined) updateData.identification_document = payload.identification_document?.trim() || null;
      if (payload.nit?.trim()) updateData.nit = payload.nit.trim();
      if (payload.notes !== undefined) updateData.notes = payload.notes?.trim() || null;

      const { data, error } = await this.supabase.client
        .from('patients')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return { success: false, error: this.translateDbError(error.message) };
      }

      return {
        success: true,
        data: {
          ...data,
          age: this.calculateAge(data.birth_date)
        }
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Desactivar o Activar paciente (borrado lógico)
   */
  async togglePatientStatus(id: string, is_active: boolean): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('patients')
        .update({ is_active })
        .eq('id', id);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Resumen financiero del paciente (total facturado, total pagado, saldo pendiente)
   */
  async getPatientFinancialSummary(patientId: string): Promise<PatientFinancialSummary> {
    try {
      const { data: orders, error } = await this.supabase.client
        .from('orders')
        .select('total, amount_paid, balance_due')
        .eq('patient_id', patientId)
        .is('deleted_at', null);

      if (error || !orders) {
        return { totalOrdersCount: 0, totalBilled: 0, totalPaid: 0, totalBalanceDue: 0 };
      }

      const totalOrdersCount = orders.length;
      const totalBilled = orders.reduce((acc, o) => acc + Number(o.total || 0), 0);
      const totalPaid = orders.reduce((acc, o) => acc + Number(o.amount_paid || 0), 0);
      const totalBalanceDue = orders.reduce((acc, o) => acc + Number(o.balance_due || 0), 0);

      return { totalOrdersCount, totalBilled, totalPaid, totalBalanceDue };
    } catch {
      return { totalOrdersCount: 0, totalBilled: 0, totalPaid: 0, totalBalanceDue: 0 };
    }
  }

  /**
   * Historial de órdenes del paciente
   */
  async getPatientOrders(patientId: string): Promise<Order[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('orders')
        .select(`
          *,
          items:order_items(*),
          tests:order_tests(
            *,
            study:studies(name, code, sample_type)
          )
        `)
        .eq('patient_id', patientId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error al consultar órdenes del paciente:', error);
        return [];
      }
      return data || [];
    } catch {
      return [];
    }
  }

  /**
   * Historial de pagos del paciente
   */
  async getPatientPayments(patientId: string): Promise<Payment[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('payments')
        .select(`
          *,
          order:orders!inner(order_number, deleted_at),
          receiver:user_profiles(full_name)
        `)
        .eq('patient_id', patientId)
        .is('order.deleted_at', null)
        .order('payment_date', { ascending: false });

      if (error) {
        console.error('Error al consultar pagos del paciente:', error);
        return [];
      }
      return data || [];
    } catch {
      return [];
    }
  }

  private translateDbError(msg: string): string {
    if (msg.includes('patients_code_key')) {
      return 'Ya existe un paciente con este código único.';
    }
    return msg;
  }
}
