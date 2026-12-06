import { AdminApp } from './admin/AdminApp';

export function SuperAdminDashboard({ adminSession, onSignOut }: { adminSession: unknown; onSignOut: () => void }) {
  return <AdminApp adminSession={adminSession} onSignOut={onSignOut} />;
}

export default SuperAdminDashboard;
