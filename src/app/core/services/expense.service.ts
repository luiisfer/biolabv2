import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Expense, ExpenseCategory } from '../models';

export interface ExpenseMetrics {
  totalMonth: number;
  totalToday: number;
  totalCount: number;
  byCategory: Record<ExpenseCategory, number>;
}

@Injectable({
  providedIn: 'root'
})
export class ExpenseService {
  private supabase = inject(SupabaseService);

  /**
   * Consultar listado de gastos operativos
   */
  async getExpenses(options?: {
    category?: ExpenseCategory;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: Expense[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('expenses')
        .select(`
          *,
          user:user_profiles!registered_by(id, full_name, role)
        `, { count: 'exact' });

      if (options?.category) {
        query = query.eq('category', options.category);
      }

      if (options?.startDate) {
        query = query.gte('expense_date', options.startDate);
      }

      if (options?.endDate) {
        query = query.lte('expense_date', options.endDate);
      }

      if (options?.search && options.search.trim()) {
        const term = options.search.trim();
        query = query.or(`description.ilike.%${term}%,notes.ilike.%${term}%`);
      }

      query = query.order('expense_date', { ascending: false }).order('created_at', { ascending: false });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;
      if (error) {
        console.error('Error al consultar gastos:', error);
        return { data: [], count: 0, error: error.message };
      }

      return { data: (data as Expense[]) || [], count: count || 0 };
    } catch (err: any) {
      return { data: [], count: 0, error: err.message };
    }
  }

  /**
   * Registrar nuevo gasto operativo
   */
  async createExpense(payload: {
    description: string;
    category: ExpenseCategory;
    amount: number;
    expense_date?: string;
    notes?: string;
  }): Promise<{ success: boolean; data?: Expense; error?: string }> {
    try {
      const user = this.supabase.currentUser();
      if (!user) {
        return { success: false, error: 'Usuario no autenticado.' };
      }

      const { data, error } = await this.supabase.client
        .from('expenses')
        .insert({
          description: payload.description.trim(),
          category: payload.category,
          amount: Number(payload.amount),
          expense_date: payload.expense_date || new Date().toISOString().split('T')[0],
          notes: payload.notes?.trim() || null,
          registered_by: user.id
        })
        .select(`
          *,
          user:user_profiles!registered_by(id, full_name, role)
        `)
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data: data as Expense };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Actualizar gasto existente
   */
  async updateExpense(id: string, payload: {
    description?: string;
    category?: ExpenseCategory;
    amount?: number;
    expense_date?: string;
    notes?: string;
  }): Promise<{ success: boolean; data?: Expense; error?: string }> {
    try {
      const updateData: any = { updated_at: new Date().toISOString() };
      if (payload.description !== undefined) updateData.description = payload.description.trim();
      if (payload.category !== undefined) updateData.category = payload.category;
      if (payload.amount !== undefined) updateData.amount = Number(payload.amount);
      if (payload.expense_date !== undefined) updateData.expense_date = payload.expense_date;
      if (payload.notes !== undefined) updateData.notes = payload.notes?.trim() || null;

      const { data, error } = await this.supabase.client
        .from('expenses')
        .update(updateData)
        .eq('id', id)
        .select(`
          *,
          user:user_profiles!registered_by(id, full_name, role)
        `)
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data: data as Expense };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Eliminar gasto operativo
   */
  async deleteExpense(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.supabase.client
        .from('expenses')
        .delete()
        .eq('id', id);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Obtener métricas de gastos del mes
   */
  async getExpenseMetrics(): Promise<ExpenseMetrics> {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

    const defaultCategories: Record<ExpenseCategory, number> = {
      REACTIVOS: 0,
      MATERIAL_MEDICO: 0,
      MANTENIMIENTO: 0,
      ALQUILER: 0,
      SERVICIOS_BASICOS: 0,
      SALARIOS: 0,
      OTROS: 0
    };

    try {
      const { data: monthExpenses } = await this.supabase.client
        .from('expenses')
        .select('amount, category, expense_date')
        .gte('expense_date', monthStart);

      const list = monthExpenses || [];
      const totalMonth = list.reduce((acc, e) => acc + Number(e.amount || 0), 0);
      const totalToday = list
        .filter(e => e.expense_date === todayStr)
        .reduce((acc, e) => acc + Number(e.amount || 0), 0);

      const byCategory = { ...defaultCategories };
      list.forEach(e => {
        const cat = e.category as ExpenseCategory;
        if (byCategory[cat] !== undefined) {
          byCategory[cat] += Number(e.amount || 0);
        }
      });

      return {
        totalMonth,
        totalToday,
        totalCount: list.length,
        byCategory
      };
    } catch (err) {
      console.error('Error calculando métricas de gastos:', err);
      return {
        totalMonth: 0,
        totalToday: 0,
        totalCount: 0,
        byCategory: defaultCategories
      };
    }
  }
}
