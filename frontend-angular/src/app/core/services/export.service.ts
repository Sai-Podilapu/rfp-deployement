import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ExportService {
  private http = inject(HttpClient);
  private baseUrl = environment.n8nBaseUrl;

  exportProposal(id: string, options: { format: 'docx' | 'pdf'; includeCloudEstimate?: boolean; [key: string]: any }): Observable<Blob> {
    const n8nBody = {
      proposal_id: id,
      ...options
    };
    return this.http.post(`${this.baseUrl}/proposal-export`, n8nBody, {
      responseType: 'blob'
    }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-export failed. Returning mock document Blob.', err);
        // Create a mock blob representing a PDF or DOCX file
        const content = `Mock RFP Proposal Document (ID: ${id}, Format: ${options.format})\nGenerated at: ${new Date().toISOString()}`;
        const mimeType = options.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        const blob = new Blob([content], { type: mimeType });
        return of(blob).pipe(delay(1500));
      })
    );
  }
}
export default ExportService;
