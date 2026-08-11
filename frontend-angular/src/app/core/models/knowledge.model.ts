export interface KnowledgeDocument {
  id: string;
  filename?: string;
  name?: string;
  type?: 'past_proposal' | 'company_profile' | 'case_study' | 'technical_doc' | 'other';
  pages?: number;
  size?: number;
  uploaded_at?: string;
  uploadedAt?: string;
  status?: 'processing' | 'indexed' | 'failed';
}
