import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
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
import api, { translateError } from '@/lib/http';
import { listItemBanks } from '@/api/itemBanks';
import PageHeader from '@/components/common/PageHeader';
import { Link } from 'react-router-dom';

const ALL_DOMAINS = [
  { id: 'D1', labelKey: 'formBuilder.domains.d1', enabled: true },
  { id: 'D2', labelKey: 'formBuilder.domains.d2', enabled: true },
  { id: 'D3', labelKey: 'formBuilder.domains.d3', enabled: false, noteKey: 'formBuilder.domainNote.phase2' },
  { id: 'D4', labelKey: 'formBuilder.domains.d4', enabled: true },
  { id: 'D5', labelKey: 'formBuilder.domains.d5', enabled: false, noteKey: 'formBuilder.domainNote.phase2' },
];

const JOB_LEVELS = [
  { value: 'all_levels', labelKey: 'formBuilder.jobLevels.all_levels' },
  { value: 'professional_plus', labelKey: 'formBuilder.jobLevels.professional_plus' },
  { value: 'manager_plus', labelKey: 'formBuilder.jobLevels.manager_plus' },
  { value: 'senior_plus', labelKey: 'formBuilder.jobLevels.senior_plus' },
];

export default function FormBuilder() {
  const { t } = useTranslation('admin');
  const [banks, setBanks] = useState([]);
  const [selectedBank, setSelectedBank] = useState('');
  const [formName, setFormName] = useState('');
  const [targetDomains, setTargetDomains] = useState([]);
  const [jobLevel, setJobLevel] = useState('all_levels');
  const [assembling, setAssembling] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    listItemBanks().then(setBanks).catch(() => setBanks([]));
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
        // Bank ids are UUIDs: Number() made them NaN, sent as null (422).
        bank_id: selectedBank,
        target_domains: targetDomains,
        target_job_level: jobLevel,
      });
      setResult(data);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setAssembling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('formBuilder.title')} subtitle={t('formBuilder.subtitle')} glowColor="emerald" />

      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">{t('formBuilder.assembleHeading')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAssemble} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="formName" className="text-[var(--text-muted)]">{t('formBuilder.fields.formNameLabel')}</Label>
              <Input
                id="formName"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={t('formBuilder.fields.formNamePlaceholder')}
                required
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[var(--text-muted)]">{t('formBuilder.fields.itemBankLabel')}</Label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className="w-full max-w-md bg-transparent border-[var(--divider)]">
                  <SelectValue placeholder={t('formBuilder.fields.itemBankPlaceholder')}>
                    {(value) => banks.find((b) => String(b.id) === value)?.name
                      ?? t('formBuilder.fields.itemBankPlaceholder')}
                  </SelectValue>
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
              <Label className="text-[var(--text-muted)]">{t('formBuilder.fields.targetDomainsLabel')}</Label>
              <div className="flex flex-wrap gap-3">
                {ALL_DOMAINS.map((d) => (
                  <label
                    key={d.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-all duration-200 ${
                      d.enabled
                        ? 'cursor-pointer hover:bg-transparent'
                        : 'opacity-40 cursor-not-allowed'
                    } ${
                      targetDomains.includes(d.id)
                        ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-400'
                        : 'border-[var(--divider)] text-[var(--text-muted)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={targetDomains.includes(d.id)}
                      disabled={!d.enabled}
                      onChange={() => d.enabled && toggleDomain(d.id)}
                      className="rounded accent-cyan-400"
                    />
                    <span>{t(d.labelKey)}</span>
                    {d.noteKey && (
                      <Badge variant="outline" className="text-xs ml-1 border-[var(--divider)] text-[var(--text-faint)]">
                        {t(d.noteKey)}
                      </Badge>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[var(--text-muted)]">{t('formBuilder.fields.jobLevelLabel')}</Label>
              <Select value={jobLevel} onValueChange={setJobLevel}>
                <SelectTrigger className="w-full max-w-md bg-transparent border-[var(--divider)]">
                  <SelectValue>
                    {(value) => t(JOB_LEVELS.find((l) => l.value === value)?.labelKey ?? '', { defaultValue: value })}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {JOB_LEVELS.map((level) => (
                    <SelectItem key={level.value} value={level.value}>
                      {t(level.labelKey)}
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
              {assembling ? t('formBuilder.actions.assembling') : t('formBuilder.actions.assemble')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400">
          {t('formBuilder.result.errorPrefix', { message: typeof error === 'string' ? error : JSON.stringify(error) })}
        </div>
      )}

      {result && (
        <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in">
          {t('formBuilder.result.success', { id: result.id, count: result.item_count || 0 })}{' '}
          <Link to={`/admin/forms/${result.id}`} className="underline" data-testid="form-builder-preview-link">
            {t('w3Feed.formPreview.previewLink')}
          </Link>
        </div>
      )}

      {result && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader>
            <CardTitle className="text-emerald-400">
              {t('formBuilder.result.detailsHeading')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-[var(--text-faint)]">{t('formBuilder.result.formId')}</p>
                <p className="font-mono font-medium text-[var(--text-primary)]">{result.id}</p>
              </div>
              <div>
                <p className="text-sm text-[var(--text-faint)]">{t('formBuilder.result.name')}</p>
                <p className="font-medium text-[var(--text-primary)]">{result.name}</p>
              </div>
              {result.counterbalance_condition != null && (
                <div>
                  <p className="text-sm text-[var(--text-faint)]">
                    {t('formBuilder.result.counterbalanceCondition')}
                  </p>
                  <Badge>{result.counterbalance_condition}</Badge>
                </div>
              )}
              {result.item_count != null && (
                <div>
                  <p className="text-sm text-[var(--text-faint)]">{t('formBuilder.result.itemCount')}</p>
                  <p className="text-xl font-bold text-[var(--text-primary)]">{result.item_count}</p>
                </div>
              )}
            </div>

            {result.module_order && (
              <div>
                <p className="text-sm text-[var(--text-faint)] mb-2">{t('formBuilder.result.moduleOrder')}</p>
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
                <p className="text-sm text-[var(--text-faint)] mb-2">{t('formBuilder.result.domainsLabel')}</p>
                <div className="flex gap-2">
                  {result.domains.map((d) => (
                    <Badge key={d} variant="outline" className="border-[var(--divider)] text-[var(--text-muted)]">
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
