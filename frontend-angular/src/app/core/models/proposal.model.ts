export interface ProposalQuestion {
  id: string;
  question: string;
}

export type ClarificationQuestion = ProposalQuestion;
export type ProposalSummary = any;

export interface Proposal {
  id: string;
  title?: string;
  client?: string;
  
  // Legacy / UI mapping properties
  rfpTitle?: string;
  companyName?: string;
  subject?: string;
  businessNeeds?: string;
  priorities?: Record<string, number>;
  questions?: ClarificationQuestion[];
  answers?: Record<string, string>;
  executive_summary?: string;
  why_us?: string;
  case_studies?: string;
  about_us?: string;
  understanding_of_requirements?: string;
  proposed_solution?: string;
  architecture_overview?: string;
  architecture_diagram_mermaid?: string;
  scope_of_work?: string;
  project_plan_and_timeline?: string;
  team_structure?: string;
  deliverables?: string;
  client_responsibilities?: string;
  investment_summary?: string;
  assumptions_and_dependencies?: string;
  risk_register?: string;
  governance_and_reporting?: string;
  terms_and_conditions?: string;
  appendix?: string;

  status?: 'draft' | 'generating' | 'ready' | 'exported';
  sections_done?: number;
  sections_total?: number;
  cloud_estimate?: any;
  created_at: string;
  updated_at: string;
}

export interface ProposalAnalysis {
  summary: {
    client_name: string;
    deadline: string;
    budget?: string;
    page_count: number;
    word_count: number;
  };
  requirements: string[];
  evaluation_criteria: { name: string; weight: number }[];
  health_score: { 
    total: number; 
    clarity: number; 
    completeness: number; 
    specificity: number; 
    feasibility: number; 
  };
  red_flags: string[];
}
