import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Order, CreateOrderPayload, PaymentMethod, PaymentStatus, TestStatus } from '../models';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private supabase = inject(SupabaseService);

  /**
   * Crear Orden Clínica transaccional (ejecuta RPC PostgreSQL create_clinical_order)
   * y opcionalmente registra el abono/pago inicial con register_payment
   */
  async createOrder(
    payload: CreateOrderPayload,
    initialPayment?: {
      amount: number;
      payment_method: PaymentMethod;
      reference_code?: string;
      notes?: string;
    }
  ): Promise<{ success: boolean; data?: Order; error?: string }> {
    try {
      // 1. Invocar función transaccional de PostgreSQL
      const { data: rpcRes, error: rpcError } = await this.supabase.client.rpc('create_clinical_order', {
        p_patient_id: payload.patient_id,
        p_discount: Number(payload.discount || 0),
        p_notes: payload.notes?.trim() || null,
        p_items: payload.items
      });

      if (rpcError || !rpcRes?.success) {
        return {
          success: false,
          error: rpcError?.message || rpcRes?.error || 'Error al procesar la orden en base de datos.'
        };
      }

      const orderId: string = rpcRes.order_id;

      // 2. Si se ingresó un pago o abono inicial en recepción, procesarlo de inmediato
      if (initialPayment && initialPayment.amount > 0) {
        const { error: payError } = await this.supabase.client.rpc('register_payment', {
          p_order_id: orderId,
          p_amount: Number(initialPayment.amount),
          p_method: initialPayment.payment_method,
          p_reference: initialPayment.reference_code?.trim() || null,
          p_notes: initialPayment.notes?.trim() || 'Abono inicial en recepción de orden'
        });

        if (payError) {
          console.warn('Orden creada pero ocurrió un fallo registrando el abono inicial:', payError.message);
        }
      }

      // 3. Cargar la orden completa con todas sus relaciones
      const fullOrder = await this.getOrderById(orderId);
      if (!fullOrder) {
        return { success: false, error: 'Orden creada pero no pudo ser recuperada.' };
      }

      return { success: true, data: fullOrder };
    } catch (err: any) {
      console.error('Error en createOrder:', err);
      return { success: false, error: err.message || 'Error inesperado al crear orden.' };
    }
  }

  /**
   * Consultar listado de órdenes con filtros avanzados
   */
  async getOrders(options?: {
    search?: string;
    paymentStatus?: PaymentStatus;
    testStatus?: TestStatus;
    patientId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Order[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('orders')
        .select(`
          *,
          patient:patients(*),
          creator:user_profiles!created_by(id, full_name, role),
          items:order_items(*),
          tests:order_tests(
            id, status,
            study:studies(id, code, name, sample_type)
          )
        `, { count: 'exact' })
        .is('deleted_at', null);

      if (options?.patientId) {
        query = query.eq('patient_id', options.patientId);
      }

      if (options?.paymentStatus) {
        query = query.eq('payment_status', options.paymentStatus);
      }

      if (options?.testStatus) {
        query = query.eq('test_status', options.testStatus);
      }

      if (options?.startDate) {
        query = query.gte('created_at', `${options.startDate}T00:00:00Z`);
      }

      if (options?.endDate) {
        query = query.lte('created_at', `${options.endDate}T23:59:59Z`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        // Buscar también pacientes que coincidan para incluir sus órdenes
        const { data: matchedPatients } = await this.supabase.client
          .from('patients')
          .select('id')
          .or(`first_names.ilike.%${term}%,last_names.ilike.%${term}%,code.ilike.%${term}%,identification_document.ilike.%${term}%`)
          .limit(50);

        const patientIds = matchedPatients?.map(p => p.id) || [];
        if (patientIds.length > 0) {
          query = query.or(`order_number.ilike.%${term}%,patient_id.in.(${patientIds.join(',')})`);
        } else {
          query = query.or(`order_number.ilike.%${term}%`);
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
        console.error('Error al consultar órdenes:', error);
        return { data: [], count: 0, error: error.message };
      }

      return { data: (data as Order[]) || [], count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Obtener una orden completa por su ID con items, pruebas analíticas y pagos
   */
  async getOrderById(orderId: string): Promise<Order | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('orders')
        .select(`
          *,
          patient:patients(*),
          creator:user_profiles!created_by(id, full_name, email, role),
          items:order_items(*),
          tests:order_tests(
            *,
            study:studies(*),
            validator:user_profiles!order_tests_validated_by_fkey(full_name, license_number)
          ),
          payments:payments(
            *,
            receiver:user_profiles!received_by(full_name)
          )
        `)
        .eq('id', orderId)
        .is('deleted_at', null)
        .single();

      if (error || !data) {
        console.error('Error al obtener orden por ID:', error);
        return null;
      }

      return data as Order;
    } catch (err) {
      console.error('Error inesperado al recuperar orden:', err);
      return null;
    }
  }

  /**
   * Registrar un abono o cancelación sobre una orden existente
   */
  async registerPayment(payload: {
    order_id: string;
    amount: number;
    payment_method: PaymentMethod;
    reference_code?: string;
    notes?: string;
  }): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const { data, error } = await this.supabase.client.rpc('register_payment', {
        p_order_id: payload.order_id,
        p_amount: Number(payload.amount),
        p_method: payload.payment_method,
        p_reference: payload.reference_code?.trim() || null,
        p_notes: payload.notes?.trim() || null
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Anular / Cancelar orden clínicamente (borrado lógico con bitácora)
   */
  async cancelOrder(orderId: string, reason: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('orders')
        .update({
          deleted_at: new Date().toISOString(),
          notes: `[CANCELADA: ${reason.trim()}]`
        })
        .eq('id', orderId);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Eliminar orden clínica (exclusivo para perfil Administrador)
   * Invoca la función RPC transaccional delete_clinical_order (SECURITY DEFINER)
   * o realiza un borrado lógico en orders con bitácora.
   */
  async deleteOrder(orderId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const role = this.supabase.currentRole();
      if (role && role !== 'ADMIN') {
        return {
          success: false,
          error: 'Operación denegada: Solo los administradores tienen autorización para eliminar órdenes.'
        };
      }

      // 1. Intentar primero con la función RPC transaccional delete_clinical_order (SECURITY DEFINER)
      const { data: rpcRes, error: rpcError } = await this.supabase.client.rpc('delete_clinical_order', {
        p_order_id: orderId,
        p_reason: reason?.trim() || null
      });

      if (!rpcError && rpcRes?.success) {
        return { success: true };
      }

      // Si el RPC denegó explícitamente por permisos de rol o inexistencia, retornar ese mensaje
      const rpcErrMsg: string = rpcRes?.error || rpcError?.message || '';
      if (rpcRes && !rpcRes.success && (rpcErrMsg.includes('Operación denegada') || rpcErrMsg.includes('no existe'))) {
        return { success: false, error: rpcErrMsg };
      }

      // 2. Fallback directo sobre public.orders (cubre casos donde la versión previa del RPC fallaba por order_tests_status_check o no existe el RPC)
      const { data: currentOrder } = await this.supabase.client
        .from('orders')
        .select('order_number, notes')
        .eq('id', orderId)
        .maybeSingle();

      const auditTag = reason ? `[ELIMINADA: ${reason.trim()}]` : '[ELIMINADA POR ADMINISTRADOR]';
      const updatedNotes = currentOrder?.notes
        ? `${currentOrder.notes} | ${auditTag}`
        : auditTag;
      const deletedAt = new Date().toISOString();

      const { error } = await this.supabase.client
        .from('orders')
        .update({
          deleted_at: deletedAt,
          notes: updatedNotes
        })
        .eq('id', orderId);

      if (error) {
        console.error('Error al eliminar orden (fallback):', error);
        return { success: false, error: error.message };
      }

      // Registrar en bitácora de auditoría sin bloquear si falla
      const currentUser = this.supabase.currentUser();
      await this.supabase.client.from('audit_logs').insert({
        table_name: 'orders',
        record_id: orderId,
        action: 'DELETE',
        old_data: currentOrder?.order_number ? { order_number: currentOrder.order_number } : null,
        new_data: { deleted_at: deletedAt, reason: auditTag },
        performed_by: currentUser?.id || null
      });

      return { success: true };
    } catch (err: any) {
      console.error('Error inesperado al eliminar orden:', err);
      return { success: false, error: err.message || 'Error inesperado al eliminar la orden.' };
    }
  }
}
