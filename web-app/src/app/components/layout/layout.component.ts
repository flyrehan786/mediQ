import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { ApiService } from '../../services/api.service';

declare var bootstrap: any;

@Component({
  selector: 'app-layout',
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.css']
})
export class LayoutComponent implements OnInit {
  currentUser: any;
  passwordForm!: FormGroup;
  passwordModal: any;
  passwordLoading = false;
  passwordError = '';
  passwordSuccess = '';

  constructor(
    public authService: AuthService,
    public themeService: ThemeService,
    private api: ApiService,
    private fb: FormBuilder
  ) { }

  ngOnInit() {
    this.authService.currentUser.subscribe(user => {
      this.currentUser = user;
    });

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
      this.passwordModal = new bootstrap.Modal(document.getElementById('changePasswordModal'));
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

  logout() {
    this.authService.logout();
  }
}
