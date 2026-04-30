import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';

const DOMAINS = ['D1', 'D2', 'D3', 'D4', 'D5'];
const BANK_STATES = ['production', 'pilot', 'research'];
const USE_STATUSES = ['active', 'retired', 'new'];
const PAGE_SIZE = 25;

const stateBadgeVariant = (state) => {
  switch (state) {
    case 'production':
      return 'default';
    case 'pilot':
      return 'secondary';
    case 'research':
      return 'outline';
    default:
      return 'outline';
  }
};

export default function ItemExplorer() {
  const { t } = useTranslation('admin');
  const [banks, setBanks] = useState([]);
  const [selectedBank, setSelectedBank] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  // Filters
  const [domain, setDomain] = useState('');
  const [dimension, setDimension] = useState('');
  const [method, setMethod] = useState('');
  const [bankState, setBankState] = useState('');
  const [useStatus, setUseStatus] = useState('');

  useEffect(() => {
    api.get('/item-banks').then(({ data }) => setBanks(data));
  }, []);

  const fetchItems = useCallback(
    async (loadMore = false) => {
      if (!selectedBank) return;
      setLoading(true);

      const params = new URLSearchParams();
      if (domain) params.set('domain', domain);
      if (dimension) params.set('dimension', dimension);
      if (method) params.set('method', method);
      if (bankState) params.set('bank_state', bankState);
      if (useStatus) params.set('use_status', useStatus);

      const currentOffset = loadMore ? offset : 0;
      params.set('limit', PAGE_SIZE);
      params.set('offset', currentOffset);

      try {
        const { data } = await api.get(
          `/item-banks/${selectedBank}/items?${params.toString()}`
        );
        if (loadMore) {
          setItems((prev) => [...prev, ...data]);
        } else {
          setItems(data);
        }
        setOffset(currentOffset + data.length);
        setHasMore(data.length === PAGE_SIZE);
      } catch {
        setItems([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    [selectedBank, domain, dimension, method, bankState, useStatus, offset]
  );

  // Re-fetch when bank or filters change
  useEffect(() => {
    if (selectedBank) {
      setOffset(0);
      fetchItems(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBank, domain, dimension, method, bankState, useStatus]);

  const clearFilters = () => {
    setDomain('');
    setDimension('');
    setMethod('');
    setBankState('');
    setUseStatus('');
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('itemExplorer.title')} subtitle={t('itemExplorer.subtitle')} glowColor="cyan" />

      {/* Bank selector */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-64">
              <label className="text-sm font-medium mb-1 block text-[var(--text-muted)]">
                {t('itemExplorer.filters.itemBank')}
              </label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className="bg-transparent border-[var(--divider)]">
                  <SelectValue placeholder={t('itemExplorer.filters.selectBank')} />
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

            <div className="w-36">
              <label className="text-sm font-medium mb-1 block text-[var(--text-muted)]">{t('itemExplorer.filters.domain')}</label>
              <Select value={domain} onValueChange={setDomain}>
                <SelectTrigger className="bg-transparent border-[var(--divider)]">
                  <SelectValue placeholder={t('itemExplorer.filters.all')} />
                </SelectTrigger>
                <SelectContent>
                  {DOMAINS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-36">
              <label className="text-sm font-medium mb-1 block text-[var(--text-muted)]">
                {t('itemExplorer.filters.bankState')}
              </label>
              <Select value={bankState} onValueChange={setBankState}>
                <SelectTrigger className="bg-transparent border-[var(--divider)]">
                  <SelectValue placeholder={t('itemExplorer.filters.all')} />
                </SelectTrigger>
                <SelectContent>
                  {BANK_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`itemExplorer.bankState.${s}`, { defaultValue: s })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-36">
              <label className="text-sm font-medium mb-1 block text-[var(--text-muted)]">
                {t('itemExplorer.filters.useStatus')}
              </label>
              <Select value={useStatus} onValueChange={setUseStatus}>
                <SelectTrigger className="bg-transparent border-[var(--divider)]">
                  <SelectValue placeholder={t('itemExplorer.filters.all')} />
                </SelectTrigger>
                <SelectContent>
                  {USE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`itemExplorer.useStatus.${s}`, { defaultValue: s })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button variant="outline" size="sm" onClick={clearFilters} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
              {t('itemExplorer.filters.clear')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Empty state when no bank selected */}
      {!selectedBank && (
        <EmptyState
          icon="\u25C7"
          title={t('itemExplorer.empty.noBankTitle')}
          description={t('itemExplorer.empty.noBankDescription')}
        />
      )}

      {/* Items table */}
      {selectedBank && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader>
            <CardTitle className="text-[var(--text-primary)]">
              {items.length > 0
                ? t('itemExplorer.items.headingWithCount', { count: items.length })
                : t('itemExplorer.items.heading')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading && items.length === 0 ? (
              <LoadingSpinner text={t('itemExplorer.items.loading')} />
            ) : items.length === 0 ? (
              <EmptyState icon="\u2205" title={t('itemExplorer.empty.noItemsTitle')} description={t('itemExplorer.empty.noItemsDescription')} />
            ) : (
              <>
                <div className="rounded-md border border-[var(--divider)]">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-[var(--divider)] hover:bg-transparent">
                        <TableHead className="w-32 text-[var(--text-muted)]">{t('itemExplorer.table.code')}</TableHead>
                        <TableHead className="w-16 text-[var(--text-muted)]">{t('itemExplorer.table.domain')}</TableHead>
                        <TableHead className="text-[var(--text-muted)]">{t('itemExplorer.table.dimension')}</TableHead>
                        <TableHead className="text-[var(--text-muted)]">{t('itemExplorer.table.method')}</TableHead>
                        <TableHead className="min-w-[200px] text-[var(--text-muted)]">
                          {t('itemExplorer.table.itemText')}
                        </TableHead>
                        <TableHead className="w-16 text-[var(--text-muted)]">{t('itemExplorer.table.rev')}</TableHead>
                        <TableHead className="w-28 text-[var(--text-muted)]">{t('itemExplorer.table.state')}</TableHead>
                        <TableHead className="w-28 text-[var(--text-muted)]">{t('itemExplorer.table.review')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, idx) => (
                        <TableRow key={item.id || idx} className="border-[var(--divider)] hover:bg-purple-500/10 transition-colors">
                          <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                            {item.item_code}
                          </TableCell>
                          <TableCell className="text-[var(--text-secondary)]">{item.domain}</TableCell>
                          <TableCell className="text-sm text-[var(--text-secondary)]">
                            {item.dimension}
                          </TableCell>
                          <TableCell className="text-sm text-[var(--text-secondary)]">
                            {item.method}
                          </TableCell>
                          <TableCell
                            className="text-sm max-w-xs truncate text-[var(--text-muted)]"
                            title={item.item_text}
                          >
                            {item.item_text?.length > 80
                              ? item.item_text.slice(0, 80) + '...'
                              : item.item_text}
                          </TableCell>
                          <TableCell>
                            {item.reverse_scored ? (
                              <Badge variant="secondary">R</Badge>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Badge variant={stateBadgeVariant(item.bank_state)}>
                              {t(`itemExplorer.bankState.${item.bank_state}`, { defaultValue: item.bank_state })}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {item.review_status === 'DIF' ? (
                              <Badge variant="destructive">DIF</Badge>
                            ) : (
                              <span className="text-sm text-[var(--text-faint)]">
                                {item.review_status || '-'}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {hasMore && (
                  <div className="mt-4 text-center">
                    <Button
                      variant="outline"
                      onClick={() => fetchItems(true)}
                      disabled={loading}
                      className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                    >
                      {loading ? t('itemExplorer.items.loadingMore') : t('itemExplorer.items.loadMore')}
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
