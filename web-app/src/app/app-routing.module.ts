import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { LayoutComponent } from './components/layout/layout.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { PatientsComponent } from './components/patients/patients.component';
import { DoctorsComponent } from './components/doctors/doctors.component';
import { AppointmentsComponent } from './components/appointments/appointments.component';
import { TestsComponent } from './components/tests/tests.component';
import { OrdersComponent } from './components/orders/orders.component';
import { OrderDetailComponent } from './components/order-detail/order-detail.component';
import { NewOrderComponent } from './components/new-order/new-order.component';
import { PaymentsComponent } from './components/payments/payments.component';
import { ReportsComponent } from './components/reports/reports.component';
import { UsersComponent } from './components/users/users.component';
import { AuthGuard } from './guards/auth.guard';
import { SuperAdminGuard } from './guards/super-admin.guard';
import { AiGuard } from './guards/ai.guard';
import { RegisterLabComponent } from './components/register-lab/register-lab.component';
import { TestCategoriesComponent } from './components/test-categories/test-categories.component';
import { SuperAdminComponent } from './components/super-admin/super-admin.component';
import { WebsiteComponent } from './components/website/website.component';
import { AiPageComponent } from './components/ai-page/ai-page.component';

const routes: Routes = [
  { path: '', component: WebsiteComponent, pathMatch: 'full' },
  { path: 'website', component: WebsiteComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register-lab', component: RegisterLabComponent },
  { path: 'super-admin', component: SuperAdminComponent, canActivate: [SuperAdminGuard] },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [AuthGuard],
    children: [
      { path: '', redirectTo: 'orders', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'patients', component: PatientsComponent },
      { path: 'doctors', component: DoctorsComponent },
      { path: 'appointments', component: AppointmentsComponent },
      { path: 'tests', component: TestsComponent },
      { path: 'test-categories', component: TestCategoriesComponent },
      { path: 'orders', component: OrdersComponent },
      { path: 'orders/new', component: NewOrderComponent },
      { path: 'orders/:id', component: OrderDetailComponent },
      { path: 'payments', component: PaymentsComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'users', component: UsersComponent }
    ]
  },
  { path: 'ask-ai', component: AiPageComponent, canActivate: [AiGuard] },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
