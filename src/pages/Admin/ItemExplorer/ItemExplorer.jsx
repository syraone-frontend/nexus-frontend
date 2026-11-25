import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { glossaryLabel } from '@/i18n/enumLabel';
import { localizedDimName } from '@/pages/Reports/admin/util';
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
import { listItemBanks } from '@/api/itemBanks';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { ITEM_EXPLORER_SCHEMA, ITEM_EXPLORER_DEFAULTS, buildItemQuery } from './itemExplorerFilters';
import BankStatsPanel from './BankStatsPanel';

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

  const filters = useFilters({ defaults: ITEM_EXPLORER_DEFAULTS });

  useEffect(() => {
    listItemBanks().then(setBanks).catch(() => setBanks([]));
  }, []);

  const fetchItems = useCallback(async (loadMore = false) => {
    if (!selectedBank) return;
    setLoading(true);
    const currentOffset = loadMore ? offset : 0;
    try {
      const { data } = await api.get(`/item-banks/${selectedBank}/items?${buildItemQuery(filters.values, { limit: PAGE_SIZE, offset: currentOffset })}`);
      setItems((prev) => (loadMore ? [...prev, ...data] : data));
      setOffset(currentOffset + data.length);
      setHasMore(data.length === PAGE_SIZE);
    } catch {
      setItems([]); setHasMore(false);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBank, filters.values.domain, filters.values.bankState, filters.values.useStatus, offset]);

  useEffect(() => {
    if (selectedBank) { setOffset(0); fetchItems(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBank, filters.values.domain, filters.values.bankState, filters.values.useStatus]);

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
                  <SelectValue placeholder={t('itemExplorer.filters.selectBank')}>
                    {(value) => banks.find((bank) => String(bank.id) === value)?.name || value}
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
          </div>
        </CardContent>
      </Card>

      {/* Empty state when no bank selected */}
      {!selectedBank && (
        <EmptyState
          icon="◇"
          title={t('itemExplorer.empty.noBankTitle')}
          description={t('itemExplorer.empty.noBankDescription')}
        />
      )}

      {/* FilterBar + items table — only when a bank is selected */}
      {selectedBank && (
        <>
          <BankStatsPanel bankId={selectedBank} />
          <FilterBar schema={ITEM_EXPLORER_SCHEMA} filters={filters} t={t} shown={items.length} total={items.length} />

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
                <EmptyState icon="∅" title={t('itemExplorer.empty.noItemsTitle')} description={t('itemExplorer.empty.noItemsDescription')} />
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
                            <TableCell className="text-[var(--text-secondary)]">{item.domain_id}</TableCell>
                            <TableCell className="text-sm text-[var(--text-secondary)]">
                              {localizedDimName({ dimension_id: item.dimension_id, name: item.dimension_name }, t)}
                            </TableCell>
                            <TableCell className="text-sm text-[var(--text-secondary)]">
                              {glossaryLabel(t, 'method', item.method_family)}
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
        </>
      )}
    </div>
  );
}
