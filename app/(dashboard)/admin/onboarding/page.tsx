import { OnboardingDashboard } from '@/features/onboarding/components/OnboardingDashboard';

export const metadata = { title: 'New Employees — NFX' };

export default function OnboardingPage() {
  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-text-primary text-xl font-bold sm:text-2xl">New Employees</h1>
        <p className="text-text-secondary mt-1 text-sm">
          Track onboarding progress for employees who joined in the last 14 days.
        </p>
      </div>
      <OnboardingDashboard />
    </div>
  );
}
