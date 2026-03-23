import { ComplianceDashboard } from '@/features/compliance/components/ComplianceDashboard';

export const metadata = { title: 'Compliance Dashboard — NFX' };

export default function CompliancePage() {
  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-text-primary text-xl font-bold sm:text-2xl">Compliance Dashboard</h1>
        <p className="text-text-secondary mt-1 text-sm">
          Track employee policy reading progress and acknowledgement status.
        </p>
      </div>
      <ComplianceDashboard />
    </div>
  );
}
