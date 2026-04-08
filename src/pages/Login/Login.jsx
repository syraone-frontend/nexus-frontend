import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch {
      // error is set in store
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0f1a] relative overflow-hidden">
      {/* Background glow — warm gold backlight */}
      <div className="absolute inset-0">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-[#d4a853]/8 rounded-full blur-[160px]" />
        <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[300px] h-[300px] bg-[#d4a853]/5 rounded-full blur-[120px]" />
      </div>

      {/* Login card */}
      <div className="relative z-10 w-full max-w-sm mx-4">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-[800] text-[#d4a853] tracking-[6px]">NEXUS</h1>
          <p className="text-xs text-slate-400 mt-2 uppercase tracking-[2px]">Enterprise Assessment Platform</p>
          {/* Gold divider */}
          <div className="mt-4 mx-auto w-16 h-px bg-[#d4a853]/40" />
        </div>

        {/* Form */}
        <div className="bg-[#111827] border border-white/[0.10] rounded-lg p-6 shadow-2xl shadow-black/30">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 text-xs text-rose-400 bg-rose-400/10 rounded-lg border border-rose-400/20">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs text-slate-400 uppercase tracking-wider">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@nexus.com"
                required
                className="bg-[#0f172a] border-white/[0.10] text-white placeholder:text-white/20 focus:border-[#d4a853] focus:ring-[#d4a853]/20 h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs text-slate-400 uppercase tracking-wider">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="bg-[#0f172a] border-white/[0.10] text-white placeholder:text-white/20 focus:border-[#d4a853] focus:ring-[#d4a853]/20 h-11"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11 bg-[#d4a853] hover:bg-[#e0b85e] text-[#0a0f1a] font-bold transition-all duration-300"
              disabled={isLoading}
            >
              {isLoading ? 'Authenticating...' : 'Sign In'}
            </Button>
          </form>
        </div>

        <p className="text-center text-[10px] text-slate-500 mt-6">
          Governed Assessment Platform v0.1.0
        </p>
      </div>
    </div>
  );
}
