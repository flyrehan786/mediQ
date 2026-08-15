import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

declare var bootstrap: any;

@Component({
  selector: 'app-appointments',
  templateUrl: './appointments.component.html',
  styleUrls: ['./appointments.component.css']
})
export class AppointmentsComponent implements OnInit {
  appointments: any[] = [];
  patients: any[] = [];
  doctors: any[] = [];
  loading = false;
  searchTerm = '';
  statusFilter = '';
  dateFrom = '';
  dateTo = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;
  totalItems = 0;
  totalPages = 0;

  appointmentForm!: FormGroup;
  editMode = false;
  selectedAppointmentId: number | null = null;
  modal: any;

  statusOptions = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'];

  constructor(
    private apiService: ApiService,
    private formBuilder: FormBuilder,
    private authService: AuthService,
    private toastService: ToastService
  ) { }

  ngOnInit() {
    this.initForm();
    this.loadAppointments();
    this.loadDropdowns();
  }

  initForm() {
    this.appointmentForm = this.formBuilder.group({
      patient_id: ['', Validators.required],
      doctor_id: ['', Validators.required],
      appointment_date: ['', Validators.required],
      appointment_time: ['', Validators.required],
      reason: [''],
      notes: ['']
    });
  }

  loadDropdowns() {
    this.apiService.getPatientsForDropdown().subscribe({
      next: (patients) => this.patients = patients,
      error: (error) => console.error('Error loading patients:', error)
    });

    this.apiService.getDoctorsForDropdown().subscribe({
      next: (doctors) => this.doctors = doctors,
      error: (error) => console.error('Error loading doctors:', error)
    });
  }

  loadAppointments() {
    this.loading = true;
    const params: any = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      search: this.searchTerm,
      status: this.statusFilter,
      dateFrom: this.dateFrom,
      dateTo: this.dateTo
    };

    this.apiService.getAppointments(params).subscribe({
      next: (response) => {
        this.appointments = response.data;
        this.totalItems = response.total;
        this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading appointments:', error);
        this.loading = false;
      }
    });
  }

  onSearch() {
    this.currentPage = 1;
    this.loadAppointments();
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadAppointments();
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadAppointments();
    }
  }

  openModal(appointment?: any) {
    this.editMode = !!appointment;
    this.selectedAppointmentId = appointment?.id || null;

    if (appointment) {
      const appointmentData = { ...appointment };
      if (appointmentData.appointment_date) {
        appointmentData.appointment_date = new Date(appointmentData.appointment_date).toISOString().split('T')[0];
      }
      if (appointmentData.appointment_time) {
        appointmentData.appointment_time = appointmentData.appointment_time.substring(0, 5);
      }
      this.appointmentForm.patchValue(appointmentData);
    } else {
      this.appointmentForm.reset();
    }

    this.modal = new bootstrap.Modal(document.getElementById('appointmentModal'));
    this.modal.show();
  }

  onSubmit() {
    if (this.appointmentForm.invalid || this.loading) {
      if (this.appointmentForm.invalid) {
        this.appointmentForm.markAllAsTouched();
        this.toastService.warning('Please fill all required fields');
      }
      return;
    }

    const data = this.appointmentForm.value;
    this.loading = true;

    if (this.editMode && this.selectedAppointmentId) {
      this.apiService.updateAppointment(this.selectedAppointmentId, data).subscribe({
        next: () => {
          this.loading = false;
          this.modal.hide();
          this.toastService.success('Appointment updated successfully!');
          this.loadAppointments();
        },
        error: (error) => {
          this.loading = false;
          console.error('Error updating appointment:', error);
        }
      });
    } else {
      this.apiService.createAppointment(data).subscribe({
        next: (response) => {
          this.loading = false;
          this.modal.hide();
          this.toastService.success('Appointment scheduled successfully! Code: ' + response.appointment_code);
          this.loadAppointments();
        },
        error: (error) => {
          this.loading = false;
          console.error('Error creating appointment:', error);
        }
      });
    }
  }

  updateStatus(appointment: any, status: string) {
    this.apiService.updateAppointmentStatus(appointment.id, status).subscribe({
      next: () => {
        this.toastService.success('Appointment status updated to ' + this.getStatusLabel(status));
        this.loadAppointments();
      },
      error: (error) => console.error('Error updating appointment status:', error)
    });
  }

  deleteAppointment(id: number) {
    if (confirm('Are you sure you want to remove this appointment?')) {
      this.apiService.deleteAppointment(id).subscribe({
        next: () => {
          this.toastService.success('Appointment removed successfully');
          this.loadAppointments();
        },
        error: (error) => console.error('Error removing appointment:', error)
      });
    }
  }

  getStatusBadgeClass(status: string): string {
    const classes: any = {
      'scheduled': 'bg-warning text-dark',
      'confirmed': 'bg-info text-dark',
      'completed': 'bg-success',
      'cancelled': 'bg-danger',
      'no_show': 'bg-secondary'
    };
    return classes[status] || 'bg-secondary';
  }

  getStatusLabel(status: string): string {
    return status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
}
