import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';

const ALL_DOMAINS = [
  { id: 'D1', label: 'D1 - Cognitive', enabled: true },
  { id: 'D2', label: 'D2 - Personality', enabled: true },
  { id: 'D3', label: 'D3 - Interview', enabled: false, note: 'Phase 2' },
  { id: 'D4', label: 'D4 - Situational', enabled: true },
  { id: 'D5', label: 'D5 - Assessment Centre', enabled: false, note: 'Phase 2' },
];

const JOB_LEVELS = [
  { value: 'all_levels', label: 'All Levels' },
  { value: 'professional_plus', label: 'Professional+' },
  { value: 'manager_plus', label: 'Manager+' },
  { value: 'senior_plus', label: 'Senior+' },
];

export default function FormBuilder() {
  const [banks, setBanks] = useState([]);
  const [selectedBank, setSelectedBank] = useState('');
  const [formName, setFormName] = useState('');
  const [targetDomains, setTargetDomains] = useState([]);
  const [jobLevel, setJobLevel] = useState('all_levels');
  const [assembling, setAssembling] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/item-banks').then(({ data }) => setBanks(data));
  }, []);

  const toggleDomain = (domainId) => {
    setTargetDomains((prev) =>
      prev.includes(domainId)
        ? prev.filter((d) => d !== domainId)
        : [...prev, domainId]
    );
  };

  const handleAssemble = async (e) => {
    e.preventDefault();
    if (!selectedBank || !formName || targetDomains.length === 0) return;

    setAssembling(true);
    setError(null);
    setResult(null);

    try {
      const { data } = await api.post('/forms', {
        name: formName,
        bank_id: Number(selectedBank),
        target_domains: targetDomains,
        target_job_level: jobLevel,
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Form assembly failed');
    } finally {
      setAssembling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Form Builder" subtitle="Assemble assessment forms from item banks." glowColor="emerald" />

      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader>
          <CardTitle className="text-white">Assemble New Form</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAssemble} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="formName" className="text-white/50">Form Name</Label>
              <Input
                id="formName"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Senior Manager Assessment Q2 2026"
                required
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white/50">Item Bank</Label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className="w-full max-w-md bg-white/[0.04] border-white/[0.08]">
                  <SelectValue placeholder="Select an item bank" />
                </SelectTrigger>
                <SelectContent>
                  {banks.map((bank) => (
                    <SelectItem key={bank.id} value={String(bank.id)}>
                      {bank.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-white/50">Target Domains</Label>
              <div className="flex flex-wrap gap-3">
                {ALL_DOMAINS.map((d) => (
                  <label
                    key={d.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-all duration-200 ${
                      d.enabled
                        ? 'cursor-pointer hover:bg-white/[0.04]'
                        : 'opacity-40 cursor-not-allowed'
                    } ${
                      targetDomains.includes(d.id)
                        ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-400'
                        : 'border-white/[0.08] text-white/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={targetDomains.includes(d.id)}
                      disabled={!d.enabled}
                      onChange={() => d.enabled && toggleDomain(d.id)}
                      className="rounded accent-cyan-400"
                    />
                    <span>{d.label}</span>
                    {d.note && (
                      <Badge variant="outline" className="text-xs ml-1 border-white/[0.1] text-white/30">
                        {d.note}
                      </Badge>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-white/50">Job Level</Label>
              <Select value={jobLevel} onValueChange={setJobLevel}>
                <SelectTrigger className="w-full max-w-md bg-white/[0.04] border-white/[0.08]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_LEVELS.map((level) => (
                    <SelectItem key={level.value} value={level.value}>
                      {level.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              disabled={
                assembling ||
                !selectedBank ||
                !formName ||
                targetDomains.length === 0
              }
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {assembling ? 'Assembling...' : 'Assemble Form'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400">
          Error: {typeof error === 'string' ? error : JSON.stringify(error)}
        </div>
      )}

      {result && (
        <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in">
          Form assembled successfully — ID: {result.id}, {result.item_count || 0} items included.
        </div>
      )}

      {result && (
        <Card className="bg-white/[0.03] border-white/[0.06]">
          <CardHeader>
            <CardTitle className="text-emerald-400">
              Form Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-white/40">Form ID</p>
                <p className="font-mono font-medium text-white">{result.id}</p>
              </div>
              <div>
                <p className="text-sm text-white/40">Name</p>
                <p className="font-medium text-white">{result.name}</p>
              </div>
              {result.counterbalance_condition != null && (
                <div>
                  <p className="text-sm text-white/40">
                    Counterbalance Condition
                  </p>
                  <Badge>{result.counterbalance_condition}</Badge>
                </div>
              )}
              {result.item_count != null && (
                <div>
                  <p className="text-sm text-white/40">Item Count</p>
                  <p className="text-xl font-bold text-white">{result.item_count}</p>
                </div>
              )}
            </div>

            {result.module_order && (
              <div>
                <p className="text-sm text-white/40 mb-2">Module Order</p>
                <div className="flex gap-2 flex-wrap">
                  {result.module_order.map((mod, i) => (
                    <Badge key={i} variant="secondary">
                      {i + 1}. {mod}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {result.domains && (
              <div>
                <p className="text-sm text-white/40 mb-2">Domains</p>
                <div className="flex gap-2">
                  {result.domains.map((d) => (
                    <Badge key={d} variant="outline" className="border-white/[0.1] text-white/60">
                      {d}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
