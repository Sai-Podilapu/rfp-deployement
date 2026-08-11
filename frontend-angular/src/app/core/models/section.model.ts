import { Proposal } from './proposal.model';

export interface ProposalSection {
  id: string;
  proposal_id: string;
  name: string;
  order: number;
  status: 'waiting' | 'generating' | 'done' | 'edited' | 'error';
  content: string;
  confidence_score: number;
}

export interface SectionDefinition {
  num: string;
  title: string;
  key: keyof Proposal;
}
