import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api, { translateError } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import TemplateDownloadButton from './TemplateDownloadButton';

export default function ItemBankUpload() {
  const { t } = useTranslation('admin');
  const [file, setFile] = useState(null);
  const [bankName, setBankName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !bankName) return;

    setUploading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post(
        `/item-banks/upload?bank_name=${encodeURIComponent(bankName)}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      setResult(data);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.name.endsWith('.csv')) {
      setFile(droppedFile);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('itemBankUpload.title')} subtitle={t('itemBankUpload.subtitle')} glowColor="cyan" />

      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">{t('itemBankUpload.uploadCsv')}</CardTitle>
          <TemplateDownloadButton />
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bankName" className="text-[var(--text-muted)]">{t('itemBankUpload.fields.bankNameLabel')}</Label>
              <Input
                id="bankName"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder={t('itemBankUpload.fields.bankNamePlaceholder')}
                required
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[var(--text-muted)]">{t('itemBankUpload.fields.csvFileLabel')}</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-200 ${
                  dragOver
                    ? 'border-cyan-400/50 bg-cyan-400/5'
                    : 'border-[var(--divider)] hover:border-[var(--divider-strong)]'
                }`}
                onClick={() => document.getElementById('fileInput').click()}
              >
                {file ? (
                  <p className="text-sm text-[var(--text-secondary)]">
                    {t('itemBankUpload.dropzone.selectedFile', { name: file.name, size: (file.size / 1024).toFixed(1) })}
                  </p>
                ) : (
                  <div>
                    <p className="text-sm text-[var(--text-faint)]">
                      {t('itemBankUpload.dropzone.dropOrBrowse')}
                    </p>
                    <p className="text-xs text-[var(--text-mute2)] mt-1">
                      {t('itemBankUpload.dropzone.csvOnly')}
                    </p>
                  </div>
                )}
                <input
                  id="fileInput"
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files[0])}
                />
              </div>
            </div>

            <Button type="submit" disabled={uploading || !file || !bankName} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
              {uploading ? t('itemBankUpload.actions.uploading') : t('itemBankUpload.actions.upload')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400">
          {t('itemBankUpload.errors.errorLabel', { message: typeof error === 'string' ? error : JSON.stringify(error) })}
        </div>
      )}

      {result && (
        <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in">
          {t('itemBankUpload.result.success', { count: result.valid_items })}
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-transparent border-[var(--divider)] hover:border-[var(--divider)] transition-all duration-200">
            <CardContent className="pt-6">
              <p className="text-sm text-[var(--text-faint)]">{t('itemBankUpload.result.totalItems')}</p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">{result.total_items}</p>
            </CardContent>
          </Card>
          <Card className="bg-transparent border-[var(--divider)] hover:border-[var(--divider)] transition-all duration-200">
            <CardContent className="pt-6">
              <p className="text-sm text-[var(--text-faint)]">{t('itemBankUpload.result.validItems')}</p>
              <p className="text-2xl font-bold text-emerald-400">
                {result.valid_items}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-transparent border-[var(--divider)] hover:border-[var(--divider)] transition-all duration-200">
            <CardContent className="pt-6">
              <p className="text-sm text-[var(--text-faint)]">{t('itemBankUpload.result.rejected')}</p>
              <p className="text-2xl font-bold text-rose-400">
                {result.rejected_items}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-transparent border-[var(--divider)] hover:border-[var(--divider)] transition-all duration-200">
            <CardContent className="pt-6">
              <p className="text-sm text-[var(--text-faint)]">{t('itemBankUpload.result.difFlagged')}</p>
              <p className="text-2xl font-bold text-amber-400">
                {result.dif_flagged_items}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {result?.errors?.length > 0 && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader>
            <CardTitle className="text-rose-400">{t('itemBankUpload.errors.errorsTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm text-rose-400">
              {result.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {result?.warnings?.length > 0 && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader>
            <CardTitle className="text-amber-400">
              {t('itemBankUpload.result.warningsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm text-amber-400">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
