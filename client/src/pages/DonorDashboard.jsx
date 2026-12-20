import { useAuth } from '../hooks/useAuth';
import { Card } from '../components/ui';

export default function DonorDashboard() {
  const { user } = useAuth();
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold">Donor dashboard</h1>
      <p className="mt-2 text-sm text-slate-600">Signed in as {user.name} ({user.orgName}). Listings arrive in the next batch.</p>
    </Card>
  );
}