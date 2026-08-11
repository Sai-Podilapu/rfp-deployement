import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { KnowledgeDocument } from '../models/knowledge.model';

@Injectable({
  providedIn: 'root'
})
export class KnowledgeService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  private mockDocuments = signal<KnowledgeDocument[]>([
    {
      id: 'doc-1',
      filename: 'Intertec Corporate Credentials 2026.pdf',
      name: 'Intertec Corporate Credentials 2026.pdf',
      type: 'company_profile',
      pages: 12,
      size: 1024 * 1024 * 2.5,
      uploaded_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      uploadedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      status: 'indexed'
    },
    {
      id: 'doc-2',
      filename: 'Enterprise Cybersecurity Policy.pdf',
      name: 'Enterprise Cybersecurity Policy.pdf',
      type: 'technical_doc',
      pages: 45,
      size: 1024 * 342,
      uploaded_at: new Date(Date.now() - 3600000 * 48).toISOString(),
      uploadedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
      status: 'indexed'
    }
  ]);

  getAll(): Observable<KnowledgeDocument[]> {
    return this.http.get<KnowledgeDocument[]>(`${this.baseUrl}/api/knowledge-base`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          console.warn('API getKnowledgeBase failed. Returning mock documents.');
          return of(this.mockDocuments()).pipe(delay(400));
        }
        return throwError(() => err);
      })
    );
  }

  upload(data: FormData): Observable<KnowledgeDocument> {
    return this.http.post<KnowledgeDocument>(`${this.baseUrl}/api/knowledge-base/upload`, data).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          console.warn('API uploadKnowledgeBase failed. Appending mock document.');
          const file = data.get('file') as File;
          const filename = file ? file.name : 'Uploaded Document.pdf';
          const size = file ? file.size : 1024 * 123;
          const type = (data.get('type') as any) || 'other';
          const newId = 'doc-' + Math.random().toString(36).substring(2, 6);
          const newDoc: KnowledgeDocument = {
            id: newId,
            filename,
            name: filename,
            type,
            pages: Math.floor(Math.random() * 10) + 1,
            size,
            uploaded_at: new Date().toISOString(),
            uploadedAt: new Date().toISOString(),
            status: 'processing'
          };
          this.mockDocuments.update(prev => [newDoc, ...prev]);
          return of(newDoc).pipe(delay(800));
        }
        return throwError(() => err);
      })
    );
  }

  getStatus(id: string): Observable<{ status: 'processing' | 'indexed' | 'failed' }> {
    return this.http.get<{ status: 'processing' | 'indexed' | 'failed' }>(`${this.baseUrl}/api/knowledge-base/${id}/status`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          const matched = this.mockDocuments().find(d => d.id === id);
          if (matched) {
            if (matched.status === 'processing') {
              this.mockDocuments.update(prev => 
                prev.map(d => d.id === id ? { ...d, status: 'indexed' } : d)
              );
            }
            return of({ status: (matched.status || 'indexed') as 'processing' | 'indexed' | 'failed' }).pipe(delay(200));
          }
          return of({ status: 'failed' as const }).pipe(delay(200));
        }
        return throwError(() => err);
      })
    );
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/knowledge-base/${id}`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          this.mockDocuments.update(prev => prev.filter(d => d.id !== id));
          return of(void 0).pipe(delay(200));
        }
        return throwError(() => err);
      })
    );
  }
}
export default KnowledgeService;
