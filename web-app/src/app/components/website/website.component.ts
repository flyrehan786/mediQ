import { Component, AfterViewInit, ElementRef, HostListener } from '@angular/core';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-website',
  templateUrl: './website.component.html',
  styleUrls: ['./website.component.css']
})
export class WebsiteComponent implements AfterViewInit {
  year = new Date().getFullYear();
  mobileMenuOpen = false;
  contactSent = false;
  contactError = '';
  contactLoading = false;
  showBackToTop = false;

  contact = {
    name: '',
    email: '',
    message: ''
  };

  constructor(private api: ApiService, private host: ElementRef) { }

  ngAfterViewInit() {
    const els: HTMLElement[] = Array.from(this.host.nativeElement.querySelectorAll('.reveal'));
    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('in-view'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
        } else {
          entry.target.classList.remove('in-view');
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => observer.observe(el));
  }

  toggleMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMenu() {
    this.mobileMenuOpen = false;
  }

  @HostListener('window:scroll')
  onWindowScroll() {
    this.showBackToTop = window.scrollY > 400;
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  submitContact() {
    this.contactError = '';
    this.contactSent = false;

    if (!this.contact.name || !this.contact.email || !this.contact.message) {
      this.contactError = 'Please fill in all fields.';
      return;
    }

    this.contactLoading = true;
    this.api.submitContact(this.contact).subscribe({
      next: () => {
        this.contactLoading = false;
        this.contactSent = true;
        this.contact = { name: '', email: '', message: '' };
      },
      error: (err) => {
        this.contactLoading = false;
        this.contactError = err?.error?.error || 'Failed to send your message. Please try again.';
      }
    });
  }
}
