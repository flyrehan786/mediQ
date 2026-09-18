import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  loading = true;
  stats: any = {};
  recentOrders: any[] = [];
  ordersByStatus: any[] = [];
  topTests: any[] = [];

  // Filter properties
  searchText: string = '';
  selectedStatus: string = '';
  selectedDate: string = '';

  // Top Tests Date Range Filter
  testDateRange: string = '30';
  showCustomDateRange: boolean = false;
  testStartDate: string = '';
  testEndDate: string = '';

  // Bar Chart Configuration
  public barChartType: ChartType = 'bar';
  public barChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Number of Orders',
        backgroundColor: '#0d6efd',
        borderColor: '#0d6efd',
        borderWidth: 1
      }
    ]
  };
  public barChartOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    }
  };

  // Orders Bar Chart Configuration
  public ordersBarChartType: ChartType = 'bar';
  public ordersBarChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Orders',
        backgroundColor: ['#198754', '#ffc107'],
        borderColor: ['#198754', '#ffc107'],
        borderWidth: 1
      }
    ]
  };
  public ordersBarChartOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    }
  };

  // Payments Bar Chart Configuration
  public paymentsBarChartType: ChartType = 'bar';
  public paymentsBarChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Payments',
        backgroundColor: ['#198754', '#dc3545'],
        borderColor: ['#198754', '#dc3545'],
        borderWidth: 1
      }
    ]
  };
  public paymentsBarChartOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: {
          callback: function(value) {
            return value;
          }
        }
      }
    }
  };

  // Orders by Status Bar Chart Configuration
  public ordersByStatusChartType: ChartType = 'bar';
  public ordersByStatusChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Orders',
        backgroundColor: [],
        borderColor: [],
        borderWidth: 1
      }
    ]
  };
  public ordersByStatusChartOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    }
  };

  constructor(private apiService: ApiService, private authService: AuthService, private toast: ToastService) { }

  subscription: any = null;
  planChangeRequests: any[] = [];
  availablePlans = [
    { key: 'starter', label: 'Starter' },
    { key: 'professional', label: 'Professional' },
    { key: 'enterprise', label: 'Enterprise' }
  ];
  requestPlan = '';
  requestingPlanChange = false;

  // Mirrors the feature list shown on the public pricing section (website.component.html)
  planFeatures: { [key: string]: string[] } = {
    starter: ['Up to 100 orders / month', 'Patient & doctor records', 'Basic dashboard', '1 user account'],
    professional: ['Unlimited orders', 'Billing & payments', 'Advanced reports & export', 'Up to 15 user accounts', 'Priority support'],
    enterprise: ['Everything in Professional', 'Unlimited users', 'Dedicated account manager', 'Custom integrations']
  };

  get currentPlanFeatures(): string[] {
    return this.planFeatures[this.subscription?.plan] || [];
  }

  get nextPlan() {
    const order = ['starter', 'professional', 'enterprise'];
    const idx = order.indexOf(this.subscription?.plan);
    if (idx === -1 || idx === order.length - 1) return null;
    const nextKey = order[idx + 1];
    return this.availablePlans.find(p => p.key === nextKey) || null;
  }

  ngOnInit() {
    this.loadDashboardData();
    this.loadSubscriptionStatus();
    this.loadPlanChangeRequests();
  }

  get isAdmin(): boolean {
    return this.authService.getRole() === 'admin';
  }

  get pendingPlanChangeRequest() {
    return this.planChangeRequests.find(r => r.status === 'pending');
  }

  get cycleTotalDays(): number | null {
    if (!this.subscription?.subscriptionStart || !this.subscription?.subscriptionEnd) return null;
    const start = new Date(this.subscription.subscriptionStart).getTime();
    const end = new Date(this.subscription.subscriptionEnd).getTime();
    return Math.max(Math.round((end - start) / (1000 * 60 * 60 * 24)), 1);
  }

  get cycleDaysUsed(): number | null {
    const total = this.cycleTotalDays;
    if (total === null || this.subscription?.daysLeft === null || this.subscription?.daysLeft === undefined) return null;
    return Math.min(Math.max(total - this.subscription.daysLeft, 0), total);
  }

  get cyclePercent(): number {
    const total = this.cycleTotalDays;
    const used = this.cycleDaysUsed;
    if (!total || used === null) return 0;
    return Math.min(Math.round((used / total) * 100), 100);
  }

  loadSubscriptionStatus() {
    this.apiService.getSubscriptionStatus().subscribe({
      next: (res) => this.subscription = res,
      error: () => { /* non-critical widget, ignore errors */ }
    });
  }

  loadPlanChangeRequests() {
    this.apiService.getMyPlanChangeRequests().subscribe({
      next: (res) => this.planChangeRequests = res.data || [],
      error: () => { /* non-critical widget, ignore errors */ }
    });
  }

  quickRequestUpgrade(planKey: string) {
    this.requestPlan = planKey;
    this.submitPlanChangeRequest();
  }

  submitPlanChangeRequest() {
    if (!this.requestPlan || this.requestingPlanChange) return;
    this.requestingPlanChange = true;
    this.apiService.requestPlanChange(this.requestPlan).subscribe({
      next: () => {
        this.requestingPlanChange = false;
        this.requestPlan = '';
        this.toast.success('Plan change request submitted for review.');
        this.loadPlanChangeRequests();
      },
      error: (err) => {
        this.requestingPlanChange = false;
        this.toast.error(err.error?.error || 'Failed to submit plan change request');
      }
    });
  }

  revokingPlanChangeRequest = false;

  revokePlanChangeRequest() {
    const pending = this.pendingPlanChangeRequest;
    if (!pending || this.revokingPlanChangeRequest) return;
    this.revokingPlanChangeRequest = true;
    this.apiService.revokePlanChangeRequest(pending.id).subscribe({
      next: () => {
        this.revokingPlanChangeRequest = false;
        this.toast.success('Plan change request revoked.');
        this.loadPlanChangeRequests();
      },
      error: (err) => {
        this.revokingPlanChangeRequest = false;
        this.toast.error(err.error?.error || 'Failed to revoke plan change request');
      }
    });
  }

  loadDashboardData() {
    this.loading = true;
    const params: any = {
      dateRange: this.testDateRange,
      search: this.searchText,
      status: this.selectedStatus,
      date: this.selectedDate
    };


    if (this.testDateRange === 'custom' && this.testStartDate && this.testEndDate) {
      params.startDate = this.testStartDate;
      params.endDate = this.testEndDate;
    }

    this.apiService.getDashboardStats(params).subscribe({
      next: (data) => {
        this.stats = data.stats;
        this.recentOrders = data.recentOrders;
        this.ordersByStatus = data.ordersByStatus;
        this.topTests = data.topTests;
        this.updateChartData();
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading dashboard:', error);
        this.loading = false;
      }
    });
  }

  updateChartData() {
    // Update Top Tests Bar Chart
    if (this.topTests && this.topTests.length > 0) {
      this.barChartData = {
        labels: this.topTests.map(test => test.name),
        datasets: [
          {
            data: this.topTests.map(test => test.count),
            label: 'Number of Orders',
            backgroundColor: '#0d6efd',
            borderColor: '#0d6efd',
            borderWidth: 1
          }
        ]
      };
    } else {
      this.barChartData = {
        labels: [],
        datasets: [
          {
            data: [],
            label: 'Number of Orders',
            backgroundColor: '#0d6efd',
            borderColor: '#0d6efd',
            borderWidth: 1
          }
        ]
      };
    }

    // Update Orders Bar Chart
    if (this.stats) {
      this.ordersBarChartData = {
        labels: ['Today\'s Orders', 'Pending Orders'],
        datasets: [
          {
            data: [
              this.stats.todayOrders || 0,
              this.stats.pendingOrders || 0
            ],
            label: 'Orders',
            backgroundColor: ['#198754', '#ffc107'],
            borderColor: ['#198754', '#ffc107'],
            borderWidth: 1
          }
        ]
      };
    }

    // Update Payments Bar Chart
    if (this.stats) {
      this.paymentsBarChartData = {
        labels: ['Received Payments', 'Unpaid Payments'],
        datasets: [
          {
            data: [
              this.stats.totalReceivedPayments || 0,
              this.stats.totalUnpaidPayments || 0
            ],
            label: 'Payments',
            backgroundColor: ['#198754', '#dc3545'],
            borderColor: ['#198754', '#dc3545'],
            borderWidth: 1
          }
        ]
      };
    }

    // Update Orders by Status Bar Chart
    const statusColorMap: any = {
      pending: '#ffc107',
      sample_collected: '#0dcaf0',
      in_progress: '#0d6efd',
      completed: '#198754',
      cancelled: '#dc3545'
    };
    if (this.ordersByStatus && this.ordersByStatus.length > 0) {
      const colors = this.ordersByStatus.map((s: any) => statusColorMap[s.status] || '#6c757d');
      this.ordersByStatusChartData = {
        labels: this.ordersByStatus.map((s: any) => this.getStatusLabel(s.status)),
        datasets: [
          {
            data: this.ordersByStatus.map((s: any) => s.count),
            label: 'Orders',
            backgroundColor: colors,
            borderColor: colors,
            borderWidth: 1
          }
        ]
      };
    } else {
      this.ordersByStatusChartData = {
        labels: [],
        datasets: [
          {
            data: [],
            label: 'Orders',
            backgroundColor: [],
            borderColor: [],
            borderWidth: 1
          }
        ]
      };
    }
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = {
      'pending': 'bg-warning text-dark',
      'sample_collected': 'bg-info text-dark',
      'in_progress': 'bg-primary',
      'completed': 'bg-success',
      'cancelled': 'bg-danger'
    };
    return classes[status] || 'bg-secondary';
  }

  getPaymentBadgeClass(status: string): string {
    const classes: any = {
      'unpaid': 'bg-danger',
      'partial': 'bg-warning text-dark',
      'paid': 'bg-success'
    };
    return classes[status] || 'bg-secondary';
  }

  getStatusLabel(status: string): string {
    return status.replace('_', ' ').toUpperCase();
  }

  applyFilters() {
    this.loadDashboardData();
  }

  clearFilters() {
    this.searchText = '';
    this.selectedStatus = '';
    this.selectedDate = '';
    this.loadDashboardData();
  }

  setTestDateRange(range: string) {
    this.testDateRange = range;
    this.showCustomDateRange = false;
    this.loadDashboardData();
  }

  toggleCustomDateRange() {
    this.testDateRange = 'custom';
    this.showCustomDateRange = !this.showCustomDateRange;
    if (!this.showCustomDateRange) {
      this.testStartDate = '';
      this.testEndDate = '';
    }
  }

  applyCustomDateRange() {
    if (this.testStartDate && this.testEndDate) {
      this.loadDashboardData();
    }
  }
}
