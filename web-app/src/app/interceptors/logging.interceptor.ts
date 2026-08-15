import { Injectable } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { ToastService } from '../services/toast.service';

// Logs every outgoing API request/response to the console and surfaces a toast
// for failed requests, so every page gets consistent error feedback + debug logs
// without every component having to wire this up individually.
@Injectable()
export class LoggingInterceptor implements HttpInterceptor {
  constructor(private toastService: ToastService) { }

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const startedAt = Date.now();
    console.log(`[HTTP] --> ${request.method} ${request.urlWithParams}`, request.body ?? '');

    return next.handle(request).pipe(
      tap(event => {
        if (event instanceof HttpResponse) {
          const duration = Date.now() - startedAt;
          console.log(`[HTTP] <-- ${request.method} ${request.urlWithParams} ${event.status} (${duration}ms)`, event.body);
        }
      }),
      catchError((error: HttpErrorResponse) => {
        const duration = Date.now() - startedAt;
        console.error(`[HTTP] <-- ${request.method} ${request.urlWithParams} ${error.status} (${duration}ms)`, error.error);

        // Auth/session errors and client-aborted requests are handled by the
        // pages themselves (e.g. redirect to login); don't double up on toasts.
        if (error.status !== 401 && !request.headers.has('X-Skip-Error-Toast')) {
          const message = error.error?.error || error.error?.message || 'Something went wrong. Please try again.';
          this.toastService.error(message);
        }

        return throwError(() => error);
      })
    );
  }
}
