import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register-lab',
  templateUrl: './register-lab.component.html',
  styleUrls: ['./register-lab.component.css']
})
export class RegisterLabComponent implements OnInit {
  registerForm!: FormGroup;
  errorMessage: string = '';

  plans = [
    { key: 'starter', label: 'Starter', price: 'Rs.0/mo', desc: 'Up to 100 orders/mo, 1 user account' },
    { key: 'professional', label: 'Professional', price: 'Rs.4,999/mo', desc: 'Unlimited orders, up to 15 users' },
    { key: 'enterprise', label: 'Enterprise', price: 'Custom', desc: 'Unlimited users & orders, no expiry' }
  ];

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    const requestedPlan = this.route.snapshot.queryParamMap.get('plan');
    const initialPlan = this.plans.some(p => p.key === requestedPlan) ? requestedPlan! : 'starter';

    this.registerForm = this.fb.group({
      name: ['', Validators.required],
      address: [''],
      phone: [''],
      registration_number: [''],
      username: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      plan: [initialPlan, Validators.required]
    });
  }

  selectPlan(planKey: string) {
    this.registerForm.get('plan')?.setValue(planKey);
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      return;
    }

    this.authService.registerLab(this.registerForm.value).subscribe(
      () => {
        this.router.navigate(['/login']);
      },
      (error: HttpErrorResponse) => {
        this.errorMessage = error.error.error || 'An unexpected error occurred.';
      }
    );
  }
}

