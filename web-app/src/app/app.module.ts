import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NgChartsModule } from 'ng2-charts';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { AuthInterceptor } from './interceptors/auth.interceptor';
import { LoggingInterceptor } from './interceptors/logging.interceptor';

// Components
import { LoginComponent } from './components/login/login.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { LayoutComponent } from './components/layout/layout.component';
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
import { RegisterLabComponent } from './components/register-lab/register-lab.component';
import { TestCategoriesComponent } from './components/test-categories/test-categories.component';
import { SuperAdminComponent } from './components/super-admin/super-admin.component';
import { WebsiteComponent } from './components/website/website.component';
import { SharedModule } from './shared/shared.module';
import { AiChatComponent } from './components/ai-chat/ai-chat.component';
import { AiPageComponent } from './components/ai-page/ai-page.component';

@NgModule({
  declarations: [
    AppComponent,
    LoginComponent,
    DashboardComponent,
    LayoutComponent,
    PatientsComponent,
    DoctorsComponent,
    AppointmentsComponent,
    TestsComponent,
    OrdersComponent,
    OrderDetailComponent,
    NewOrderComponent,
    PaymentsComponent,
    ReportsComponent,
    UsersComponent,
    RegisterLabComponent,
    TestCategoriesComponent,
    SuperAdminComponent,
    WebsiteComponent,
    AiChatComponent,
    AiPageComponent
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    AppRoutingModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    NgChartsModule,
    SharedModule
  ],
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: LoggingInterceptor,
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
