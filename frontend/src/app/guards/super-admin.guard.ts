import { Injectable } from '@angular/core';
import { Router, CanActivate } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class SuperAdminGuard implements CanActivate {
  constructor(private router: Router, private authService: AuthService) { }

  canActivate() {
    if (this.authService.isAuthenticated() && this.authService.isSuperAdmin()) {
      return true;
    }

    if (this.authService.isAuthenticated()) {
      // Authenticated but not a super admin -> send to the lab dashboard.
      this.router.navigate(['/dashboard']);
      return false;
    }

    this.router.navigate(['/login']);
    return false;
  }
}
