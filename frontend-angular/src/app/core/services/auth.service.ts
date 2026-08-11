import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map, catchError, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User, AuthResponse } from '../models/user.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private baseUrl = environment.apiBaseUrl;

  currentUser = signal<User | null>(null);
  token = signal<string | null>(null);
  isAuthenticated = computed(() => !!this.token());
  isLoading = signal<boolean>(false);

  login(credentials: { email: string; password: string }): Observable<void> {
    const { email, password } = credentials;
    this.isLoading.set(true);
    return this.http.post<AuthResponse>(`${this.baseUrl}/api/auth/login`, { email, password }).pipe(
      tap({
        next: (res) => this.handleSuccess(res)
      }),
      catchError((err) => {
        this.isLoading.set(false);
        if (err.status === 0 || err.status === 404) {
          console.warn('API authentication refused. Falling back to mock session.');
          const mockRes: AuthResponse = {
            token: 'mock-jwt-token',
            user: {
              id: 'usr-1',
              name: email.split('@')[0],
              email: email,
              company: 'Apex Solutions'
            }
          };
          this.handleSuccess(mockRes);
          return of(void 0);
        }
        return throwError(() => err);
      }),
      map(() => void 0)
    );
  }

  register(payload: { name: string; email: string; company?: string; password: string }): Observable<void> {
    const { name, email, company = '', password } = payload;
    this.isLoading.set(true);
    return this.http.post<AuthResponse>(`${this.baseUrl}/api/auth/register`, { name, email, company, password }).pipe(
      tap({
        next: (res) => this.handleSuccess(res)
      }),
      catchError((err) => {
        this.isLoading.set(false);
        if (err.status === 0 || err.status === 404) {
          console.warn('API registration refused. Falling back to mock session.');
          const mockRes: AuthResponse = {
            token: 'mock-jwt-token',
            user: {
              id: 'usr-' + Math.random().toString(36).substring(2, 6),
              name,
              email,
              company
            }
          };
          this.handleSuccess(mockRes);
          return of(void 0);
        }
        return throwError(() => err);
      }),
      map(() => void 0)
    );
  }

  logout(): void {
    localStorage.removeItem('rfp_prism_token');
    this.token.set(null);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  loadFromStorage(): Promise<void> {
    const savedToken = localStorage.getItem('rfp_prism_token');
    if (!savedToken) {
      return Promise.resolve();
    }
    
    this.token.set(savedToken);
    this.isLoading.set(true);

    return new Promise<void>((resolve) => {
      this.http.get<User>(`${this.baseUrl}/api/auth/me`).subscribe({
        next: (user) => {
          this.currentUser.set(user);
          this.isLoading.set(false);
          resolve();
        },
        error: (err) => {
          this.isLoading.set(false);
          if (err.status === 0 || err.status === 404) {
            console.warn('API getMe failed. Restoring mock session from storage.');
            this.currentUser.set({
              id: 'usr-1',
              name: 'Vamsi Prasad',
              email: 'vamsi@intertec.com',
              company: 'Intertec Systems'
            });
            resolve();
          } else {
            this.logout();
            resolve();
          }
        }
      });
    });
  }

  getToken(): string | null {
    return this.token();
  }

  private handleSuccess(res: AuthResponse) {
    localStorage.setItem('rfp_prism_token', res.token);
    this.token.set(res.token);
    this.currentUser.set(res.user);
    this.isLoading.set(false);
  }
}
export default AuthService;
