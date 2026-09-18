import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  constructor(private http: HttpClient) { }

  // AI
  askAi(question: string): Observable<any> {
    return this.http.post(`${environment.apiUrl}/ai/ask`, { question });
  }

  // Subscription (tenant)
  getSubscriptionStatus(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/subscription/status`);
  }

  requestPlanChange(plan: string): Observable<any> {
    return this.http.post(`${environment.apiUrl}/subscription/plan-change-request`, { plan });
  }

  getMyPlanChangeRequests(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/subscription/plan-change-requests`);
  }

  revokePlanChangeRequest(id: number): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/subscription/plan-change-requests/${id}/revoke`, {});
  }

  // Dashboard
  // Labs
  getAllLabs(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/labs`);
  }

  getDashboardStats(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/dashboard/stats`, { params: httpParams });
  }

  // Patients
  getPatientsForDropdown(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/patients/all`);
  }

  getPatients(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/patients`, { params: httpParams });
  }

  getPatient(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/patients/${id}`);
  }

  createPatient(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/patients`, data);
  }

  updatePatient(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/patients/${id}`, data);
  }

  deletePatient(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/patients/${id}`);
  }

  // Doctors
  getDoctorsForDropdown(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/doctors/all`);
  }

  getDoctors(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/doctors`, { params: httpParams });
  }

  getDoctor(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/doctors/${id}`);
  }

  createDoctor(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/doctors`, data);
  }

  updateDoctor(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/doctors/${id}`, data);
  }

  deleteDoctor(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/doctors/${id}`);
  }

  // Appointments
  getAppointments(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/appointments`, { params: httpParams });
  }

  getAppointment(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/appointments/${id}`);
  }

  createAppointment(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/appointments`, data);
  }

  updateAppointment(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/appointments/${id}`, data);
  }

  updateAppointmentStatus(id: number, status: string): Observable<any> {
    return this.http.put(`${environment.apiUrl}/appointments/${id}/status`, { status });
  }

  deleteAppointment(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/appointments/${id}`);
  }

  // Tests
  getTests(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/tests`, { params: httpParams });
  }

  getTest(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/tests/${id}`);
  }

  getTestCategoriesForDropdown(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/test-categories/all`, { params: httpParams });
  }

  getTestCategories(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/test-categories`, { params: httpParams });
  }

  createTestCategory(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/test-categories`, data);
  }

  updateTestCategory(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/test-categories/${id}`, data);
  }

  deleteTestCategory(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/test-categories/${id}`);
  }

  createTest(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/tests`, data);
  }

  updateTest(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/tests/${id}`, data);
  }

  deleteTest(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/tests/${id}`);
  }

  // Orders
  getOrders(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/orders`, { params: httpParams });
  }

  getOrder(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/orders/${id}`);
  }

  createOrder(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/orders`, data);
  }

  updateOrder(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/orders/${id}`, data);
  }

  updateOrderStatus(id: number, status: string): Observable<any> {
    return this.http.put(`${environment.apiUrl}/orders/${id}/status`, { status });
  }

  deleteOrder(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/orders/${id}`);
  }

  addPayment(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/payments`, data);
  }

  updatePayment(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/payments/${id}`, data);
  }

  deletePayment(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/payments/${id}`);
  }

  getPayments(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/payments`, { params: httpParams });
  }

  // Results
  addResult(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/results`, data);
  }

  updateResult(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/results/${id}`, data);
  }

  verifyResult(id: number): Observable<any> {
    return this.http.put(`${environment.apiUrl}/results/${id}/verify`, {});
  }

  getResultsByOrder(orderId: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/results/order/${orderId}`);
  }

  // User Management
  getUsers(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key]) httpParams = httpParams.set(key, params[key]);
      });
    }
    return this.http.get(`${environment.apiUrl}/users`, { params: httpParams });
  }

  getUser(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/users/${id}`);
  }

  createUser(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/users`, data);
  }

  updateUser(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/users/${id}`, data);
  }

  deleteUser(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/users/${id}`);
  }

  toggleUserStatus(id: number): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/users/${id}/toggle-status`, {});
  }

  changePassword(id: number, data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/users/${id}/change-password`, data);
  }

  // Platform Super Admin
  getAdminStats(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/stats`);
  }

  getAdminLabs(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return this.http.get(`${environment.apiUrl}/admin/labs`, { params: httpParams });
  }

  getAdminLab(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/labs/${id}`);
  }

  updateLabStatus(id: number, status: string): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/admin/labs/${id}/status`, { status });
  }

  deleteAdminLab(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/labs/${id}`);
  }

  reactivateLab(id: number, data: { plan?: string }): Observable<any> {
    return this.http.post(`${environment.apiUrl}/admin/labs/${id}/reactivate`, data);
  }

  suspendLab(id: number): Observable<any> {
    return this.http.post(`${environment.apiUrl}/admin/labs/${id}/suspend`, {});
  }

  getAdminPlanChangeRequests(status?: string): Observable<any> {
    let httpParams = new HttpParams();
    if (status) httpParams = httpParams.set('status', status);
    return this.http.get(`${environment.apiUrl}/admin/plan-change-requests`, { params: httpParams });
  }

  reviewPlanChangeRequest(id: number, action: 'approve' | 'reject', note?: string): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/admin/plan-change-requests/${id}/review`, { action, note });
  }

  getAdminUsers(params?: any): Observable<any> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return this.http.get(`${environment.apiUrl}/admin/users`, { params: httpParams });
  }

  createAdminUser(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/admin/users`, data);
  }

  updateAdminUser(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/users/${id}`, data);
  }

  toggleAdminUserStatus(id: number): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/admin/users/${id}/toggle-status`, {});
  }

  deleteAdminUser(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/users/${id}`);
  }

  // Contact messages
  submitContact(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/contact`, data);
  }

  getAdminMessages(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/messages`);
  }

  markMessageRead(id: number, isRead: boolean): Observable<any> {
    return this.http.patch(`${environment.apiUrl}/admin/messages/${id}/read`, { is_read: isRead });
  }

  deleteMessage(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/messages/${id}`);
  }

  // ----- Cross-lab data management (super admin) -----
  private toParams(params?: any): HttpParams {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          httpParams = httpParams.set(key, params[key]);
        }
      });
    }
    return httpParams;
  }

  getAdminPatients(params?: any): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/patients`, { params: this.toParams(params) });
  }
  getAdminPatient(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/patients/${id}`);
  }
  updateAdminPatient(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/patients/${id}`, data);
  }
  deleteAdminPatient(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/patients/${id}`);
  }

  getAdminDoctors(params?: any): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/doctors`, { params: this.toParams(params) });
  }
  getAdminDoctor(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/doctors/${id}`);
  }
  updateAdminDoctor(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/doctors/${id}`, data);
  }
  deleteAdminDoctor(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/doctors/${id}`);
  }

  getAdminTests(params?: any): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/tests`, { params: this.toParams(params) });
  }
  getAdminTest(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/tests/${id}`);
  }
  updateAdminTest(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/tests/${id}`, data);
  }
  deleteAdminTest(id: number): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/tests/${id}`);
  }

  getAdminOrders(params?: any): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/orders`, { params: this.toParams(params) });
  }
  getAdminOrder(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/orders/${id}`);
  }
  updateAdminOrderStatus(id: number, data: any): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/orders/${id}/status`, data);
  }

  getAdminPayments(params?: any): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/payments`, { params: this.toParams(params) });
  }
}
