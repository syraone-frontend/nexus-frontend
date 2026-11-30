import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api, { translateError } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import TemplateDownloadButton from './TemplateDownloadButton';
import * as sy from '../common/syStyles';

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

      <Card className={sy.CARD}>
        <CardHeader>
          <CardTitle className={sy.CARD_TITLE}>{t('itemBankUpload.uploadCsv')}</CardTitle>
          <TemplateDownloadButton />
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bankName" className={sy.LABEL}>{t('itemBankUpload.fields.bankNameLabel')}</Label>
              <Input
                id="bankName"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder={t('itemBankUpload.fields.bankNamePlaceholder')}
                required
                className={sy.INPUT_UI}
              />
            </div>

            <div className="space-y-2">
              <Label className={sy.LABEL}>{t('itemBankUpload.fields.csvFileLabel')}</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border-[1.5px] border-dashed rounded-[22px] p-8 text-center cursor-pointer transition-colors duration-200 ${
                  dragOver
                    ? 'border-[color:var(--sy-text)] bg-[var(--sy-glass-2)]'
                    : 'border-[color:var(--sy-line-2)] bg-[var(--sy-well)] hover:border-[color:var(--sy-text)]'
                }`}
                onClick={() => document.getElementById('fileInput').click()}
              >
                {file ? (
                  <p className="text-sm font-semibold text-[var(--sy-text)]">
                    {t('itemBankUpload.dropzone.selectedFile', { name: file.name, size: (file.size / 1024).toFixed(1) })}
                  </p>
                ) : (
                  <div>
                    <p className="text-sm font-semibold text-[var(--sy-text)]">
                      {t('itemBankUpload.dropzone.dropOrBrowse')}
                    </p>
                    <p className={`${sy.HINT} mt-1`}>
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

            <Button type="submit" disabled={uploading || !file || !bankName} className={sy.BTN_INK}>
              {uploading ? t('itemBankUpload.actions.uploading') : t('itemBankUpload.actions.upload')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className={sy.BANNER_ERR}>
          {t('itemBankUpload.errors.errorLabel', { message: typeof error === 'string' ? error : JSON.stringify(error) })}
        </div>
      )}

      {result && (
        <div className={`${sy.BANNER_OK} animate-fade-in`}>
          {t('itemBankUpload.result.success', { count: result.valid_items })}
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className={sy.CARD}>
            <CardContent className="pt-6">
              <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('itemBankUpload.result.totalItems')}</p>
              <p className={`${sy.STAT_VALUE} mt-1`}>{result.total_items}</p>
            </CardContent>
          </Card>
          <Card className={sy.CARD}>
            <CardContent className="pt-6">
              <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('itemBankUpload.result.validItems')}</p>
              <p className={`${sy.STAT_VALUE} mt-1 ${sy.TEXT_OK}`}>
                {result.valid_items}
              </p>
            </CardContent>
          </Card>
          <Card className={sy.CARD}>
            <CardContent className="pt-6">
              <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('itemBankUpload.result.rejected')}</p>
              <p className={`${sy.STAT_VALUE} mt-1 ${sy.TEXT_ERR}`}>
                {result.rejected_items}
              </p>
            </CardContent>
          </Card>
          <Card className={sy.CARD}>
            <CardContent className="pt-6">
              <p className="text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('itemBankUpload.result.difFlagged')}</p>
              <p className={`${sy.STAT_VALUE} mt-1 ${sy.TEXT_WARN}`}>
                {result.dif_flagged_items}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {result?.errors?.length > 0 && (
        <Card className={sy.CARD}>
          <CardHeader>
            <CardTitle className={`${sy.CARD_TITLE} ${sy.TEXT_ERR}`}>{t('itemBankUpload.errors.errorsTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className={`space-y-1 text-sm ${sy.TEXT_ERR}`}>
              {result.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {result?.warnings?.length > 0 && (
        <Card className={sy.CARD}>
          <CardHeader>
            <CardTitle className={sy.CARD_TITLE}>
              {t('itemBankUpload.result.warningsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className={`space-y-1 text-sm ${sy.TEXT_WARN}`}>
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
