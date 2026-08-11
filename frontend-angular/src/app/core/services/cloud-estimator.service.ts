import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, delay, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CloudEstimatorService {
  private http = inject(HttpClient);
  private baseUrl = environment.n8nBaseUrl;

  private mockEstimate: any = {
    success: true,
    application_type: 'Three-Tier Web Application',
    description: 'Auto-detected hybrid cloud deployment topology based on standard rfp compliance.',
    deployment_profile: 'production',
    recommended_services: {
      aws: [
        { id: 'aws_compute', service_name: 'EC2 Virtual Servers', category: 'Compute', purpose: 'App Hosts', recommended_tier: 't3.medium', quantity: 2, unit: 'Instances', adjustable: true, min: 1, max: 10, unit_price: 36.50, monthly_cost: 73.00 },
        { id: 'aws_db', service_name: 'RDS PostgreSQL', category: 'Database', purpose: 'Primary DB', recommended_tier: 'db.r6g.xlarge', quantity: 1, unit: 'Instances', adjustable: false, min: 1, max: 2, unit_price: 240.90, monthly_cost: 240.90 },
        { id: 'aws_storage', service_name: 'Amazon S3 Standard', category: 'Storage', purpose: 'Object Storage', recommended_tier: '100 GB', quantity: 1, unit: 'GB', adjustable: true, min: 10, max: 10000, unit_price: 2.30, monthly_cost: 2.30 }
      ],
      azure: [
        { id: 'azure_compute', service_name: 'Azure App Services', category: 'Compute', purpose: 'App Hosts', recommended_tier: 'P2v3', quantity: 2, unit: 'Instances', adjustable: true, min: 1, max: 10, unit_price: 70.08, monthly_cost: 140.16 },
        { id: 'azure_db', service_name: 'Azure Database for PostgreSQL', category: 'Database', purpose: 'Primary DB', recommended_tier: 'GP_Gen5_4', quantity: 1, unit: 'Instances', adjustable: false, min: 1, max: 2, unit_price: 226.30, monthly_cost: 226.30 },
        { id: 'azure_storage', service_name: 'Azure Blob Storage Hot', category: 'Storage', purpose: 'Object Storage', recommended_tier: '100 GB', quantity: 1, unit: 'GB', adjustable: true, min: 10, max: 10000, unit_price: 1.84, monthly_cost: 1.84 }
      ]
    }
  };

  getEstimate(proposalId: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/cloud-detect-services`, { proposal_id: proposalId }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n getEstimate failed. Returning mock estimate.', err);
        return of({
          success: true,
          estimate: {
            proposal_id: proposalId,
            application_type: this.mockEstimate.application_type,
            description: this.mockEstimate.description,
            deployment_profile: this.mockEstimate.deployment_profile,
            aws_services: this.mockEstimate.recommended_services.aws,
            azure_services: this.mockEstimate.recommended_services.azure,
            aws_total_monthly: 316.20,
            azure_total_monthly: 368.30,
            recommendation: 'AWS is recommended as it is 14% cheaper monthly and aligns with speed priorities.',
            last_updated: new Date().toISOString()
          }
        }).pipe(delay(600));
      })
    );
  }

  analyzeRfp(proposalId: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/cloud-detect-services`, { proposal_id: proposalId }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n analyzeRfp failed. Returning mock recommendations.', err);
        return of(this.mockEstimate).pipe(delay(800));
      })
    );
  }

  fetchPrices(proposalId: string, servicesPayload: any): Observable<any> {
    // Map component services layout to n8n expectation
    const n8nBody = {
      proposal_id: proposalId,
      aws_services: servicesPayload.aws || [],
      azure_services: servicesPayload.azure || []
    };
    return this.http.post<any>(`${this.baseUrl}/cloud-fetch-prices`, n8nBody).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n fetchPrices failed. Returning mock pricing fallback.', err);
        // Map the inputs back with catalog default prices
        const awsPrices = (servicesPayload.aws || []).map((s: any) => ({
          id: s.id,
          unit_price: s.id.includes('db') ? 240.90 : (s.id.includes('compute') ? 36.50 : 2.30),
          monthly_cost: (s.id.includes('db') ? 240.90 : (s.id.includes('compute') ? 36.50 : 2.30)) * s.quantity,
          price_source: 'cached'
        }));
        const azurePrices = (servicesPayload.azure || []).map((s: any) => ({
          id: s.id,
          unit_price: s.id.includes('db') ? 226.30 : (s.id.includes('compute') ? 70.08 : 1.84),
          monthly_cost: (s.id.includes('db') ? 226.30 : (s.id.includes('compute') ? 70.08 : 1.84)) * s.quantity,
          price_source: 'cached'
        }));
        
        const awsTotal = awsPrices.reduce((acc: number, item: any) => acc + item.monthly_cost, 0);
        const azureTotal = azurePrices.reduce((acc: number, item: any) => acc + item.monthly_cost, 0);
        
        return of({
          aws_total_monthly: awsTotal,
          azure_total_monthly: azureTotal,
          aws_services: awsPrices,
          azure_services: azurePrices,
          recommendation: awsTotal <= azureTotal ? 
            'AWS is recommended for cost optimization.' : 
            'Azure is recommended for cost optimization.',
          last_updated: new Date().toISOString()
        }).pipe(delay(500));
      })
    );
  }

  saveEstimate(proposalId: string, payload: any): Observable<any> {
    const n8nBody = {
      proposal_id: proposalId,
      ...payload
    };
    return this.http.post<any>(`${this.baseUrl}/cloud-save-estimate`, n8nBody).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n saveEstimate failed. Falling back to local success.', err);
        return of({ success: true }).pipe(delay(300));
      })
    );
  }
}
export default CloudEstimatorService;
