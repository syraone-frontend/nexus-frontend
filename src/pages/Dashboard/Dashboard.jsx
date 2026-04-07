import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Welcome, {user?.full_name}</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle>Role</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold capitalize">{user?.role}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Status</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-green-600">Active</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Platform</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-gray-500">Nexus Assessment v0.1.0</p></CardContent>
        </Card>
      </div>
    </div>
  );
}
