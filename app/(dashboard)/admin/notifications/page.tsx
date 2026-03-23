import { NotificationsDashboard } from '@/features/notifications/components/NotificationsDashboard';

export const metadata = { title: 'Notifications — NFX' };

export default function NotificationsPage() {
  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-text-primary text-xl font-bold sm:text-2xl">Notifications</h1>
        <p className="text-text-secondary mt-1 text-sm">
          View sent reminders, escalations, and new policy alerts.
        </p>
      </div>
      <NotificationsDashboard />
    </div>
  );
}
