import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#EDF1F4]">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-[#2C3E50] mb-4">403</h1>
        <p className="text-[#9DAEBB] mb-6">You don't have permission to access this page.</p>
        <Link to="/dashboard"><Button className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">Go to Dashboard</Button></Link>
      </div>
    </div>
  );
}
