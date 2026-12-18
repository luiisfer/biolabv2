import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Payment, RegisterPaymentPayload, PaymentMethod, Order } from '../models';

export interface PaymentFinancialMetrics {
  totalCollected: number;
  totalTransactions: number;
  byMethod: {
    efectivo: number;
    transferencia: number;
    tarjeta: number;
    otros: number;
  };
  todayTotal: number;
  monthTotal: number;
  totalReceivable: number;
  pendingOrdersCount: number;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private supabase = inject(SupabaseService);

  /**
   * Consultar listado de pagos/abonos con filtros
   */
  async getPayments(options?: {
    search?: string;
    method?: PaymentMethod;
    startDate?: string;
    endDate?: string;
    patientId?: string;
    orderId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Payment[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('payments')
        .select(`
          *,
          order:orders!inner(id, order_number, total, amount_paid, balance_due, payment_status, created_at, deleted_at),
          patient:patients(id, code, first_names, last_names, identification_document, phone),
          receiver:user_profiles!received_by(id, full_name, role)
        `, { count: 'exact' })
        .is('order.deleted_at', null);

      if (options?.patientId) {
        query = query.eq('patient_id', options.patientId);
      }

      if (options?.orderId) {
        query = query.eq('order_id', options.orderId);
      }

      if (options?.method) {
        query = query.eq('payment_method', options.method);
      }

      if (options?.startDate) {
        query = query.gte('payment_date', `${options.startDate}T00:00:00Z`);
      }

      if (options?.endDate) {
        query = query.lte('payment_date', `${options.endDate}T23:59:59Z`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        // Buscar por código de referencia o buscar pacientes que coincidan
        const { data: matchedPatients } = await this.supabase.client
          .from('patients')
          .select('id')
          .or(`first_names.ilike.%${term}%,last_names.ilike.%${term}%,code.ilike.%${term}%`)
          .limit(50);

        const { data: matchedOrders } = await this.supabase.client
          .from('orders')
          .select('id')
          .ilike('order_number', `%${term}%`)
          .limit(50);

        const patientIds = matchedPatients?.map(p => p.id) || [];
        const orderIds = matchedOrders?.map(o => o.id) || [];

        const orClauses: string[] = [`reference_code.ilike.%${term}%`];
        if (patientIds.length > 0) orClauses.push(`patient_id.in.(${patientIds.join(',')})`);
        if (orderIds.length > 0) orClauses.push(`order_id.in.(${orderIds.join(',')})`);

        query = query.or(orClauses.join(','));
      }

      query = query.order('payment_date', { ascending: false });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;

      if (error) {
        console.error('Error al consultar pagos:', error);
        return { data: [], count: 0, error: error.message };
      }

      return { data: (data as Payment[]) || [], count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Obtener un pago específico con relaciones completas
   */
  async getPaymentById(paymentId: string): Promise<Payment | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('payments')
        .select(`
          *,
          order:orders(id, order_number, total, amount_paid, balance_due, payment_status, created_at),
          patient:patients(id, code, first_names, last_names, identification_document, phone, gender, birth_date),
          receiver:user_profiles!received_by(id, full_name, role)
        `)
        .eq('id', paymentId)
        .single();

      if (error || !data) return null;
      return data as Payment;
    } catch {
      return null;
    }
  }

  /**
   * Obtener resumen y métricas de cobros (diario, mensual, por método y cuentas por cobrar)
   */
  async getFinancialMetrics(): Promise<PaymentFinancialMetrics> {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    try {
      // 1. Pagos del día de hoy (solo de órdenes activas)
      const { data: todayPayments } = await this.supabase.client
        .from('payments')
        .select('amount, payment_method, order:orders!inner(deleted_at)')
        .is('order.deleted_at', null)
        .gte('payment_date', `${todayStr}T00:00:00Z`);

      // 2. Pagos de todo el mes en curso (solo de órdenes activas)
      const { data: monthPayments } = await this.supabase.client
        .from('payments')
        .select('amount, payment_method, order:orders!inner(deleted_at)')
        .is('order.deleted_at', null)
        .gte('payment_date', monthStart);

      // 3. Cuentas por cobrar (órdenes activas con saldo pendiente > 0)
      const { data: pendingOrders } = await this.supabase.client
        .from('orders')
        .select('balance_due')
        .is('deleted_at', null)
        .gt('balance_due', 0);

      const todayList = todayPayments || [];
      const monthList = monthPayments || [];
      const pendingList = pendingOrders || [];

      const todayTotal = todayList.reduce((acc, p) => acc + Number(p.amount || 0), 0);
      const monthTotal = monthList.reduce((acc, p) => acc + Number(p.amount || 0), 0);

      const byMethod = {
        efectivo: monthList.filter(p => p.payment_method === 'EFECTIVO').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        transferencia: monthList.filter(p => p.payment_method === 'TRANSFERENCIA').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        tarjeta: monthList.filter(p => p.payment_method === 'TARJETA').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        otros: monthList.filter(p => p.payment_method === 'OTROS').reduce((acc, p) => acc + Number(p.amount || 0), 0)
      };

      const totalReceivable = pendingList.reduce((acc, o) => acc + Number(o.balance_due || 0), 0);

      return {
        totalCollected: monthTotal,
        totalTransactions: monthList.length,
        byMethod,
        todayTotal,
        monthTotal,
        totalReceivable,
        pendingOrdersCount: pendingList.length
      };
    } catch (err) {
      console.error('Error calculando métricas financieras:', err);
      return {
        totalCollected: 0,
        totalTransactions: 0,
        byMethod: { efectivo: 0, transferencia: 0, tarjeta: 0, otros: 0 },
        todayTotal: 0,
        monthTotal: 0,
        totalReceivable: 0,
        pendingOrdersCount: 0
      };
    }
  }

  /**
   * Consultar órdenes con saldo pendiente (Cuentas por Cobrar)
   */
  async getPendingReceivables(options?: {
    search?: string;
    statusFilter?: 'CON_SALDO' | 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'TODAS';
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
          items:order_items(*),
          creator:user_profiles!created_by(id, full_name, role)
        `, { count: 'exact' })
        .is('deleted_at', null);

      const filterMode = options?.statusFilter || 'CON_SALDO';
      if (filterMode === 'CON_SALDO') {
        query = query.gt('balance_due', 0);
      } else if (filterMode === 'PENDIENTE' || filterMode === 'PARCIAL' || filterMode === 'PAGADO') {
        query = query.eq('payment_status', filterMode);
      }

      if (options?.startDate) {
        query = query.gte('created_at', `${options.startDate}T00:00:00Z`);
      }

      if (options?.endDate) {
        query = query.lte('created_at', `${options.endDate}T23:59:59Z`);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        const { data: matchedPatients } = await this.supabase.client
          .from('patients')
          .select('id')
          .or(`first_names.ilike.%${term}%,last_names.ilike.%${term}%,code.ilike.%${term}%`)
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
        return { data: [], count: 0, error: error.message };
      }

      return { data: (data as Order[]) || [], count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Registrar pago o abono mediante función transaccional PostgreSQL
   */
  async registerPayment(payload: RegisterPaymentPayload): Promise<{ success: boolean; data?: any; error?: string }> {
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
}
