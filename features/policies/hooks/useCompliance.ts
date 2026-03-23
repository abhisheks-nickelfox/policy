import { useQuery } from '@tanstack/react-query';
import { complianceKeys, fetchComplianceDashboard } from '../queries/complianceQueries';

export function useCompliance(documentId?: string) {
  return useQuery({
    queryKey: complianceKeys.dashboard(documentId),
    queryFn: () => fetchComplianceDashboard(documentId),
  });
}
