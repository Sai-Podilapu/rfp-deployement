import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  private mockCompanySettings = signal<any>({
    logo: '',
    name: 'Intertec Systems',
    tagline: 'Leading IT Services & Cloud Solutions Provider',
    industry: 'Technology',
    description: 'A global systems integrator providing cybersecurity, cloud infrastructure, and enterprise IT transformation services.',
    competencies: ['Cloud Migration', 'Cybersecurity', 'Managed Services', 'DevOps', 'Data Analytics'],
    differentiators: 'We hold Gold partner status with major cloud providers and have completed 100+ migrations.',
    websiteUrl: 'https://intertecsystems.com',
    defaultTone: 'Professional',
    defaultExportFormat: 'Both',
    proposalFooter: 'Confidential — Intertec Systems LLC'
  });

  getCompany(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/settings/company`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          console.warn('API getCompany settings failed. Returning mock settings.');
          return of(this.mockCompanySettings()).pipe(delay(300));
        }
        return throwError(() => err);
      })
    );
  }

  updateCompany(data: any): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/api/settings/company`, data).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          console.warn('API updateCompany settings failed. Simulating locally.');
          this.mockCompanySettings.set(data);
          return of(void 0).pipe(delay(200));
        }
        return throwError(() => err);
      })
    );
  }
}
export default SettingsService;
