import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ChartConfiguration, ChartData } from 'chart.js';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

declare var bootstrap: any;

@Component({
  selector: 'app-super-admin',
  templateUrl: './super-admin.component.html',
  styleUrls: ['./super-admin.component.css']
})
export class SuperAdminComponent implements OnInit {
  currentUser: any;
  activeView: 'dashboard' | 'labs' | 'subscriptions' | 'plan-requests' | 'users' | 'messages' | 'patients' | 'doctors' | 'tests' | 'orders' | 'payments' = 'dashboard';
  sidebarCollapsed = false;

  stats: any = { labs: {}, users: {}, totals: {}, topLabs: [] };
  statsLoading = false;

  // Labs
  labs: any[] = [];
  labsTotal = 0;
  labsPage = 1;
  labsLimit = 50;
  labSearch = '';
  labStatusFilter = '';
  labsLoading = false;

  // Users
  users: any[] = [];
  usersTotal = 0;
  usersPage = 1;
  usersLimit = 50;
  userSearch = '';
  userLabFilter = '';
  userRoleFilter = '';
  usersLoading = false;

  // Lab options for dropdowns (approved labs)
  labOptions: any[] = [];

  // Subscriptions (reactivate modal)
  availablePlans = [
    { key: 'starter', label: 'Starter' },
    { key: 'professional', label: 'Professional' },
    { key: 'enterprise', label: 'Enterprise' }
  ];
  reactivateLab_: any = null;
  reactivatePlan = 'starter';
  reactivateSaving = false;

  // Plan change requests
  planChangeRequests: any[] = [];
  planChangeRequestsLoading = false;
  planChangeStatusFilter = 'pending';
  pendingPlanChangeCount = 0;
  reviewingRequest: any = null;
  reviewNote = '';
  reviewSaving = false;

  // Contact messages
  messages: any[] = [];
  messagesTotal = 0;
  messagesUnread = 0;
  messagesLoading = false;

  // Patients (cross-lab)
  patients: any[] = [];
  patientsTotal = 0;
  patientsPage = 1;
  patientsLimit = 50;
  patientSearch = '';
  patientLabFilter = '';
  patientsLoading = false;
  showPatientModal = false;
  editingPatientId: number | null = null;
  patientForm: any = this.emptyPatientForm();
  patientModalError = '';
  savingPatient = false;

  // Doctors (cross-lab)
  doctors: any[] = [];
  doctorsTotal = 0;
  doctorsPage = 1;
  doctorsLimit = 50;
  doctorSearch = '';
  doctorLabFilter = '';
  doctorsLoading = false;
  showDoctorModal = false;
  editingDoctorId: number | null = null;
  doctorForm: any = this.emptyDoctorForm();
  doctorModalError = '';
  savingDoctor = false;

  // Tests (cross-lab)
  tests: any[] = [];
  testsTotal = 0;
  testsPage = 1;
  testsLimit = 50;
  testSearch = '';
  testLabFilter = '';
  testsLoading = false;
  showTestModal = false;
  editingTestId: number | null = null;
  testForm: any = this.emptyTestForm();
  testModalError = '';
  savingTest = false;

  // Orders (cross-lab)
  orders: any[] = [];
  ordersTotal = 0;
  ordersPage = 1;
  ordersLimit = 50;
  orderSearch = '';
  orderLabFilter = '';
  orderStatusFilter = '';
  orderPaymentFilter = '';
  ordersLoading = false;
  showOrderModal = false;
  orderDetail: any = null;
  orderModalError = '';
  savingOrder = false;
  orderStatusOptions = ['pending', 'sample_collected', 'in_progress', 'completed', 'cancelled'];

  // Payments (cross-lab)
  payments: any[] = [];
  paymentsTotal = 0;
  paymentsPage = 1;
  paymentsLimit = 50;
  paymentSearch = '';
  paymentLabFilter = '';
  paymentMethodFilter = '';
  paymentDateFrom = '';
  paymentDateTo = '';
  paymentsLoading = false;
  paymentsSummary: any = { totalAmount: 0, totalCount: 0, cash: 0, card: 0, upi: 0, bank_transfer: 0, insurance: 0 };

  roles = ['admin', 'lab_technician', 'receptionist', 'doctor'];

  // User modal
  showUserModal = false;
  editingUserId: number | null = null;
  userForm: any = this.emptyUserForm();
  modalError = '';
  saving = false;

  message = '';
  messageType: 'success' | 'danger' = 'success';

  // Change password
  passwordForm!: FormGroup;
  passwordModal: any;
  passwordLoading = false;
  passwordError = '';
  passwordSuccess = '';

  // ---------------- Charts (horizontal bars / pie, matching the user dashboard) ----------------
  // Labs by status - proportions fit a pie best
  public labStatusChartType: 'pie' = 'pie';
  public labStatusChartData: ChartData<'pie'> = {
    labels: ['Approved', 'Pending', 'Rejected'],
    datasets: [{
      data: [0, 0, 0],
      label: 'Laboratories',
      backgroundColor: ['#198754', '#ffc107', '#dc3545'],
      borderColor: ['#198754', '#ffc107', '#dc3545'],
      borderWidth: 1
    }]
  };

  // Users by role
  public roleChartType: 'bar' = 'bar';
  public roleChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [{
      data: [],
      label: 'Users',
      backgroundColor: '#0d6efd',
      borderColor: '#0d6efd',
      borderWidth: 1
    }]
  };

  // Top labs by users - one series per metric, each with its own color
  public topLabsChartType: 'bar' = 'bar';
  public topLabsChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      { data: [], label: 'Users', backgroundColor: '#0d6efd', borderColor: '#0d6efd', borderWidth: 1 },
      { data: [], label: 'Patients', backgroundColor: '#20c997', borderColor: '#20c997', borderWidth: 1 },
      { data: [], label: 'Doctors', backgroundColor: '#6f42c1', borderColor: '#6f42c1', borderWidth: 1 },
      { data: [], label: 'Orders', backgroundColor: '#fd7e14', borderColor: '#fd7e14', borderWidth: 1 }
    ]
  };

  // New lab registrations over the last 6 months
  public labGrowthChartType: 'line' = 'line';
  public labGrowthChartData: ChartData<'line'> = {
    labels: [],
    datasets: [{
      data: [],
      label: 'New Labs',
      fill: true,
      tension: 0.4,
      backgroundColor: 'rgba(13, 110, 253, 0.15)',
      borderColor: '#0d6efd',
      pointBackgroundColor: '#0d6efd',
      pointBorderColor: '#fff',
      pointRadius: 4,
      pointHoverRadius: 6
    }]
  };

  // Active vs inactive users - proportion fits a pie best
  public userActivityChartType: 'pie' = 'pie';
  public userActivityChartData: ChartData<'pie'> = {
    labels: ['Active', 'Inactive'],
    datasets: [{
      data: [0, 0],
      label: 'Users',
      backgroundColor: ['#198754', '#6c757d'],
      borderColor: ['#198754', '#6c757d'],
      borderWidth: 1
    }]
  };

  // Orders by status (platform-wide) - proportion fits a pie best
  public platformOrdersByStatusChartType: 'pie' = 'pie';
  public platformOrdersByStatusChartData: ChartData<'pie'> = {
    labels: [],
    datasets: [{
      data: [],
      label: 'Orders',
      backgroundColor: [],
      borderColor: [],
      borderWidth: 1
    }]
  };

  // Shared vertical-bar options
  public barChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    }
  };

  // Horizontal-bar options (Top Laboratories by Users)
  public horizontalBarChartOptions: ChartConfiguration['options'] = {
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

  // Horizontal grouped-bar options (multiple series per lab, each with a legend swatch)
  public multiSeriesBarChartOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, pointStyle: 'circle' }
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

  // Pie chart options (proportion charts)
  public pieChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, pointStyle: 'circle', padding: 14 }
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const data = ctx.dataset.data as number[];
            const total = data.reduce((a, b) => a + (Number(b) || 0), 0);
            const value = Number(ctx.parsed) || 0;
            const pct = total > 0 ? Math.round((value / total) * 100) : 0;
            return ` ${ctx.label}: ${value} (${pct}%)`;
          }
        }
      }
    }
  };

  // Line chart options (trend over time)
  public lineChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      }
    }
  };

  constructor(
    private api: ApiService,
    public authService: AuthService,
    public themeService: ThemeService,
    private fb: FormBuilder
  ) { }

  ngOnInit(): void {
    this.currentUser = this.authService.currentUserValue;
    this.loadStats();
    this.loadLabOptions();
    this.loadMessages();
    this.loadPlanChangeRequestsBadge();

    this.passwordForm = this.fb.group({
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required]
    });
  }

  getInitials(): string {
    const name = this.currentUser?.user?.full_name || this.currentUser?.user?.username || 'U';
    return name.trim().charAt(0).toUpperCase();
  }

  openChangePassword() {
    this.passwordError = '';
    this.passwordSuccess = '';
    this.passwordForm.reset();
    if (!this.passwordModal) {
      this.passwordModal = new bootstrap.Modal(document.getElementById('saChangePasswordModal'));
    }
    this.passwordModal.show();
  }

  changePassword() {
    this.passwordError = '';
    this.passwordSuccess = '';

    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.passwordForm.value;
    if (newPassword !== confirmPassword) {
      this.passwordError = 'New password and confirmation do not match';
      return;
    }

    const userId = this.currentUser?.user?.id;
    if (!userId) {
      this.passwordError = 'Unable to identify current user';
      return;
    }

    this.passwordLoading = true;
    this.api.changePassword(userId, { currentPassword, newPassword }).subscribe({
      next: () => {
        this.passwordLoading = false;
        this.passwordSuccess = 'Password changed successfully';
        this.passwordForm.reset();
      },
      error: (err) => {
        this.passwordLoading = false;
        this.passwordError = err?.error?.error || 'Failed to change password';
      }
    });
  }

  emptyUserForm() {
    return {
      username: '',
      email: '',
      password: '',
      role: 'receptionist',
      full_name: '',
      phone: '',
      lab_id: '',
      is_active: true
    };
  }

  emptyPatientForm() {
    return {
      name: '', date_of_birth: '', age: null, gender: 'Male', phone: '', email: '',
      address: '', blood_group: '', emergency_contact: '', medical_history: ''
    };
  }

  emptyDoctorForm() {
    return { name: '', specialization: '', phone: '', email: '', address: '', license_number: '' };
  }

  emptyTestForm() {
    return {
      test_code: '', name: '', category_id: null, category_name: '', description: '', price: 0,
      normal_range: '', unit: '', sample_type: '', preparation_instructions: '', turnaround_time: null
    };
  }

  setView(view: 'dashboard' | 'labs' | 'subscriptions' | 'plan-requests' | 'users' | 'messages' | 'patients' | 'doctors' | 'tests' | 'orders' | 'payments') {
    this.activeView = view;
    if (view === 'labs' && this.labs.length === 0) {
      this.loadLabs();
    }
    if (view === 'subscriptions' && this.labs.length === 0) {
      this.loadLabs();
    }
    if (view === 'plan-requests') {
      this.loadPlanChangeRequests();
    }
    if (view === 'users' && this.users.length === 0) {
      this.loadUsers();
    }
    if (view === 'messages') {
      this.loadMessages();
    }
    if (view === 'patients' && this.patients.length === 0) {
      this.loadPatients();
    }
    if (view === 'doctors' && this.doctors.length === 0) {
      this.loadDoctors();
    }
    if (view === 'tests' && this.tests.length === 0) {
      this.loadTests();
    }
    if (view === 'orders' && this.orders.length === 0) {
      this.loadOrders();
    }
    if (view === 'payments' && this.payments.length === 0) {
      this.loadPayments();
    }
  }

  // ----- Contact messages -----
  loadMessages() {
    this.messagesLoading = true;
    this.api.getAdminMessages().subscribe({
      next: (res) => {
        this.messages = res.data || [];
        this.messagesTotal = res.total || 0;
        this.messagesUnread = res.unread || 0;
        this.messagesLoading = false;
      },
      error: () => { this.messagesLoading = false; }
    });
  }

  toggleMessageRead(msg: any) {
    const newState = !msg.is_read;
    this.api.markMessageRead(msg.id, newState).subscribe({
      next: () => {
        msg.is_read = newState ? 1 : 0;
        this.messagesUnread = this.messages.filter(m => !m.is_read).length;
      }
    });
  }

  deleteMessage(msg: any) {
    if (!confirm('Delete this message? This cannot be undone.')) return;
    this.api.deleteMessage(msg.id).subscribe({
      next: () => {
        this.messages = this.messages.filter(m => m.id !== msg.id);
        this.messagesTotal = this.messages.length;
        this.messagesUnread = this.messages.filter(m => !m.is_read).length;
      }
    });
  }

  toggleSidebar() {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  // ----- Stats -----
  loadStats() {
    this.statsLoading = true;
    this.api.getAdminStats().subscribe({
      next: (res) => {
        this.stats = res;
        this.buildCharts(res);
        this.statsLoading = false;
      },
      error: () => { this.statsLoading = false; }
    });
  }

  buildCharts(res: any) {
    const labs = res.labs || {};
    this.labStatusChartData = {
      ...this.labStatusChartData,
      datasets: [{
        ...this.labStatusChartData.datasets[0],
        data: [labs.approved || 0, labs.pending || 0, labs.rejected || 0]
      }]
    };

    const byRole = res.users?.byRole || [];
    const roleLabelMap: any = {
      admin: 'Admin',
      lab_technician: 'Lab Tech',
      receptionist: 'Receptionist',
      doctor: 'Doctor'
    };
    this.roleChartData = {
      labels: byRole.map((r: any) => roleLabelMap[r.role] || r.role),
      datasets: [{ ...this.roleChartData.datasets[0], data: byRole.map((r: any) => r.count) }]
    };

    const topLabs = (res.topLabs || []).slice(0, 5);
    this.topLabsChartData = {
      labels: topLabs.map((l: any) => l.name),
      datasets: [
        { ...this.topLabsChartData.datasets[0], data: topLabs.map((l: any) => l.user_count || 0) },
        { ...this.topLabsChartData.datasets[1], data: topLabs.map((l: any) => l.patient_count || 0) },
        { ...this.topLabsChartData.datasets[2], data: topLabs.map((l: any) => l.doctor_count || 0) },
        { ...this.topLabsChartData.datasets[3], data: topLabs.map((l: any) => l.order_count || 0) }
      ]
    };

    const labGrowth = res.labGrowth || [];
    this.labGrowthChartData = {
      labels: labGrowth.map((g: any) => g.month),
      datasets: [{ ...this.labGrowthChartData.datasets[0], data: labGrowth.map((g: any) => g.count) }]
    };

    this.userActivityChartData = {
      ...this.userActivityChartData,
      datasets: [{
        ...this.userActivityChartData.datasets[0],
        data: [res.users?.active || 0, res.users?.inactive || 0]
      }]
    };

    const statusColorMap: any = {
      pending: '#ffc107',
      sample_collected: '#0dcaf0',
      in_progress: '#0d6efd',
      completed: '#198754',
      cancelled: '#dc3545'
    };
    const statusLabelMap: any = {
      pending: 'Pending',
      sample_collected: 'Sample Collected',
      in_progress: 'In Progress',
      completed: 'Completed',
      cancelled: 'Cancelled'
    };
    const ordersByStatus = res.ordersByStatus || [];
    const statusColors = ordersByStatus.map((s: any) => statusColorMap[s.status] || '#6c757d');
    this.platformOrdersByStatusChartData = {
      labels: ordersByStatus.map((s: any) => statusLabelMap[s.status] || s.status),
      datasets: [{
        ...this.platformOrdersByStatusChartData.datasets[0],
        data: ordersByStatus.map((s: any) => s.count),
        backgroundColor: statusColors,
        borderColor: statusColors
      }]
    };
  }

  // ----- Labs -----
  loadLabs() {
    this.labsLoading = true;
    this.api.getAdminLabs({
      search: this.labSearch,
      status: this.labStatusFilter,
      page: this.labsPage,
      limit: this.labsLimit
    }).subscribe({
      next: (res) => {
        this.labs = res.data || [];
        this.labsTotal = res.total || 0;
        this.labsLoading = false;
      },
      error: () => {
        this.labsLoading = false;
        this.notify('Failed to load labs', 'danger');
      }
    });
  }

  loadLabOptions() {
    this.api.getAdminLabs({ status: 'approved', limit: 1000 }).subscribe({
      next: (res) => this.labOptions = res.data || [],
      error: () => { }
    });
  }

  searchLabs() {
    this.labsPage = 1;
    this.loadLabs();
  }

  setLabStatus(lab: any, status: string) {
    this.api.updateLabStatus(lab.id, status).subscribe({
      next: () => {
        this.notify(`Lab "${lab.name}" ${status}.`, 'success');
        this.loadLabs();
        this.loadStats();
        this.loadLabOptions();
      },
      error: (err) => this.notify(err.error?.error || 'Failed to update lab', 'danger')
    });
  }

  deleteLab(lab: any) {
    if (!confirm(`Permanently delete "${lab.name}"? This cannot be undone.`)) {
      return;
    }
    this.api.deleteAdminLab(lab.id).subscribe({
      next: () => {
        this.notify(`Lab "${lab.name}" deleted.`, 'success');
        this.loadLabs();
        this.loadStats();
        this.loadLabOptions();
      },
      error: (err) => this.notify(err.error?.error || 'Failed to delete lab', 'danger')
    });
  }

  get labsTotalPages() {
    return Math.max(1, Math.ceil(this.labsTotal / this.labsLimit));
  }

  changeLabsPage(page: number) {
    if (page < 1 || page > this.labsTotalPages) return;
    this.labsPage = page;
    this.loadLabs();
  }

  // ----- Subscriptions -----
  openReactivateModal(lab: any) {
    this.reactivateLab_ = lab;
    this.reactivatePlan = lab.plan || 'starter';
    const modalEl = document.getElementById('reactivateModal');
    if (modalEl) new bootstrap.Modal(modalEl).show();
  }

  confirmReactivate() {
    if (!this.reactivateLab_ || this.reactivateSaving) return;
    this.reactivateSaving = true;
    this.api.reactivateLab(this.reactivateLab_.id, { plan: this.reactivatePlan }).subscribe({
      next: () => {
        this.reactivateSaving = false;
        this.notify(`Subscription reactivated for "${this.reactivateLab_.name}".`, 'success');
        const modalEl = document.getElementById('reactivateModal');
        if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();
        this.loadLabs();
      },
      error: (err) => {
        this.reactivateSaving = false;
        this.notify(err.error?.error || 'Failed to reactivate subscription', 'danger');
      }
    });
  }

  suspendLab(lab: any) {
    if (!confirm(`Suspend "${lab.name}"? The tenant will be locked out until reactivated.`)) return;
    this.api.suspendLab(lab.id).subscribe({
      next: () => {
        this.notify(`Lab "${lab.name}" suspended.`, 'success');
        this.loadLabs();
      },
      error: (err) => this.notify(err.error?.error || 'Failed to suspend lab', 'danger')
    });
  }

  // ----- Plan change requests -----
  loadPlanChangeRequestsBadge() {
    this.api.getAdminPlanChangeRequests('pending').subscribe({
      next: (res) => this.pendingPlanChangeCount = (res.data || []).length,
      error: () => { }
    });
  }

  loadPlanChangeRequests() {
    this.planChangeRequestsLoading = true;
    this.api.getAdminPlanChangeRequests(this.planChangeStatusFilter).subscribe({
      next: (res) => {
        this.planChangeRequests = res.data || [];
        this.planChangeRequestsLoading = false;
      },
      error: () => {
        this.planChangeRequestsLoading = false;
        this.notify('Failed to load plan change requests', 'danger');
      }
    });
  }

  filterPlanChangeRequests() {
    this.loadPlanChangeRequests();
  }

  openReviewModal(request: any) {
    this.reviewingRequest = request;
    this.reviewNote = '';
    const modalEl = document.getElementById('reviewPlanRequestModal');
    if (modalEl) new bootstrap.Modal(modalEl).show();
  }

  confirmReview(action: 'approve' | 'reject') {
    if (!this.reviewingRequest || this.reviewSaving) return;
    this.reviewSaving = true;
    this.api.reviewPlanChangeRequest(this.reviewingRequest.id, action, this.reviewNote).subscribe({
      next: () => {
        this.reviewSaving = false;
        this.notify(`Request ${action === 'approve' ? 'approved' : 'rejected'}.`, 'success');
        const modalEl = document.getElementById('reviewPlanRequestModal');
        if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();
        this.loadPlanChangeRequests();
        this.loadPlanChangeRequestsBadge();
        this.loadLabs();
      },
      error: (err) => {
        this.reviewSaving = false;
        this.notify(err.error?.error || 'Failed to review request', 'danger');
      }
    });
  }

  // ----- Users -----
  loadUsers() {
    this.usersLoading = true;
    this.api.getAdminUsers({
      search: this.userSearch,
      lab_id: this.userLabFilter,
      role: this.userRoleFilter,
      page: this.usersPage,
      limit: this.usersLimit
    }).subscribe({
      next: (res) => {
        this.users = res.data || [];
        this.usersTotal = res.total || 0;
        this.usersLoading = false;
      },
      error: () => {
        this.usersLoading = false;
        this.notify('Failed to load users', 'danger');
      }
    });
  }

  searchUsers() {
    this.usersPage = 1;
    this.loadUsers();
  }

  get usersTotalPages() {
    return Math.max(1, Math.ceil(this.usersTotal / this.usersLimit));
  }

  changeUsersPage(page: number) {
    if (page < 1 || page > this.usersTotalPages) return;
    this.usersPage = page;
    this.loadUsers();
  }

  openCreateUser() {
    this.editingUserId = null;
    this.userForm = this.emptyUserForm();
    this.modalError = '';
    this.showUserModal = true;
  }

  openEditUser(user: any) {
    this.editingUserId = user.id;
    this.userForm = {
      username: user.username,
      email: user.email,
      password: '',
      role: user.role,
      full_name: user.full_name,
      phone: user.phone || '',
      lab_id: user.lab_id || '',
      is_active: !!user.is_active
    };
    this.modalError = '';
    this.showUserModal = true;
  }

  closeUserModal() {
    this.showUserModal = false;
  }

  saveUser() {
    this.modalError = '';
    const f = this.userForm;
    if (!f.username || !f.email || !f.full_name || !f.role || !f.lab_id) {
      this.modalError = 'Username, email, full name, role and lab are required.';
      return;
    }
    if (!this.editingUserId && !f.password) {
      this.modalError = 'Password is required for new users.';
      return;
    }

    this.saving = true;
    const request = this.editingUserId
      ? this.api.updateAdminUser(this.editingUserId, f)
      : this.api.createAdminUser(f);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.showUserModal = false;
        this.notify(this.editingUserId ? 'User updated.' : 'User created.', 'success');
        this.loadUsers();
        this.loadStats();
      },
      error: (err) => {
        this.saving = false;
        this.modalError = err.error?.error || 'Failed to save user.';
      }
    });
  }

  toggleUser(user: any) {
    this.api.toggleAdminUserStatus(user.id).subscribe({
      next: () => {
        this.notify('User status updated.', 'success');
        this.loadUsers();
        this.loadStats();
      },
      error: (err) => this.notify(err.error?.error || 'Failed to update user', 'danger')
    });
  }

  deleteUser(user: any) {
    if (!confirm(`Deactivate user "${user.username}"?`)) return;
    this.api.deleteAdminUser(user.id).subscribe({
      next: () => {
        this.notify('User deactivated.', 'success');
        this.loadUsers();
        this.loadStats();
      },
      error: (err) => this.notify(err.error?.error || 'Failed to deactivate user', 'danger')
    });
  }

  notify(message: string, type: 'success' | 'danger') {
    this.message = message;
    this.messageType = type;
    setTimeout(() => this.message = '', 4000);
  }

  // =====================================================================
  // Cross-lab Patients
  // =====================================================================
  loadPatients() {
    this.patientsLoading = true;
    this.api.getAdminPatients({
      search: this.patientSearch,
      lab_id: this.patientLabFilter,
      page: this.patientsPage,
      limit: this.patientsLimit
    }).subscribe({
      next: (res) => {
        this.patients = res.data || [];
        this.patientsTotal = res.total || 0;
        this.patientsLoading = false;
      },
      error: () => { this.patientsLoading = false; this.notify('Failed to load patients', 'danger'); }
    });
  }

  searchPatients() { this.patientsPage = 1; this.loadPatients(); }
  get patientsTotalPages() { return Math.max(1, Math.ceil(this.patientsTotal / this.patientsLimit)); }
  changePatientsPage(page: number) {
    if (page < 1 || page > this.patientsTotalPages) return;
    this.patientsPage = page; this.loadPatients();
  }

  openEditPatient(p: any) {
    this.editingPatientId = p.id;
    this.patientModalError = '';
    this.patientForm = {
      name: p.name || '',
      date_of_birth: p.date_of_birth ? p.date_of_birth.substring(0, 10) : '',
      age: p.age ?? null,
      gender: p.gender || 'Male',
      phone: p.phone || '',
      email: p.email || '',
      address: p.address || '',
      blood_group: p.blood_group || '',
      emergency_contact: p.emergency_contact || '',
      medical_history: p.medical_history || ''
    };
    this.showPatientModal = true;
  }

  closePatientModal() { this.showPatientModal = false; }

  savePatient() {
    this.patientModalError = '';
    const f = this.patientForm;
    if (!f.name || !f.gender || !f.phone) {
      this.patientModalError = 'Name, gender and phone are required.';
      return;
    }
    if (this.editingPatientId == null) return;
    this.savingPatient = true;
    this.api.updateAdminPatient(this.editingPatientId, f).subscribe({
      next: () => {
        this.savingPatient = false;
        this.showPatientModal = false;
        this.notify('Patient updated.', 'success');
        this.loadPatients();
      },
      error: (err) => { this.savingPatient = false; this.patientModalError = err.error?.error || 'Failed to update patient.'; }
    });
  }

  deletePatient(p: any) {
    if (!confirm(`Delete patient "${p.name}"?`)) return;
    this.api.deleteAdminPatient(p.id).subscribe({
      next: () => { this.notify('Patient deleted.', 'success'); this.loadPatients(); },
      error: (err) => this.notify(err.error?.error || 'Failed to delete patient', 'danger')
    });
  }

  // =====================================================================
  // Cross-lab Doctors
  // =====================================================================
  loadDoctors() {
    this.doctorsLoading = true;
    this.api.getAdminDoctors({
      search: this.doctorSearch,
      lab_id: this.doctorLabFilter,
      page: this.doctorsPage,
      limit: this.doctorsLimit
    }).subscribe({
      next: (res) => {
        this.doctors = res.data || [];
        this.doctorsTotal = res.total || 0;
        this.doctorsLoading = false;
      },
      error: () => { this.doctorsLoading = false; this.notify('Failed to load doctors', 'danger'); }
    });
  }

  searchDoctors() { this.doctorsPage = 1; this.loadDoctors(); }
  get doctorsTotalPages() { return Math.max(1, Math.ceil(this.doctorsTotal / this.doctorsLimit)); }
  changeDoctorsPage(page: number) {
    if (page < 1 || page > this.doctorsTotalPages) return;
    this.doctorsPage = page; this.loadDoctors();
  }

  openEditDoctor(d: any) {
    this.editingDoctorId = d.id;
    this.doctorModalError = '';
    this.doctorForm = {
      name: d.name || '',
      specialization: d.specialization || '',
      phone: d.phone || '',
      email: d.email || '',
      address: d.address || '',
      license_number: d.license_number || ''
    };
    this.showDoctorModal = true;
  }

  closeDoctorModal() { this.showDoctorModal = false; }

  saveDoctor() {
    this.doctorModalError = '';
    const f = this.doctorForm;
    if (!f.name) { this.doctorModalError = 'Doctor name is required.'; return; }
    if (this.editingDoctorId == null) return;
    this.savingDoctor = true;
    this.api.updateAdminDoctor(this.editingDoctorId, f).subscribe({
      next: () => {
        this.savingDoctor = false;
        this.showDoctorModal = false;
        this.notify('Doctor updated.', 'success');
        this.loadDoctors();
      },
      error: (err) => { this.savingDoctor = false; this.doctorModalError = err.error?.error || 'Failed to update doctor.'; }
    });
  }

  deleteDoctor(d: any) {
    if (!confirm(`Delete doctor "${d.name}"?`)) return;
    this.api.deleteAdminDoctor(d.id).subscribe({
      next: () => { this.notify('Doctor deleted.', 'success'); this.loadDoctors(); },
      error: (err) => this.notify(err.error?.error || 'Failed to delete doctor', 'danger')
    });
  }

  // =====================================================================
  // Cross-lab Tests
  // =====================================================================
  loadTests() {
    this.testsLoading = true;
    this.api.getAdminTests({
      search: this.testSearch,
      lab_id: this.testLabFilter,
      page: this.testsPage,
      limit: this.testsLimit
    }).subscribe({
      next: (res) => {
        this.tests = res.data || [];
        this.testsTotal = res.total || 0;
        this.testsLoading = false;
      },
      error: () => { this.testsLoading = false; this.notify('Failed to load tests', 'danger'); }
    });
  }

  searchTests() { this.testsPage = 1; this.loadTests(); }
  get testsTotalPages() { return Math.max(1, Math.ceil(this.testsTotal / this.testsLimit)); }
  changeTestsPage(page: number) {
    if (page < 1 || page > this.testsTotalPages) return;
    this.testsPage = page; this.loadTests();
  }

  openEditTest(t: any) {
    this.editingTestId = t.id;
    this.testModalError = '';
    this.testForm = {
      test_code: t.test_code || '',
      name: t.name || '',
      category_id: t.category_id ?? null,
      category_name: t.category_name || '',
      description: t.description || '',
      price: t.price ?? 0,
      normal_range: t.normal_range || '',
      unit: t.unit || '',
      sample_type: t.sample_type || '',
      preparation_instructions: t.preparation_instructions || '',
      turnaround_time: t.turnaround_time ?? null
    };
    this.showTestModal = true;
  }

  closeTestModal() { this.showTestModal = false; }

  saveTest() {
    this.testModalError = '';
    const f = this.testForm;
    if (!f.name || f.price === null || f.price === '') {
      this.testModalError = 'Name and price are required.';
      return;
    }
    if (this.editingTestId == null) return;
    this.savingTest = true;
    this.api.updateAdminTest(this.editingTestId, f).subscribe({
      next: () => {
        this.savingTest = false;
        this.showTestModal = false;
        this.notify('Test updated.', 'success');
        this.loadTests();
      },
      error: (err) => { this.savingTest = false; this.testModalError = err.error?.error || 'Failed to update test.'; }
    });
  }

  deleteTest(t: any) {
    if (!confirm(`Delete test "${t.name}"?`)) return;
    this.api.deleteAdminTest(t.id).subscribe({
      next: () => { this.notify('Test deleted.', 'success'); this.loadTests(); },
      error: (err) => this.notify(err.error?.error || 'Failed to delete test', 'danger')
    });
  }

  // =====================================================================
  // Cross-lab Orders
  // =====================================================================
  loadOrders() {
    this.ordersLoading = true;
    this.api.getAdminOrders({
      search: this.orderSearch,
      lab_id: this.orderLabFilter,
      status: this.orderStatusFilter,
      payment_status: this.orderPaymentFilter,
      page: this.ordersPage,
      limit: this.ordersLimit
    }).subscribe({
      next: (res) => {
        this.orders = res.data || [];
        this.ordersTotal = res.total || 0;
        this.ordersLoading = false;
      },
      error: () => { this.ordersLoading = false; this.notify('Failed to load orders', 'danger'); }
    });
  }

  searchOrders() { this.ordersPage = 1; this.loadOrders(); }
  get ordersTotalPages() { return Math.max(1, Math.ceil(this.ordersTotal / this.ordersLimit)); }
  changeOrdersPage(page: number) {
    if (page < 1 || page > this.ordersTotalPages) return;
    this.ordersPage = page; this.loadOrders();
  }

  openOrder(o: any) {
    this.orderModalError = '';
    this.orderDetail = null;
    this.showOrderModal = true;
    this.api.getAdminOrder(o.id).subscribe({
      next: (res) => { this.orderDetail = res; },
      error: (err) => { this.orderModalError = err.error?.error || 'Failed to load order'; }
    });
  }

  closeOrderModal() { this.showOrderModal = false; this.orderDetail = null; }

  saveOrderStatus() {
    if (!this.orderDetail) return;
    this.savingOrder = true;
    this.api.updateAdminOrderStatus(this.orderDetail.id, { status: this.orderDetail.status }).subscribe({
      next: () => {
        this.savingOrder = false;
        this.notify('Order status updated.', 'success');
        this.loadOrders();
      },
      error: (err) => { this.savingOrder = false; this.orderModalError = err.error?.error || 'Failed to update order'; }
    });
  }

  // =====================================================================
  // Cross-lab Payments
  // =====================================================================
  loadPayments() {
    this.paymentsLoading = true;
    this.api.getAdminPayments({
      search: this.paymentSearch,
      lab_id: this.paymentLabFilter,
      payment_method: this.paymentMethodFilter,
      dateFrom: this.paymentDateFrom,
      dateTo: this.paymentDateTo,
      page: this.paymentsPage,
      limit: this.paymentsLimit
    }).subscribe({
      next: (res) => {
        this.payments = res.data || [];
        this.paymentsTotal = res.total || 0;
        if (res.summary) { this.paymentsSummary = res.summary; }
        this.paymentsLoading = false;
      },
      error: () => { this.paymentsLoading = false; this.notify('Failed to load payments', 'danger'); }
    });
  }

  searchPayments() { this.paymentsPage = 1; this.loadPayments(); }
  get paymentsTotalPages() { return Math.max(1, Math.ceil(this.paymentsTotal / this.paymentsLimit)); }
  changePaymentsPage(page: number) {
    if (page < 1 || page > this.paymentsTotalPages) return;
    this.paymentsPage = page; this.loadPayments();
  }

  paymentMethodLabel(method: string): string {
    return method ? method.replace('_', ' ').toUpperCase() : '—';
  }

  logout() {
    this.authService.logout();
  }
}
