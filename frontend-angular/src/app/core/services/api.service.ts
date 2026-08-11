import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Proposal, ProposalSummary } from '../models/proposal.model';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = environment.apiBaseUrl;
  
  // Local reactive mock database in case backend is offline
  private mockProposals = signal<Proposal[]>([
    {
      id: 'prop-1',
      rfpTitle: 'Enterprise Cloud Migration & Hybrid Infrastructure',
      companyName: 'Apex Financial Services',
      subject: 'Cloud Infrastructure & Security',
      businessNeeds: 'Migrate critical accounting ledgers to AWS/Azure hybrid infrastructure with less than 2 hours transition downtime.',
      priorities: { cost: 40, speed: 80, quality: 90, scope: 70, risk: 30, innovation: 60 },
      created_at: new Date(Date.now() - 3600000 * 24 * 3).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      questions: [
        { id: 'Q1', question: 'What is the exact network throughput required between local databases and the cloud environment?' },
        { id: 'Q2', question: 'Do you require multi-region active-active redundancy, or is active-passive backup sufficient?' },
        { id: 'Q3', question: 'What compliance standard audits are required for the ledger data storage?' }
      ],
      answers: {
        'Q1': '10 Gbps dedicated interconnect link.',
        'Q2': 'Active-active hot redundancy is preferred for high availability.'
      },
      executive_summary: 'This proposal outlines the deployment of a robust, high-performance hybrid cloud architecture for Apex Financial Services. By leveraging AWS and Microsoft Azure interconnected nodes, we ensure high availability and military-grade encryption for critical accounting ledgers.',
      understanding_of_requirements: 'Apex Financial Services requires a modern hybrid cloud framework to host ledgers. Key requirements include minimal downtime, secure data sovereignty, and audited operations.',
      proposed_solution: 'Our proposed solution integrates AWS Direct Connect with Azure ExpressRoute to establish a resilient private network. Ledgers will be replicated in real-time across dual-region active-active clusters.',
      architecture_overview: 'The hybrid topology relies on dual-path VPN tunnels, load balancers, and a redundant storage area network. Security is enforced via IAM policies, key vaults, and private link boundaries.',
      architecture_diagram_mermaid: `flowchart TD
  Local[Local Data Center] -->|Direct Connect 10Gbps| AWS[AWS Private VPC]
  Local -->|ExpressRoute| Azure[Azure VNet]
  AWS <-->|Active-Active Database Sync| Azure
  LoadBalancer[Global Traffic Manager] --> AWS
  LoadBalancer --> Azure`,
      scope_of_work: '1. Architecture & Blueprint Phase\n2. Dual-Cloud Cluster Provisioning\n3. Mock Migration & Testing\n4. Live Production Database Transition\n5. Post-Cutover Auditing & Tuning',
      project_plan_and_timeline: 'Week 1-2: Discovery & IAM Setup\nWeek 3-4: Node Provisioning\nWeek 5: Pilot Migrations\nWeek 6: Final Cutover',
      investment_summary: 'AWS Compute Instances: $12,000/yr\nAzure Storage Blocks: $8,500/yr\nProfessional Migration Services: $45,000 (One-time)'
    },
    {
      id: 'prop-2',
      rfpTitle: 'Cybersecurity Threat Intelligence Platform Implementation',
      companyName: 'MedVanguard Health Systems',
      subject: 'Cybersecurity',
      businessNeeds: 'Deploy a centralized SIEM and security automation engine (SOAR) compliant with HIPAA parameters.',
      priorities: { cost: 50, speed: 60, quality: 95, scope: 80, risk: 20, innovation: 90 },
      created_at: new Date(Date.now() - 3600000 * 24 * 12).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
      questions: [
        { id: 'Q1', question: 'How many log sources and daily gigabytes of syslog telemetry do you expect to ingest?' },
        { id: 'Q2', question: 'Which endpoint detection agents are currently deployed on clinical workstations?' }
      ],
      answers: {},
      executive_summary: 'A secure security operations center (SOC) overlay is proposed for MedVanguard. This blueprint targets HIPAA-compliant log ingestion and automatic malware isolation workflows.'
    }
  ]);

  private mockKnowledgeFiles = signal<any[]>([
    { id: 'kb-1', name: 'Intertec Corporate Credentials 2026.pdf', size: 1024 * 1024 * 2.5, uploadedAt: new Date(Date.now() - 3600000 * 48).toISOString() },
    { id: 'kb-2', name: 'Hybrid Cloud Network Security Guidelines.txt', size: 1024 * 342, uploadedAt: new Date(Date.now() - 3600000 * 120).toISOString() }
  ]);

  constructor(private http: HttpClient) {}

  // Proposals Registry Endpoints
  getProposals(): Observable<Proposal[]> {
    return this.http.get<Proposal[]>(`${this.baseUrl}/rfp/list`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          console.warn('API getProposals failed. Returning mock proposals database.');
          return of(this.mockProposals()).pipe(delay(600));
        }
        return throwError(() => err);
      })
    );
  }

  getProposal(id: string): Observable<Proposal> {
    return this.http.get<Proposal>(`${this.baseUrl}/rfp/${id}`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          const match = this.mockProposals().find(p => p.id === id);
          if (match) {
            return of(match).pipe(delay(400));
          }
          return throwError(() => new Error('Proposal not found in mock database'));
        }
        return throwError(() => err);
      })
    );
  }

  createProposal(formData: FormData): Observable<{ rfp: Proposal }> {
    return this.http.post<{ rfp: Proposal }>(`${this.baseUrl}/upload`, formData).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          // Parse values from FormData
          const title = (formData.get('rfpTitle') as string) || 'Untitled RFP Proposal';
          const company = (formData.get('companyName') as string) || 'Unknown Client';
          const subject = (formData.get('subject') as string) || 'General Tech';
          const businessNeeds = (formData.get('businessNeeds') as string) || '';
          
          let priorities = { cost: 50, speed: 50, quality: 50, scope: 50, risk: 50, innovation: 50 };
          const prioritiesStr = formData.get('priorities') as string;
          if (prioritiesStr) {
            try { priorities = JSON.parse(prioritiesStr); } catch (e) {}
          }

          const newProposal: Proposal = {
            id: 'prop-' + Math.random().toString(36).substring(2, 7),
            rfpTitle: title,
            companyName: company,
            subject: subject,
            businessNeeds: businessNeeds,
            priorities: priorities,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            questions: [
              { id: 'Q1', question: 'What are the legacy database systems that require integration?' },
              { id: 'Q2', question: 'Are there specific geographic restrictions for network node placement?' },
              { id: 'Q3', question: 'Which compliance and vulnerability scanners do you use for auditing?' }
            ],
            answers: {},
            executive_summary: `This is a generated AI technical proposal for ${title} tailored for ${company}. It outlines the core architecture and resource strategies to meet the specific requirements.`,
            understanding_of_requirements: `Based on the provided specifications, ${company} is seeking an optimized architecture targeting ${subject} compliance.`,
            proposed_solution: 'Our solution coordinates high-performance node clusters, automated load balancers, and direct VPC gateways to guarantee security and zero-loss workflows.',
            scope_of_work: '1. Discovery & Needs Audit\n2. Cluster Provisioning\n3. Integrity Validation\n4. Final Cutover',
            project_plan_and_timeline: 'Month 1: Environment Provisioning\nMonth 2: Migration & Cutover\nMonth 3: Tuning & Auditing',
            investment_summary: 'Standard Instances: $15,000/yr\nAzure/AWS Private Links: $3,000/yr\nDeployment Labor: $28,000 (Fixed price)',
            architecture_diagram_mermaid: `flowchart TD
  Client[Client Users] -->|HTTPS Requests| LB[Traffic Load Balancer]
  LB --> WebCluster[Web App Servers]
  WebCluster --> DB[(Secured SQL Storage)]`
          };

          this.mockProposals.update(prev => [newProposal, ...prev]);
          return of({ rfp: newProposal }).pipe(delay(2000)); // simulate AI compiling wait
        }
        return throwError(() => err);
      })
    );
  }

  updateProposal(id: string, payload: any): Observable<{ rfp: Proposal }> {
    return this.http.put<{ rfp: Proposal }>(`${this.baseUrl}/rfp/${id}/edit`, payload).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          let updated: Proposal | null = null;
          this.mockProposals.update(current => 
            current.map(p => {
              if (p.id === id) {
                // Apply patches
                const sections = payload.sections || {};
                const patched: Proposal = {
                  ...p,
                  ...sections,
                  updated_at: new Date().toISOString()
                };
                if (payload.answers) {
                  patched.answers = { ...(p.answers || {}), ...payload.answers };
                }
                updated = patched;
                return patched;
              }
              return p;
            })
          );
          if (updated) {
            return of({ rfp: updated }).pipe(delay(300));
          }
          return throwError(() => new Error('Proposal not found to update'));
        }
        return throwError(() => err);
      })
    );
  }

  updateClarifications(id: string, payload: { answers: Record<string, string>; sliders: any; business_needs: string }): Observable<{ rfp: Proposal }> {
    return this.http.post<{ rfp: Proposal }>(`${this.baseUrl}/rfp/update/${id}`, payload).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          let updated: Proposal | null = null;
          this.mockProposals.update(current =>
            current.map(p => {
              if (p.id === id) {
                updated = {
                  ...p,
                  answers: { ...(p.answers || {}), ...payload.answers },
                  updated_at: new Date().toISOString(),
                  // regenerate some text with answered questions
                  executive_summary: p.executive_summary + ` (Incorporated feedback regarding clarifications: ${Object.values(payload.answers).join('; ')})`
                };
                return updated!;
              }
              return p;
            })
          );
          if (updated) {
            return of({ rfp: updated }).pipe(delay(1500)); // simulate compile
          }
          return throwError(() => new Error('Proposal not found'));
        }
        return throwError(() => err);
      })
    );
  }

  deleteProposal(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/rfp/${id}`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0 || err.status === 404) {
          this.mockProposals.update(current => current.filter(p => p.id !== id));
          return of({ success: true }).pipe(delay(200));
        }
        return throwError(() => err);
      })
    );
  }

  // Knowledge Base Mock Endpoints
  getKnowledgeFiles(): Observable<any[]> {
    return of(this.mockKnowledgeFiles()).pipe(delay(400));
  }

  uploadKnowledgeFile(formData: FormData): Observable<any> {
    const file = formData.get('file') as File;
    const name = file ? file.name : 'Uploaded File';
    const size = file ? file.size : 1024 * 123;
    const newFile = {
      id: 'kb-' + Math.random().toString(36).substring(2, 6),
      name,
      size,
      uploadedAt: new Date().toISOString()
    };
    this.mockKnowledgeFiles.update(current => [newFile, ...current]);
    return of(newFile).pipe(delay(800));
  }

  deleteKnowledgeFile(id: string): Observable<any> {
    this.mockKnowledgeFiles.update(current => current.filter(f => f.id !== id));
    return of({ success: true }).pipe(delay(200));
  }
}
export default ApiService;
