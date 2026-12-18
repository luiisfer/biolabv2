import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuditLog, AuditAction } from '../models/audit.model';
import { ExpenseCategory } from '../models/expense.model';
import { PaymentMethod } from '../models/payment.model';

export interface DashboardKpis {
  todayIncome: number;
  todayOrdersCount: number;
  pendingTestsCount: number;
  criticalAlertsCount: number;
  totalReceivable: number;
  pendingOrdersCount: number;
  monthIncome: number;
  monthExpenses: number;
  monthNetProfit: number;
  totalPatientsCount: number;
}

export interface MonthlyFinancialPoint {
  key: string;       // YYYY-MM
  label: string;     // e.g. 'Nov 2026'
  income: number;
  expenses: number;
  netProfit: number;
  ordersCount: number;
}

export interface TopStudyItem {
  id: string;
  code: string;
  name: string;
  categoryName: string;
  categoryColor: string;
  orderCount: number;
  totalRevenue: number;
  percentage: number;
}

export interface CategoryDistributionItem {
  categoryId: string;
  categoryName: string;
  color: string;
  count: number;
  percentage: number;
}

export interface OrderStatusStat {
  status: string;
  label: string;
  count: number;
  color: string;
  percentage: number;
}

export interface FinancialReportData {
  startDate: string;
  endDate: string;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  profitMargin: number; // Porcentaje
  totalTransactions: number;
  averageTicket: number;
  incomeByMethod: {
    efectivo: number;
    tarjeta: number;
    transferencia: number;
    otros: number;
  };
  expensesByCategory: Record<string, number>;
  dailyBreakdown: Array<{
    date: string;
    income: number;
    expenses: number;
    netProfit: number;
    transactions: number;
  }>;
}

export interface AnalyticalReportData {
  startDate: string;
  endDate: string;
  totalTests: number;
  totalOrders: number;
  completedTests: number;
  validatedTests: number;
  pendingTests: number;
  abnormalCount: number;
  criticalCount: number;
  categoryStats: CategoryDistributionItem[];
  topStudies: TopStudyItem[];
  statusDistribution: OrderStatusStat[];
}

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private supabase = inject(SupabaseService);

  /**
   * Obtener métricas KPI en tiempo real para el Dashboard principal
   */
  async getDashboardKpis(): Promise<DashboardKpis> {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    try {
      // 1. Pagos del día de hoy (solo de órdenes no eliminadas)
      const { data: todayPayments } = await this.supabase.client
        .from('payments')
        .select('amount, order:orders!inner(deleted_at)')
        .is('order.deleted_at', null)
        .gte('payment_date', `${todayStr}T00:00:00Z`);

      const todayIncome = (todayPayments || []).reduce((acc, p) => acc + Number(p.amount || 0), 0);

      // 2. Órdenes creadas hoy
      const { count: todayOrdersCount } = await this.supabase.client
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', `${todayStr}T00:00:00Z`)
        .is('deleted_at', null);

      // 3. Pruebas pendientes o en proceso en laboratorio (solo de órdenes no eliminadas)
      const { count: pendingTestsCount } = await this.supabase.client
        .from('order_tests')
        .select('id, order:orders!inner(deleted_at)', { count: 'exact', head: true })
        .is('order.deleted_at', null)
        .in('status', ['PENDIENTE', 'EN_PROCESO', 'BORRADOR']);

      // 4. Resultados con indicador crítico
      const { count: criticalAlertsCount } = await this.supabase.client
        .from('test_results')
        .select('id', { count: 'exact', head: true })
        .eq('indicator', 'CRITICO')
        .eq('is_latest', true);

      // 5. Cuentas por cobrar (saldo pendiente en órdenes activas)
      const { data: pendingOrders } = await this.supabase.client
        .from('orders')
        .select('balance_due')
        .is('deleted_at', null)
        .gt('balance_due', 0);

      const pendingOrdersList = pendingOrders || [];
      const totalReceivable = pendingOrdersList.reduce((acc, o) => acc + Number(o.balance_due || 0), 0);
      const pendingOrdersCount = pendingOrdersList.length;

      // 6. Ingresos del mes (solo de órdenes no eliminadas)
      const { data: monthPayments } = await this.supabase.client
        .from('payments')
        .select('amount, order:orders!inner(deleted_at)')
        .is('order.deleted_at', null)
        .gte('payment_date', monthStart);

      const monthIncome = (monthPayments || []).reduce((acc, p) => acc + Number(p.amount || 0), 0);

      // 7. Gastos del mes
      const { data: monthExpensesData } = await this.supabase.client
        .from('expenses')
        .select('amount')
        .gte('expense_date', todayStr.substring(0, 7) + '-01');

      const monthExpenses = (monthExpensesData || []).reduce((acc, e) => acc + Number(e.amount || 0), 0);

      // 8. Total de pacientes registrados
      const { count: totalPatientsCount } = await this.supabase.client
        .from('patients')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .is('deleted_at', null);

      return {
        todayIncome,
        todayOrdersCount: todayOrdersCount || 0,
        pendingTestsCount: pendingTestsCount || 0,
        criticalAlertsCount: criticalAlertsCount || 0,
        totalReceivable,
        pendingOrdersCount,
        monthIncome,
        monthExpenses,
        monthNetProfit: monthIncome - monthExpenses,
        totalPatientsCount: totalPatientsCount || 0
      };
    } catch (err) {
      console.error('Error cargando KPIs del dashboard:', err);
      return {
        todayIncome: 0,
        todayOrdersCount: 0,
        pendingTestsCount: 0,
        criticalAlertsCount: 0,
        totalReceivable: 0,
        pendingOrdersCount: 0,
        monthIncome: 0,
        monthExpenses: 0,
        monthNetProfit: 0,
        totalPatientsCount: 0
      };
    }
  }

  /**
   * Obtener tendencia financiera mensual (últimos N meses)
   */
  async getMonthlyFinancialTrend(monthsBack = 6): Promise<MonthlyFinancialPoint[]> {
    const months: MonthlyFinancialPoint[] = [];
    const now = new Date();

    // Generar claves de meses
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const label = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      months.push({ key, label, income: 0, expenses: 0, netProfit: 0, ordersCount: 0 });
    }

    const startFilterDate = `${months[0].key}-01`;

    try {
      // Consultar pagos
      const { data: payments } = await this.supabase.client
        .from('payments')
        .select('amount, payment_date')
        .gte('payment_date', `${startFilterDate}T00:00:00Z`);

      (payments || []).forEach(p => {
        const pKey = (p.payment_date || '').substring(0, 7);
        const match = months.find(m => m.key === pKey);
        if (match) {
          match.income += Number(p.amount || 0);
        }
      });

      // Consultar gastos
      const { data: expenses } = await this.supabase.client
        .from('expenses')
        .select('amount, expense_date')
        .gte('expense_date', startFilterDate);

      (expenses || []).forEach(e => {
        const eKey = (e.expense_date || '').substring(0, 7);
        const match = months.find(m => m.key === eKey);
        if (match) {
          match.expenses += Number(e.amount || 0);
        }
      });

      // Consultar órdenes
      const { data: orders } = await this.supabase.client
        .from('orders')
        .select('id, created_at')
        .is('deleted_at', null)
        .gte('created_at', `${startFilterDate}T00:00:00Z`);

      (orders || []).forEach(o => {
        const oKey = (o.created_at || '').substring(0, 7);
        const match = months.find(m => m.key === oKey);
        if (match) {
          match.ordersCount++;
        }
      });

      // Calcular utilidad neta
      months.forEach(m => {
        m.netProfit = m.income - m.expenses;
      });

      return months;
    } catch (err) {
      console.error('Error calculando tendencia mensual:', err);
      return months;
    }
  }

  /**
   * Obtener los estudios clínicos más solicitados
   */
  async getTopStudies(limit = 5): Promise<TopStudyItem[]> {
    try {
      const { data: items } = await this.supabase.client
        .from('order_items')
        .select(`
          study_id,
          item_name,
          total,
          study:studies(id, code, name, category:categories(name, color_code))
        `)
        .eq('item_type', 'STUDY');

      if (!items || items.length === 0) return [];

      const map = new Map<string, {
        id: string;
        code: string;
        name: string;
        categoryName: string;
        categoryColor: string;
        count: number;
        revenue: number;
      }>();

      let totalCount = 0;

      items.forEach(it => {
        const study = it.study as any;
        const id = it.study_id || 'unknown';
        const name = study?.name || it.item_name || 'Estudio';
        const code = study?.code || 'EST-???';
        const categoryName = study?.category?.name || 'General';
        const categoryColor = study?.category?.color_code || '#0284c7';
        const rev = Number(it.total || 0);

        totalCount++;

        if (!map.has(id)) {
          map.set(id, {
            id,
            code,
            name,
            categoryName,
            categoryColor,
            count: 1,
            revenue: rev
          });
        } else {
          const curr = map.get(id)!;
          curr.count++;
          curr.revenue += rev;
        }
      });

      const list = Array.from(map.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit)
        .map(item => ({
          id: item.id,
          code: item.code,
          name: item.name,
          categoryName: item.categoryName,
          categoryColor: item.categoryColor,
          orderCount: item.count,
          totalRevenue: item.revenue,
          percentage: totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0
        }));

      return list;
    } catch (err) {
      console.error('Error obteniendo top estudios:', err);
      return [];
    }
  }

  /**
   * Obtener distribución de órdenes por estado
   */
  async getOrderStatusDistribution(): Promise<OrderStatusStat[]> {
    try {
      const { data: orders } = await this.supabase.client
        .from('orders')
        .select('test_status')
        .is('deleted_at', null);

      const list = orders || [];
      const total = list.length;

      const counts: Record<string, number> = {
        PENDIENTE: 0,
        EN_PROCESO: 0,
        COMPLETADO: 0,
        VALIDADO: 0,
        ENTREGADO: 0
      };

      list.forEach((o: any) => {
        if (counts[o.test_status] !== undefined) {
          counts[o.test_status]++;
        }
      });

      const meta: Record<string, { label: string; color: string }> = {
        PENDIENTE: { label: 'Pendiente', color: '#f59e0b' },
        EN_PROCESO: { label: 'En Proceso', color: '#0284c7' },
        COMPLETADO: { label: 'Completado', color: '#3b82f6' },
        VALIDADO: { label: 'Validado', color: '#10b981' },
        ENTREGADO: { label: 'Entregado', color: '#8b5cf6' }
      };

      return Object.keys(counts).map(key => ({
        status: key,
        label: meta[key].label,
        count: counts[key],
        color: meta[key].color,
        percentage: total > 0 ? Math.round((counts[key] / total) * 100) : 0
      }));
    } catch (err) {
      console.error('Error obteniendo distribución de órdenes:', err);
      return [];
    }
  }

  /**
   * Obtener últimas órdenes creadas para vista rápida en Dashboard
   */
  async getRecentOrders(limit = 6): Promise<any[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('orders')
        .select(`
          id,
          order_number,
          test_status,
          created_at,
          patient:patients(id, code, first_names, last_names)
        `)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Error obteniendo órdenes recientes:', err);
      return [];
    }
  }

  /**
   * Generar reporte financiero y balance consolidado por rango de fechas
   */
  async getFinancialReportData(startDate: string, endDate: string): Promise<FinancialReportData> {
    try {
      // 1. Consultar todos los pagos en el rango
      const { data: payments } = await this.supabase.client
        .from('payments')
        .select('id, amount, payment_method, payment_date')
        .gte('payment_date', `${startDate}T00:00:00Z`)
        .lte('payment_date', `${endDate}T23:59:59Z`)
        .order('payment_date', { ascending: true });

      // 2. Consultar todos los gastos en el rango
      const { data: expenses } = await this.supabase.client
        .from('expenses')
        .select('id, amount, category, expense_date')
        .gte('expense_date', startDate)
        .lte('expense_date', endDate)
        .order('expense_date', { ascending: true });

      const payList = payments || [];
      const expList = expenses || [];

      const totalIncome = payList.reduce((acc, p) => acc + Number(p.amount || 0), 0);
      const totalExpenses = expList.reduce((acc, e) => acc + Number(e.amount || 0), 0);
      const netProfit = totalIncome - totalExpenses;
      const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;
      const totalTransactions = payList.length;
      const averageTicket = totalTransactions > 0 ? totalIncome / totalTransactions : 0;

      const incomeByMethod = {
        efectivo: payList.filter(p => p.payment_method === 'EFECTIVO').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        tarjeta: payList.filter(p => p.payment_method === 'TARJETA').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        transferencia: payList.filter(p => p.payment_method === 'TRANSFERENCIA').reduce((acc, p) => acc + Number(p.amount || 0), 0),
        otros: payList.filter(p => p.payment_method === 'OTROS').reduce((acc, p) => acc + Number(p.amount || 0), 0)
      };

      const expensesByCategory: Record<string, number> = {};
      expList.forEach(e => {
        const cat = e.category || 'OTROS';
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Number(e.amount || 0);
      });

      // Construir agrupación diaria
      const dayMap = new Map<string, { income: number; expenses: number; transactions: number }>();

      // Inicializar fechas en el rango
      const curr = new Date(startDate);
      const end = new Date(endDate);
      while (curr <= end) {
        const dStr = curr.toISOString().split('T')[0];
        dayMap.set(dStr, { income: 0, expenses: 0, transactions: 0 });
        curr.setDate(curr.getDate() + 1);
      }

      payList.forEach(p => {
        const dStr = (p.payment_date || '').split('T')[0];
        if (dayMap.has(dStr)) {
          const entry = dayMap.get(dStr)!;
          entry.income += Number(p.amount || 0);
          entry.transactions++;
        }
      });

      expList.forEach(e => {
        const dStr = e.expense_date;
        if (dayMap.has(dStr)) {
          const entry = dayMap.get(dStr)!;
          entry.expenses += Number(e.amount || 0);
        }
      });

      const dailyBreakdown = Array.from(dayMap.entries()).map(([date, val]) => ({
        date,
        income: val.income,
        expenses: val.expenses,
        netProfit: val.income - val.expenses,
        transactions: val.transactions
      }));

      return {
        startDate,
        endDate,
        totalIncome,
        totalExpenses,
        netProfit,
        profitMargin: Math.round(profitMargin * 100) / 100,
        totalTransactions,
        averageTicket: Math.round(averageTicket * 100) / 100,
        incomeByMethod,
        expensesByCategory,
        dailyBreakdown
      };
    } catch (err) {
      console.error('Error calculando reporte financiero:', err);
      throw err;
    }
  }

  /**
   * Generar reporte analítico y epidemiológico de laboratorio
   */
  async getAnalyticalReportData(startDate: string, endDate: string): Promise<AnalyticalReportData> {
    try {
      // 1. Consultar ordenes en rango
      const { data: orders } = await this.supabase.client
        .from('orders')
        .select('id, status, created_at')
        .is('deleted_at', null)
        .gte('created_at', `${startDate}T00:00:00Z`)
        .lte('created_at', `${endDate}T23:59:59Z`);

      const orderIds = (orders || []).map(o => o.id);

      // 2. Consultar pruebas asociadas
      let testsList: any[] = [];
      if (orderIds.length > 0) {
        const { data: tests } = await this.supabase.client
          .from('order_tests')
          .select(`
            id,
            status,
            study_id,
            study:studies(id, code, name, category:categories(id, name, color_code))
          `)
          .in('order_id', orderIds);

        testsList = tests || [];
      }

      // 3. Consultar resultados con alertas
      let abnormalCount = 0;
      let criticalCount = 0;
      if (testsList.length > 0) {
        const testIds = testsList.map(t => t.id);
        const { data: res } = await this.supabase.client
          .from('test_results')
          .select('indicator')
          .in('order_test_id', testIds)
          .eq('is_latest', true);

        (res || []).forEach(r => {
          if (r.indicator === 'CRITICO') criticalCount++;
          else if (r.indicator === 'BAJO' || r.indicator === 'ALTO') abnormalCount++;
        });
      }

      // Distribución por estado
      const statusCounts: Record<string, number> = {
        PENDIENTE: 0,
        EN_PROCESO: 0,
        COMPLETADO: 0,
        VALIDADO: 0,
        ENTREGADO: 0
      };

      const catMap = new Map<string, { id: string; name: string; color: string; count: number }>();
      const studyMap = new Map<string, { id: string; code: string; name: string; catName: string; color: string; count: number }>();

      testsList.forEach(t => {
        if (statusCounts[t.status] !== undefined) {
          statusCounts[t.status]++;
        }
        const st = t.study;
        if (st) {
          const cId = st.category?.id || 'sin_cat';
          const cName = st.category?.name || 'General';
          const cColor = st.category?.color_code || '#0284c7';

          if (!catMap.has(cId)) {
            catMap.set(cId, { id: cId, name: cName, color: cColor, count: 1 });
          } else {
            catMap.get(cId)!.count++;
          }

          if (!studyMap.has(st.id)) {
            studyMap.set(st.id, {
              id: st.id,
              code: st.code,
              name: st.name,
              catName: cName,
              color: cColor,
              count: 1
            });
          } else {
            studyMap.get(st.id)!.count++;
          }
        }
      });

      const totalTests = testsList.length;

      const categoryStats = Array.from(catMap.values()).map(c => ({
        categoryId: c.id,
        categoryName: c.name,
        color: c.color,
        count: c.count,
        percentage: totalTests > 0 ? Math.round((c.count / totalTests) * 100) : 0
      })).sort((a, b) => b.count - a.count);

      const topStudies = Array.from(studyMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
        .map(s => ({
          id: s.id,
          code: s.code,
          name: s.name,
          categoryName: s.catName,
          categoryColor: s.color,
          orderCount: s.count,
          totalRevenue: 0,
          percentage: totalTests > 0 ? Math.round((s.count / totalTests) * 100) : 0
        }));

      const statusMeta: Record<string, { label: string; color: string }> = {
        PENDIENTE: { label: 'Pendiente', color: '#f59e0b' },
        EN_PROCESO: { label: 'En Proceso', color: '#0284c7' },
        COMPLETADO: { label: 'Completado', color: '#10b981' },
        VALIDADO: { label: 'Validado', color: '#059669' },
        ENTREGADO: { label: 'Entregado', color: '#8b5cf6' }
      };

      const statusDistribution = Object.keys(statusCounts).map(k => ({
        status: k,
        label: statusMeta[k]?.label || k,
        count: statusCounts[k],
        color: statusMeta[k]?.color || '#64748b',
        percentage: totalTests > 0 ? Math.round((statusCounts[k] / totalTests) * 100) : 0
      }));

      return {
        startDate,
        endDate,
        totalTests,
        totalOrders: (orders || []).length,
        completedTests: (statusCounts['COMPLETADO'] || 0) + (statusCounts['VALIDADO'] || 0) + (statusCounts['ENTREGADO'] || 0),
        validatedTests: (statusCounts['VALIDADO'] || 0) + (statusCounts['ENTREGADO'] || 0),
        pendingTests: (statusCounts['PENDIENTE'] || 0) + (statusCounts['EN_PROCESO'] || 0),
        abnormalCount,
        criticalCount,
        categoryStats,
        topStudies,
        statusDistribution
      };
    } catch (err) {
      console.error('Error calculando reporte analítico:', err);
      throw err;
    }
  }

  /**
   * Consultar bitácora de auditoría del sistema (audit_logs)
   */
  async getAuditLogs(options?: {
    action?: AuditAction;
    tableName?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: AuditLog[]; count: number; error?: string }> {
    try {
      let query = this.supabase.client
        .from('audit_logs')
        .select(`
          *,
          user:user_profiles!performed_by(id, full_name, email, role)
        `, { count: 'exact' });

      if (options?.action) {
        query = query.eq('action', options.action);
      }

      if (options?.tableName) {
        query = query.eq('table_name', options.tableName);
      }

      if (options?.startDate) {
        query = query.gte('performed_at', `${options.startDate}T00:00:00Z`);
      }

      if (options?.endDate) {
        query = query.lte('performed_at', `${options.endDate}T23:59:59Z`);
      }

      query = query.order('performed_at', { ascending: false });

      if (options?.limit) {
        const from = options.offset || 0;
        const to = from + options.limit - 1;
        query = query.range(from, to);
      }

      const { data, count, error } = await query;
      if (error) throw error;

      return {
        data: (data || []) as AuditLog[],
        count: count || 0
      };
    } catch (err: any) {
      console.error('Error cargando bitácora de auditoría:', err);
      return { data: [], count: 0, error: err.message || 'Error en auditoría' };
    }
  }

  /**
   * Registrar acción manual en bitácora de auditoría
   */
  async recordAuditLog(payload: {
    tableName: string;
    recordId: string;
    action: AuditAction;
    newData?: Record<string, any>;
    oldData?: Record<string, any>;
  }): Promise<void> {
    try {
      const user = this.supabase.currentUser();
      await this.supabase.client.from('audit_logs').insert({
        table_name: payload.tableName,
        record_id: payload.recordId,
        action: payload.action,
        new_data: payload.newData || null,
        old_data: payload.oldData || null,
        performed_by: user?.id || null
      });
    } catch (err) {
      console.warn('No se pudo registrar log de auditoría:', err);
    }
  }

  /**
   * Utilidad de exportación nativa a Excel (formato CSV con BOM UTF-8)
   */
  exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
    const bom = '\uFEFF';
    const escapeCell = (val: string | number | undefined | null) => {
      if (val === undefined || val === null) return '""';
      const s = String(val).replace(/"/g, '""');
      return `"${s}"`;
    };

    const csvContent = bom + [
      headers.map(escapeCell).join(','),
      ...rows.map(row => row.map(escapeCell).join(','))
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
