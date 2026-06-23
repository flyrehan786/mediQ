import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-super-admin',
  templateUrl: './super-admin.component.html',
  styleUrls: ['./super-admin.component.css']
})
export class SuperAdminComponent implements OnInit {
  currentUser: any;
  activeTab: 'labs' | 'users' = 'labs';

  stats: any = { labs: {}, users: {} };

  // Labs
  labs: any[] = [];
  labsTotal = 0;
  labsPage = 1;
  labsLimit = 10;
  labSearch = '';
  labStatusFilter = '';
  labsLoading = false;

  // Users
  users: any[] = [];
  usersTotal = 0;
  usersPage = 1;
  usersLimit = 10;
  userSearch = '';
  userLabFilter = '';
  userRoleFilter = '';
  usersLoading = false;

  // Lab options for dropdowns (approved labs)
  labOptions: any[] = [];

  roles = ['admin', 'lab_technician', 'receptionist', 'doctor'];

  // User modal
  showUserModal = false;
  editingUserId: number | null = null;
  userForm: any = this.emptyUserForm();
  modalError = '';
  saving = false;

  message = '';
  messageType: 'success' | 'danger' = 'success';

  constructor(
    private api: ApiService,
    public authService: AuthService
  ) { }

  ngOnInit(): void {
    this.currentUser = this.authService.currentUserValue;
    this.loadStats();
    this.loadLabs();
    this.loadLabOptions();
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

  setTab(tab: 'labs' | 'users') {
    this.activeTab = tab;
    if (tab === 'users' && this.users.length === 0) {
      this.loadUsers();
    }
  }

  // ----- Stats -----
  loadStats() {
    this.api.getAdminStats().subscribe({
      next: (res) => this.stats = res,
      error: () => { }
    });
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

  get labsTotalPages() {
    return Math.max(1, Math.ceil(this.labsTotal / this.labsLimit));
  }

  changeLabsPage(page: number) {
    if (page < 1 || page > this.labsTotalPages) return;
    this.labsPage = page;
    this.loadLabs();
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

  logout() {
    this.authService.logout();
  }
}
