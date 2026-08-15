import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

declare var bootstrap: any;

@Component({
  selector: 'app-orders',
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.css']
})
export class OrdersComponent implements OnInit {
  orders: any[] = [];
  doctors: any[] = [];
  loading = false;
  saving = false;
  statusFilter = '';
  paymentFilter = '';
  searchTerm = '';
  dateFrom = '';
  dateTo = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;
  totalItems = 0;
  totalPages = 0;

  editForm!: FormGroup;
  selectedOrder: any = null;
  modal: any;

  constructor(
    private apiService: ApiService,
    private authService: AuthService,
    private formBuilder: FormBuilder,
    private toastService: ToastService
  ) { }

  ngOnInit() {
    this.initForm();
    this.loadOrders();
    this.loadDoctors();
  }

  initForm() {
    this.editForm = this.formBuilder.group({
      doctor_id: [''],
      priority: ['normal'],
      discount: [0, [Validators.min(0)]],
      notes: ['']
    });
  }

  loadDoctors() {
    this.apiService.getDoctorsForDropdown().subscribe({
      next: (doctors) => this.doctors = doctors,
      error: (error) => console.error('Error loading doctors:', error)
    });
  }

  loadOrders() {
    this.loading = true;
    const params: any = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      search: this.searchTerm,
      status: this.statusFilter,
      payment_status: this.paymentFilter,
      dateFrom: this.dateFrom,
      dateTo: this.dateTo
    };


    this.apiService.getOrders(params).subscribe({
      next: (response) => {
        this.orders = response.data;
        this.totalItems = response.total;
        this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading orders:', error);
        this.loading = false;
      }
    });
  }

  onFilterChange() {
    this.currentPage = 1;
    this.loadOrders();
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadOrders();
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadOrders();
    }
  }

  openEditModal(order: any) {
    this.selectedOrder = order;
    this.editForm.patchValue({
      doctor_id: order.doctor_id || '',
      priority: order.priority || 'normal',
      discount: order.discount || 0,
      notes: order.notes || ''
    });
    this.modal = new bootstrap.Modal(document.getElementById('orderEditModal'));
    this.modal.show();
  }

  onSubmitEdit() {
    if (this.editForm.invalid || this.saving || !this.selectedOrder) {
      return;
    }

    this.saving = true;
    this.apiService.updateOrder(this.selectedOrder.id, this.editForm.value).subscribe({
      next: () => {
        this.saving = false;
        this.modal.hide();
        this.toastService.success('Order updated successfully');
        this.loadOrders();
      },
      error: (error) => {
        this.saving = false;
        console.error('Error updating order:', error);
      }
    });
  }

  deleteOrder(order: any) {
    const confirmed = confirm(
      `Permanently delete order ${order.order_number}?\n\nThis cannot be undone and will also permanently remove its test items, results and payment records.`
    );
    if (!confirmed) {
      return;
    }

    this.apiService.deleteOrder(order.id).subscribe({
      next: () => {
        this.toastService.success('Order permanently deleted');
        this.loadOrders();
      },
      error: (error) => console.error('Error deleting order:', error)
    });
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
}
