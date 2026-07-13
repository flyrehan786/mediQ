import { Injectable } from '@angular/core';
import { Router, CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Allows ANY authenticated user (regular lab user OR super-admin) to access
 * the route. Used for /ask-ai which must be reachable from both dashboards.
 */
@Injectable({
  providedIn: 'root'
})
export class AiGuard implements CanActivate {
  constructor(private router: Router, private authService: AuthService) {}

  canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot) {
    if (this.authService.isAuthenticated()) {
      return true;
    }
    this.router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }
}
