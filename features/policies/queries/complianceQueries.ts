export const complianceKeys = {
  all: ['compliance'] as const,
  dashboard: (documentId?: string) =>
    [...complianceKeys.all, 'dashboard', documentId ?? 'all'] as const,
};

export interface ComplianceRow {
  user_id: string;
  email: string;
  display_name: string;
  document_id: string;
  document_name: string;
  completion_status: 'not_started' | 'in_progress' | 'completed';
  progress_percentage: number;
  duration_seconds: number | null;
  scroll_depth: number | null;
  pages_viewed: number | null;
  total_pages: number | null;
  acknowledged_at: string | null;
  deadline_at: string | null;
}

export interface ComplianceSummary {
  total: number;
  completed: number;
  in_progress: number;
  not_started: number;
  overdue: number;
}

export interface ComplianceResponse {
  summary: ComplianceSummary;
  rows: ComplianceRow[];
}

export async function fetchComplianceDashboard(documentId?: string): Promise<ComplianceResponse> {
  const url = documentId
    ? `/api/admin/compliance?documentId=${documentId}`
    : '/api/admin/compliance';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch compliance data');
  return res.json();
}
