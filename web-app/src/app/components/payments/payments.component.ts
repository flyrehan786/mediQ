import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-payments',
  templateUrl: './payments.component.html',
  styleUrls: ['./payments.component.css']
})
export class PaymentsComponent implements OnInit {
  payments: any[] = [];
  loading = false;

  searchTerm = '';
  methodFilter = '';
  dateFrom = '';
  dateTo = '';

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

  constructor(private apiService: ApiService) { }

  ngOnInit() {
    this.loadPayments();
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
}
