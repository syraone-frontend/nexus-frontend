import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">403</h1>
        <p className="text-gray-600 mb-6">You don't have permission to access this page.</p>
        <Link to="/dashboard"><Button>Go to Dashboard</Button></Link>
      </div>
    </div>
  );
}
