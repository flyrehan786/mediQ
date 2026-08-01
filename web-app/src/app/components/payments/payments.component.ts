import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';

declare var bootstrap: any;

@Component({
  selector: 'app-payments',
  templateUrl: './payments.component.html',
  styleUrls: ['./payments.component.css']
})
export class PaymentsComponent implements OnInit {
  payments: any[] = [];
  loading = false;
  saving = false;

  searchTerm = '';
  methodFilter = '';
  dateFrom = '';
  dateTo = '';

  editForm!: FormGroup;
  selectedPayment: any = null;
  modal: any;

  summary: any = {
    totalAmount: 0,
    totalCount: 0,
    cash: 0,
    card: 0,
    upi: 0,
    bank_transfer: 0,
    insurance: 0
  };

  // Pagination
  currentPage = 1;
  itemsPerPage = 15;
  totalItems = 0;
  totalPages = 0;

  constructor(
    private apiService: ApiService,
    private formBuilder: FormBuilder,
    private toastService: ToastService
  ) { }

  ngOnInit() {
    this.initForm();
    this.loadPayments();
  }

  initForm() {
    this.editForm = this.formBuilder.group({
      amount: ['', [Validators.required, Validators.min(0.01)]],
      payment_method: ['cash', Validators.required],
      transaction_id: [''],
      notes: ['']
    });
  }

  loadPayments() {
    this.loading = true;
    const params: any = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      search: this.searchTerm,
      payment_method: this.methodFilter,
      dateFrom: this.dateFrom,
      dateTo: this.dateTo
    };

    this.apiService.getPayments(params).subscribe({
      next: (response) => {
        this.payments = response.data || [];
        this.totalItems = response.total || 0;
        this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
        if (response.summary) {
          this.summary = response.summary;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading payments:', error);
        this.loading = false;
      }
    });
  }

  onFilterChange() {
    this.currentPage = 1;
    this.loadPayments();
  }

  resetFilters() {
    this.searchTerm = '';
    this.methodFilter = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.onFilterChange();
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadPayments();
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadPayments();
    }
  }

  getMethodBadgeClass(method: string): string {
    const classes: any = {
      'cash': 'bg-success',
      'card': 'bg-primary',
      'upi': 'bg-info text-dark',
      'bank_transfer': 'bg-secondary',
      'insurance': 'bg-warning text-dark'
    };
    return classes[method] || 'bg-secondary';
  }

  getMethodLabel(method: string): string {
    if (!method) { return '—'; }
    return method.replace('_', ' ').toUpperCase();
  }

  getPaymentBadgeClass(status: string): string {
    const classes: any = {
      'unpaid': 'bg-danger',
      'partial': 'bg-warning text-dark',
      'paid': 'bg-success'
    };
    return classes[status] || 'bg-secondary';
  }

  openEditModal(payment: any) {
    this.selectedPayment = payment;
    this.editForm.patchValue({
      amount: payment.amount,
      payment_method: payment.payment_method,
      transaction_id: payment.transaction_id || '',
      notes: payment.notes || ''
    });
    this.modal = new bootstrap.Modal(document.getElementById('paymentEditModal'));
    this.modal.show();
  }

  onSubmitEdit() {
    if (this.editForm.invalid || this.saving || !this.selectedPayment) {
      return;
    }

    this.saving = true;
    this.apiService.updatePayment(this.selectedPayment.id, this.editForm.value).subscribe({
      next: () => {
        this.saving = false;
        this.modal.hide();
        this.toastService.success('Payment updated successfully');
        this.loadPayments();
      },
      error: (error) => {
        this.saving = false;
        console.error('Error updating payment:', error);
      }
    });
  }

  deletePayment(payment: any) {
    const confirmed = confirm(
      `Permanently delete this payment of Rs.${payment.amount} for order ${payment.order_number}?\n\nThis cannot be undone and will recalculate the order's paid amount.`
    );
    if (!confirmed) {
      return;
    }

    this.apiService.deletePayment(payment.id).subscribe({
      next: () => {
        this.toastService.success('Payment permanently deleted');
        this.loadPayments();
      },
      error: (error) => console.error('Error deleting payment:', error)
    });
  }
}
