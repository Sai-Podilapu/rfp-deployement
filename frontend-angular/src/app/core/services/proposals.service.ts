import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Proposal, ProposalAnalysis } from '../models/proposal.model';
import { ProposalSection } from '../models/section.model';

@Injectable({
  providedIn: 'root'
})
export class ProposalsService {
  private http = inject(HttpClient);
  private baseUrl = environment.n8nBaseUrl;

  // Mock registry state in case API is down
  private mockProposals = signal<Proposal[]>([
    {
      id: 'prop-1',
      title: 'Enterprise Cloud Migration & Hybrid Infrastructure',
      client: 'Apex Financial Services',
      rfpTitle: 'Enterprise Cloud Migration & Hybrid Infrastructure',
      companyName: 'Apex Financial Services',
      subject: 'Cloud Infrastructure & Security',
      businessNeeds: 'Migrate critical accounting ledgers to AWS/Azure hybrid infrastructure with less than 2 hours transition downtime.',
      priorities: { cost: 40, speed: 80, quality: 90, scope: 70, risk: 30, innovation: 60 },
      status: 'ready',
      sections_done: 18,
      sections_total: 20,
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
      investment_summary: 'AWS Compute Instances: $12,000/yr\nAzure Storage Blocks: $8,500/yr\nProfessional Migration Services: $45,000 (One-time)',
      created_at: new Date(Date.now() - 3600000 * 24 * 3).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString()
    },
    {
      id: 'prop-2',
      title: 'Centralized Cybersecurity Threat Intelligence',
      client: 'MedVanguard Health Systems',
      rfpTitle: 'Cybersecurity Threat Intelligence Platform Implementation',
      companyName: 'MedVanguard Health Systems',
      subject: 'Cybersecurity',
      businessNeeds: 'Deploy a centralized SIEM and security automation engine (SOAR) compliant with HIPAA parameters.',
      priorities: { cost: 50, speed: 60, quality: 95, scope: 80, risk: 20, innovation: 90 },
      status: 'generating',
      sections_done: 4,
      sections_total: 20,
      created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString()
    }
  ]);

  private mockAnalysis: Record<string, ProposalAnalysis> = {
    'prop-1': {
      summary: {
        client_name: 'Apex Financial Services',
        deadline: '2026-07-15',
        budget: '$150,000',
        page_count: 45,
        word_count: 12400
      },
      requirements: [
        'Migrate legacy SQL server databases to active-active hybrid structures.',
        'HIPAA compliant network tunnels and encryption key managers.',
        'Continuous synchronization with local physical backups.'
      ],
      evaluation_criteria: [
        { name: 'Technical Excellence', weight: 40 },
        { name: 'Cost Efficiency', weight: 30 },
        { name: 'Delivery speed', weight: 20 },
        { name: 'Compliance adherence', weight: 10 }
      ],
      health_score: { total: 88, clarity: 90, completeness: 85, specificity: 80, feasibility: 95 },
      red_flags: [
        'Downtime limit of 2 hours during cutover is extremely tight.',
        'Unspecified bandwidth constraints on local physical links.'
      ]
    }
  };

  getAll(): Observable<Proposal[]> {
    return this.http.post<any>(`${this.baseUrl}/rfp-list`, {}).pipe(
      map(res => res.rfps || res.items || res),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-list failed. Returning mock proposals.', err);
        return of(this.mockProposals()).pipe(delay(500));
      })
    );
  }

  getById(id: string): Observable<Proposal> {
    return this.http.post<Proposal>(`${this.baseUrl}/rfp-details`, { proposal_id: id }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-details failed. Returning mock proposal.', err);
        const found = this.mockProposals().find(p => p.id === id);
        if (found) {
          return of(found).pipe(delay(300));
        }
        return throwError(() => err);
      })
    );
  }

  create(data: FormData): Observable<{ proposal_id: string; rfp: Proposal }> {
    const n8nFormData = new FormData();
    const file = data.get('file');
    const title = data.get('rfpTitle') || data.get('proposal_name') || 'Untitled Proposal';
    const client = data.get('companyName') || data.get('client_name') || 'Unknown Client';
    
    if (file) n8nFormData.append('file', file);
    n8nFormData.append('proposal_name', title as string);
    n8nFormData.append('client_name', client as string);

    return this.http.post<any>(`${this.baseUrl}/rfp-upload`, n8nFormData).pipe(
      map(res => {
        const mockRfp: Proposal = {
          id: res.proposal_id,
          title: title as string,
          client: client as string,
          rfpTitle: title as string,
          companyName: client as string,
          status: 'draft',
          sections_done: 0,
          sections_total: 20,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        this.mockProposals.update(prev => [mockRfp, ...prev]);
        return { proposal_id: res.proposal_id, rfp: mockRfp };
      }),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-upload failed. Creating mock proposal.', err);
        const newId = 'prop-' + Math.random().toString(36).substring(2, 6);
        const mockRfp: Proposal = {
          id: newId,
          title: title as string,
          client: client as string,
          rfpTitle: title as string,
          companyName: client as string,
          status: 'draft',
          sections_done: 0,
          sections_total: 20,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        this.mockProposals.update(prev => [mockRfp, ...prev]);
        return of({ proposal_id: newId, rfp: mockRfp }).pipe(delay(800));
      })
    );
  }

  update(id: string, payload: any): Observable<{ rfp: Proposal }> {
    return this.http.post<any>(`${this.baseUrl}/proposal-section-save`, { proposal_id: id, ...payload }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-section-save failed. Fallback to mock update.', err);
        let updated: Proposal | null = null;
        this.mockProposals.update(current => 
          current.map(p => {
            if (p.id === id) {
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
        return throwError(() => err);
      })
    );
  }

  updateClarifications(id: string, payload: any): Observable<{ rfp: Proposal }> {
    return this.http.post<any>(`${this.baseUrl}/rfp-questions-answers`, { proposal_id: id, answers: payload.answers }).pipe(
      map(res => {
        const found = this.mockProposals().find(p => p.id === id);
        return { rfp: found || { id } as Proposal };
      }),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-questions-answers failed. Fallback to mock update.', err);
        let updated: Proposal | null = null;
        this.mockProposals.update(current =>
          current.map(p => {
            if (p.id === id) {
              updated = {
                ...p,
                answers: { ...(p.answers || {}), ...payload.answers },
                updated_at: new Date().toISOString(),
                executive_summary: (p.executive_summary || '') + ` (Clarifications updated)`
              };
              return updated!;
            }
            return p;
          })
        );
        if (updated) {
          return of({ rfp: updated }).pipe(delay(1000));
        }
        return throwError(() => err);
      })
    );
  }

  generate(id: string, config: any): Observable<{ job_id: string }> {
    return this.http.post<{ job_id: string }>(`${this.baseUrl}/proposal-generate`, {
      proposal_id: id,
      tone: config.tone,
      sections_enabled: config.sections_enabled,
      additional_context: config.additional_context || ''
    }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-generate failed. Fallback to mock generation.', err);
        this.mockProposals.update(current => 
          current.map(p => p.id === id ? { ...p, status: 'generating' } : p)
        );
        return of({ job_id: 'job-' + Math.random().toString(36).substring(2, 6) }).pipe(delay(400));
      })
    );
  }

  getStatus(id: string): Observable<{ sections: ProposalSection[] }> {
    return this.http.post<{ sections: ProposalSection[] }>(`${this.baseUrl}/proposal-sections-status`, { proposal_id: id }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-sections-status failed. Fallback to mock status.', err);
        const sections: ProposalSection[] = [
          { id: 'sec-1', proposal_id: id, name: 'Executive Summary', order: 1, status: 'done', content: 'Mock Executive Summary', confidence_score: 9 },
          { id: 'sec-2', proposal_id: id, name: 'Proposed Solution', order: 2, status: 'done', content: 'Mock Proposed Solution', confidence_score: 8 },
          { id: 'sec-3', proposal_id: id, name: 'Architecture Overview', order: 3, status: 'done', content: 'Mock Architecture Overview', confidence_score: 9 }
        ];
        return of({ sections }).pipe(delay(300));
      })
    );
  }

  delete(id: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/rfp-delete`, { proposal_id: id }).pipe(
      map(() => void 0),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-delete failed. Fallback to mock delete.', err);
        this.mockProposals.update(current => current.filter(p => p.id !== id));
        return of(void 0).pipe(delay(200));
      })
    );
  }

  normalizeAnalysis(ana: any): any {
    if (!ana) return ana;
    
    // 1. Ensure summary object exists
    if (!ana.summary || typeof ana.summary !== 'object') {
      ana.summary = {};
    }
    
    // 2. If summary properties are at root, copy them to summary
    const summaryKeys = ['client_name', 'project_title', 'deadline', 'budget', 'page_count', 'word_count'];
    summaryKeys.forEach(key => {
      if (ana[key] !== undefined && ana.summary[key] === undefined) {
        ana.summary[key] = ana[key];
      }
    });

    // 3. Check if the actual fields are nested inside summary
    const keysToMove = ['requirements', 'evaluation_criteria', 'health_score', 'red_flags'];
    keysToMove.forEach(key => {
      if (ana.summary[key] !== undefined && ana[key] === undefined) {
        ana[key] = ana.summary[key];
        delete ana.summary[key];
      }
    });

    // 4. Ensure evaluation_criteria is an array of { name, weight }
    if (ana.evaluation_criteria) {
      if (Array.isArray(ana.evaluation_criteria)) {
        ana.evaluation_criteria = ana.evaluation_criteria.map((item: any) => {
          if (item && typeof item === 'object') {
            return {
              name: item.name || item.criteria || 'Unnamed Criteria',
              weight: typeof item.weight === 'number' ? item.weight : parseInt(item.weight) || 0
            };
          }
          return { name: String(item), weight: 0 };
        });
      } else if (typeof ana.evaluation_criteria === 'object') {
        // Handle case where evaluation_criteria is an object: { "Technical": 40, "Commercial": 60 }
        ana.evaluation_criteria = Object.entries(ana.evaluation_criteria).map(([name, weight]) => ({
          name,
          weight: typeof weight === 'number' ? weight : parseInt(String(weight)) || 0
        }));
      } else {
        ana.evaluation_criteria = [];
      }
    } else {
      ana.evaluation_criteria = [];
    }

    // 5. Ensure health_score is robustly formed
    if (!ana.health_score) {
      ana.health_score = { total: 80, clarity: 80, completeness: 80, specificity: 80, feasibility: 80 };
    } else {
      const hs = ana.health_score;
      ana.health_score = {
        total: typeof hs.total === 'number' ? hs.total : parseInt(hs.total) || 80,
        clarity: typeof hs.clarity === 'number' ? hs.clarity : parseInt(hs.clarity) || 80,
        completeness: typeof hs.completeness === 'number' ? hs.completeness : parseInt(hs.completeness) || 80,
        specificity: typeof hs.specificity === 'number' ? hs.specificity : parseInt(hs.specificity) || 80,
        feasibility: typeof hs.feasibility === 'number' ? hs.feasibility : parseInt(hs.feasibility) || 80,
      };
    }

    // 6. Ensure requirements is an array of strings
    if (!ana.requirements) {
      ana.requirements = [];
    } else if (!Array.isArray(ana.requirements)) {
      if (typeof ana.requirements === 'string') {
        ana.requirements = [ana.requirements];
      } else {
        ana.requirements = [];
      }
    }

    // 7. Ensure red_flags is an array of strings
    if (!ana.red_flags) {
      ana.red_flags = [];
    } else if (!Array.isArray(ana.red_flags)) {
      if (typeof ana.red_flags === 'string') {
        ana.red_flags = [ana.red_flags];
      } else {
        ana.red_flags = [];
      }
    }

    return ana;
  }

  getAnalysis(id: string): Observable<ProposalAnalysis> {
    return this.http.post<any>(`${this.baseUrl}/rfp-status`, { proposal_id: id }).pipe(
      map(res => this.normalizeAnalysis(res.analysis)),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-status failed in getAnalysis. Fallback to mock analysis.', err);
        const ana = this.mockAnalysis[id] || {
          summary: { client_name: 'Apex Solutions', deadline: '2026-08-30', page_count: 5, word_count: 1400 },
          requirements: ['General requirement mapping context.'],
          evaluation_criteria: [{ name: 'Evaluation', weight: 100 }],
          health_score: { total: 90, clarity: 90, completeness: 90, specificity: 90, feasibility: 90 },
          red_flags: []
        };
        return of(ana).pipe(delay(300));
      })
    );
  }

  getQuestions(id: string): Observable<{ questions: Question[] }> {
    return this.http.post<{ questions: Question[] }>(`${this.baseUrl}/rfp-questions`, { proposal_id: id }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-questions failed. Fallback to mock questions.', err);
        const mockQuestions: Question[] = [
          { id: 'q1', question: "What is your company's relevant experience in this domain?", hint: "e.g. 10 years experience in similar projects", type: 'text' },
          { id: 'q2', question: "Do you have an existing relationship or past work with this client?", hint: "", type: 'yesno' },
          { id: 'q3', question: "What is your proposed implementation timeline for this project?", hint: "e.g. 12 weeks from kickoff", type: 'text' },
          { id: 'q4', question: "Which delivery model do you plan to propose?", hint: "", type: 'choice', options: ["Onsite", "Offshore", "Hybrid", "Managed Service"] },
          { id: 'q5', question: "Are there any specific certifications or compliance standards you hold?", hint: "e.g. ISO 27001", type: 'text' }
        ];
        return of({ questions: mockQuestions }).pipe(delay(1000));
      })
    );
  }

  submitAnswers(id: string, answers: { question_id: string; answer: string | null }[]): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.baseUrl}/rfp-questions-answers`, { proposal_id: id, answers }).pipe(
      map(res => ({ success: true })),
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n rfp-questions-answers failed. Fallback to mock success status.', err);
        return of({ success: true }).pipe(delay(500));
      })
    );
  }
}

export interface Question {
  id: string;
  question: string;
  hint: string;
  type: 'text' | 'choice' | 'yesno';
  options?: string[];
}

export default ProposalsService;
