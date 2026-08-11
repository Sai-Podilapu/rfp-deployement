import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError, of, delay, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProposalSection } from '../models/section.model';

@Injectable({
  providedIn: 'root'
})
export class SectionsService {
  private http = inject(HttpClient);
  private baseUrl = environment.n8nBaseUrl;

  private mockSections: Record<string, ProposalSection[]> = {
    'prop-1': [
      {
        id: 'sec-1',
        proposal_id: 'prop-1',
        name: 'Executive Summary',
        order: 1,
        status: 'done',
        content: 'Our cloud migration project implements hybrid networks with AWS and Azure to ensure accounting ledgers are highly available. Direct connect tunnels guarantee sub-millisecond sync.',
        confidence_score: 95
      },
      {
        id: 'sec-2',
        proposal_id: 'prop-1',
        name: 'Why Intertec Systems',
        order: 2,
        status: 'done',
        content: 'Intertec Systems is a pioneer in digital transformation. We hold AWS Gold partner status and Azure expert accreditation, backed by 30+ enterprise migrations.',
        confidence_score: 98
      },
      {
        id: 'sec-3',
        proposal_id: 'prop-1',
        name: 'Proposed Solution',
        order: 3,
        status: 'done',
        content: 'We propose setting up AWS VPC private links connecting with Azure VNets. Redundant routing is enabled at both regions to allow instant recovery.',
        confidence_score: 91
      },
      {
        id: 'sec-4',
        proposal_id: 'prop-1',
        name: 'Architecture Diagram',
        order: 4,
        status: 'done',
        content: 'flowchart TD\n  Local[Local Server] -->|Direct Connect| AWS[AWS Private VPC]\n  Local -->|ExpressRoute| Azure[Azure VNet]',
        confidence_score: 96
      }
    ]
  };

  private initMockSections(proposalId: string) {
    if (this.mockSections[proposalId]) return;
    this.mockSections[proposalId] = [
      { id: 'sec-1', proposal_id: proposalId, name: 'Executive Summary', order: 1, status: 'done', content: 'Our cloud migration project implements hybrid networks with AWS and Azure to ensure accounting ledgers are highly available. Direct connect tunnels guarantee sub-millisecond sync.', confidence_score: 9 },
      { id: 'sec-2', proposal_id: proposalId, name: 'Why Intertec Systems', order: 2, status: 'done', content: 'Intertec Systems is a pioneer in digital transformation. We hold AWS Gold partner status and Azure expert accreditation, backed by 30+ enterprise migrations.', confidence_score: 10 },
      { id: 'sec-3', proposal_id: proposalId, name: 'Case Studies', order: 3, status: 'done', content: 'Case Study A: Migration of ledger services for global banking client. Case Study B: Multi-cloud high availability system for healthcare provider.', confidence_score: 8 },
      { id: 'sec-4', proposal_id: proposalId, name: 'Company Profile', order: 4, status: 'done', content: 'Intertec Systems was established in 1998, operating across UAE, Saudi Arabia, and India, serving 500+ corporate clients.', confidence_score: 9 },
      { id: 'sec-5', proposal_id: proposalId, name: 'Understanding of Requirements', order: 5, status: 'generating', content: '', confidence_score: 0 },
      { id: 'sec-6', proposal_id: proposalId, name: 'Proposed Solution', order: 6, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-7', proposal_id: proposalId, name: 'Architecture Overview', order: 7, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-8', proposal_id: proposalId, name: 'Architecture Diagram', order: 8, status: 'waiting', content: 'flowchart TD\n  Local[Local Server] -->|Direct Connect| AWS[AWS Private VPC]\n  Local -->|ExpressRoute| Azure[Azure VNet]', confidence_score: 0 },
      { id: 'sec-9', proposal_id: proposalId, name: 'Scope of Work', order: 9, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-10', proposal_id: proposalId, name: 'Project Plan and Timeline', order: 10, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-11', proposal_id: proposalId, name: 'Team Structure', order: 11, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-12', proposal_id: proposalId, name: 'Deliverables', order: 12, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-13', proposal_id: proposalId, name: 'Client Responsibility', order: 13, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-14', proposal_id: proposalId, name: 'Investment Summary', order: 14, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-15', proposal_id: proposalId, name: 'Assumptions and Dependencies', order: 15, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-16', proposal_id: proposalId, name: 'Risk Register', order: 16, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-17', proposal_id: proposalId, name: 'Governance and Reporting', order: 17, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-18', proposal_id: proposalId, name: 'Terms and Conditions', order: 18, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-19', proposal_id: proposalId, name: 'Appendix', order: 19, status: 'waiting', content: '', confidence_score: 0 },
      { id: 'sec-20', proposal_id: proposalId, name: 'Clarification Questions', order: 20, status: 'waiting', content: '', confidence_score: 0 }
    ];
  }

  getAll(proposalId: string): Observable<ProposalSection[]> {
    return this.http.post<any>(`${this.baseUrl}/proposal-sections-status`, { proposal_id: proposalId }).pipe(
      map(res => res.sections || res),
      catchError((err: HttpErrorResponse) => {
        console.warn(`n8n proposal-sections-status failed in getAll. Returning mock sections for ${proposalId}.`, err);
        this.initMockSections(proposalId);
        return of(this.mockSections[proposalId]).pipe(delay(400));
      })
    );
  }

  update(proposalId: string, sectionId: string, content: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/proposal-section-save`, { proposal_id: proposalId, section_id: sectionId, content }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-section-save failed in update. Saving to mock store.', err);
        this.initMockSections(proposalId);
        const list = this.mockSections[proposalId] || [];
        const matched = list.find(s => s.id === sectionId);
        if (matched) {
          matched.content = content;
          matched.status = 'edited';
        }
        return of(void 0).pipe(delay(200));
      })
    );
  }

  regenerate(proposalId: string, sectionId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/proposal-section-regenerate`, { proposal_id: proposalId, section_id: sectionId }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-section-regenerate failed. Simulating locally.', err);
        this.initMockSections(proposalId);
        const list = this.mockSections[proposalId] || [];
        const matched = list.find(s => s.id === sectionId);
        if (matched) {
          matched.content = matched.content + '\n\n[Regenerated content applied]';
          matched.status = 'done';
        }
        return of(void 0).pipe(delay(1200));
      })
    );
  }

  improve(proposalId: string, sectionId: string, instruction: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/proposal-section-improve`, { proposal_id: proposalId, section_id: sectionId, instruction }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-section-improve failed. Simulating locally.', err);
        this.initMockSections(proposalId);
        const list = this.mockSections[proposalId] || [];
        const matched = list.find(s => s.id === sectionId);
        if (matched) {
          matched.content = matched.content + `\n\n[Improved using instruction: "${instruction}"]`;
          matched.status = 'edited';
        }
        return of(void 0).pipe(delay(1000));
      })
    );
  }

  getStatus(proposalId: string): Observable<{ sections: ProposalSection[] }> {
    return this.http.post<any>(`${this.baseUrl}/proposal-sections-status`, { proposal_id: proposalId }).pipe(
      map(res => {
        if (Array.isArray(res)) {
          return { sections: res };
        }
        return res;
      }),
      catchError((err: HttpErrorResponse) => {
        console.warn(`n8n proposal-sections-status failed in getStatus. Simulating generation progress locally for ${proposalId}.`, err);
        this.initMockSections(proposalId);
        const list = this.mockSections[proposalId];
        
        // Find first generating section and finish it
        const activeGen = list.find(s => s.status === 'generating');
        if (activeGen) {
          activeGen.status = 'done';
          activeGen.content = `Here is the finished content for the ${activeGen.name} section of this proposal. Our technical team has compiled details addressing standard operating parameters, direct data sync methods, and SLAs.`;
          activeGen.confidence_score = Math.floor(Math.random() * 4) + 7; // 7 to 10
        }
        
        // Find the next waiting section and start generating it
        const nextWait = list.find(s => s.status === 'waiting');
        if (nextWait) {
          nextWait.status = 'generating';
        }

        return of({ sections: [...list] }).pipe(delay(300));
      })
    );
  }

  retryFailed(proposalId: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/proposal-retry-failed`, { proposal_id: proposalId }).pipe(
      catchError((err: HttpErrorResponse) => {
        console.warn('n8n proposal-retry-failed failed.', err);
        return of({ message: 'Mock retry triggered', count: 1 }).pipe(delay(500));
      })
    );
  }
}
export default SectionsService;
