import { Component } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  template: `
    <div class="video-background-container" *ngIf="showVideoBackground">
      <video autoplay muted loop playsinline id="background-video">
        <source src="assets/background.mp4" type="video/mp4">
        Your browser does not support the video tag.
      </video>
    </div>
    <router-outlet></router-outlet>
    <app-toast-container></app-toast-container>
  `,
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'Laboratory Management System';
  showVideoBackground = false;

  constructor(private router: Router, private themeService: ThemeService) {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e: NavigationEnd) => {
        const url = e.urlAfterRedirects;
        this.showVideoBackground = url.startsWith('/login') || url.startsWith('/register-lab');
      });
  }
}
