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

      <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
        <CardHeader>
          <CardTitle className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('formBuilder.assembleHeading')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAssemble} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="formName" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.fields.formNameLabel')}</Label>
              <Input
                id="formName"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={t('formBuilder.fields.formNamePlaceholder')}
                required
                className="min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text placeholder:text-sy-faint focus-visible:border-sy-text focus-visible:ring-0"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.fields.itemBankLabel')}</Label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className="w-full max-w-md min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text focus-visible:border-sy-text focus-visible:ring-0">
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
              <Label className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.fields.targetDomainsLabel')}</Label>
              <div className="flex flex-wrap gap-3">
                {ALL_DOMAINS.map((d) => (
                  <label
                    key={d.id}
                    className={`flex min-h-[30px] pointer-coarse:h-11 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] rtl:text-[13.5px] font-semibold transition-colors duration-200 ${
                      d.enabled
                        ? 'cursor-pointer hover:bg-sy-glass-2'
                        : 'opacity-45 cursor-not-allowed'
                    } ${
                      targetDomains.includes(d.id)
                        ? 'border-transparent bg-sy-ink text-sy-on-ink hover:bg-sy-ink'
                        : 'border-sy-line-2 bg-sy-glass-2 text-sy-text'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={targetDomains.includes(d.id)}
                      disabled={!d.enabled}
                      onChange={() => d.enabled && toggleDomain(d.id)}
                      className="size-4 rounded-[5px] accent-[var(--sy-on-ink)]"
                    />
                    <span>{t(d.labelKey)}</span>
                    {d.noteKey && (
                      <Badge variant="outline" className="ms-1 rounded-full border-current/30 text-[11px] rtl:text-[12.5px] font-bold text-current opacity-75">
                        {t(d.noteKey)}
                      </Badge>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.fields.jobLevelLabel')}</Label>
              <Select value={jobLevel} onValueChange={setJobLevel}>
                <SelectTrigger className="w-full max-w-md min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text focus-visible:border-sy-text focus-visible:ring-0">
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
              className="h-[42px] pointer-coarse:h-11 rounded-full bg-sy-ink px-5 text-[13.5px] font-semibold text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-92"
            >
              {assembling ? t('formBuilder.actions.assembling') : t('formBuilder.actions.assemble')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-[16px] border border-[color-mix(in_srgb,var(--sy-tomato)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-4 py-3 text-[13.5px] text-sy-bad">
          {t('formBuilder.result.errorPrefix', { message: typeof error === 'string' ? error : JSON.stringify(error) })}
        </div>
      )}

      {result && (
        <div className="rounded-[16px] border border-[color-mix(in_srgb,var(--sy-good)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_10%,transparent)] px-4 py-3 text-[13.5px] text-sy-good animate-fade-in">
          {t('formBuilder.result.success', { id: result.id, count: result.item_count || 0 })}{' '}
          <Link to={`/admin/forms/${result.id}`} className="font-semibold underline underline-offset-2" data-testid="form-builder-preview-link">
            {t('w3Feed.formPreview.previewLink')}
          </Link>
        </div>
      )}

      {result && (
        <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
          <CardHeader>
            <CardTitle className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">
              {t('formBuilder.result.detailsHeading')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.result.formId')}</p>
                <p className="font-semibold tabular-nums text-sy-text">{result.id}</p>
              </div>
              <div>
                <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.result.name')}</p>
                <p className="font-semibold text-sy-text">{result.name}</p>
              </div>
              {result.counterbalance_condition != null && (
                <div>
                  <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">
                    {t('formBuilder.result.counterbalanceCondition')}
                  </p>
                  <Badge>{result.counterbalance_condition}</Badge>
                </div>
              )}
              {result.item_count != null && (
                <div>
                  <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.result.itemCount')}</p>
                  <p className="text-[21px] font-bold tracking-[-0.02em] tabular-nums text-sy-text">{result.item_count}</p>
                </div>
              )}
            </div>

            {result.module_order && (
              <div>
                <p className="mb-2 text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.result.moduleOrder')}</p>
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
                <p className="mb-2 text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('formBuilder.result.domainsLabel')}</p>
                <div className="flex gap-2">
                  {result.domains.map((d) => (
                    <Badge key={d} variant="outline" className="rounded-full border-sy-line-2 text-sy-muted">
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
