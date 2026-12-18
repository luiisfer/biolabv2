import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SupabaseService } from '../../core/services/supabase.service';
import { ReportService, DashboardKpis, MonthlyFinancialPoint, TopStudyItem, OrderStatusStat } from '../../core/services/report.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressBarModule,
    MatTooltipModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  readonly supabase = inject(SupabaseService);
  private reportService = inject(ReportService);

  readonly isLoading = signal<boolean>(true);
  readonly kpis = signal<DashboardKpis>({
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
  });

  readonly monthlyTrend = signal<MonthlyFinancialPoint[]>([]);
  readonly topStudies = signal<TopStudyItem[]>([]);
  readonly statusDistribution = signal<OrderStatusStat[]>([]);
  readonly recentOrders = signal<any[]>([]);

  // Máximo para escalar las barras del gráfico mensual
  readonly maxMonthlyAmount = signal<number>(1000);

  ngOnInit(): void {
    this.loadDashboardData();
  }

  async loadDashboardData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [kpisData, trendData, topStudiesData, statusData, recentOrdersData] = await Promise.all([
        this.reportService.getDashboardKpis(),
        this.reportService.getMonthlyFinancialTrend(6),
        this.reportService.getTopStudies(5),
        this.reportService.getOrderStatusDistribution(),
        this.reportService.getRecentOrders(6)
      ]);

      this.kpis.set(kpisData);
      this.monthlyTrend.set(trendData);
      this.topStudies.set(topStudiesData);
      this.statusDistribution.set(statusData);
      this.recentOrders.set(recentOrdersData);

      // Calcular máximo para la escala del gráfico
      let max = 500;
      trendData.forEach(p => {
        if (p.income > max) max = p.income;
        if (p.expenses > max) max = p.expenses;
      });
      this.maxMonthlyAmount.set(max * 1.15); // Margen superior del 15%
    } catch (err) {
      console.error('Error cargando datos del dashboard:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Obtener porcentaje de altura para barra de gráfico mensual
   */
  getBarHeightPercent(amount: number): number {
    const max = this.maxMonthlyAmount();
    if (max <= 0) return 4;
    const pct = (amount / max) * 100;
    return Math.max(4, Math.min(100, pct));
  }

  /**
   * Formateo de fecha para órdenes recientes
   */
  formatDateTime(isoString: string): string {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return date.toLocaleDateString('es-GT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'PENDIENTE': return 'status-badge-amber';
      case 'EN_PROCESO': return 'status-badge-blue';
      case 'COMPLETADO':
      case 'COMPLETADA':
      case 'VALIDADO': return 'status-badge-emerald';
      case 'ENTREGADO':
      case 'ENTREGADA': return 'status-badge-purple';
      case 'CANCELADO':
      case 'CANCELADA': return 'status-badge-red';
      default: return 'status-badge-gray';
    }
  }

  getPaymentStatusClass(paymentStatus: string): string {
    switch (paymentStatus) {
      case 'PAGADO': return 'payment-badge-paid';
      case 'PARCIAL': return 'payment-badge-partial';
      case 'PENDIENTE': return 'payment-badge-pending';
      default: return 'payment-badge-pending';
    }
  }
}
