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
import * as sy from '../common/syStyles';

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
      <Card className={sy.CARD}>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-64">
              <label className={`${sy.LABEL} mb-1.5`}>
                {t('itemExplorer.filters.itemBank')}
              </label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className={`${sy.INPUT_UI} w-full`}>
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

          <Card className={sy.CARD}>
            <CardHeader>
              <CardTitle className={sy.CARD_TITLE}>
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
                  <div className="rounded-[18px] border border-[color:var(--sy-line)] overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className={sy.TR_HEAD}>
                          <TableHead className={`w-32 ${sy.TH}`}>{t('itemExplorer.table.code')}</TableHead>
                          <TableHead className={`w-16 ${sy.TH}`}>{t('itemExplorer.table.domain')}</TableHead>
                          <TableHead className={sy.TH}>{t('itemExplorer.table.dimension')}</TableHead>
                          <TableHead className={sy.TH}>{t('itemExplorer.table.method')}</TableHead>
                          <TableHead className={`min-w-[200px] ${sy.TH}`}>
                            {t('itemExplorer.table.itemText')}
                          </TableHead>
                          <TableHead className={`w-16 ${sy.TH}`}>{t('itemExplorer.table.rev')}</TableHead>
                          <TableHead className={`w-28 ${sy.TH}`}>{t('itemExplorer.table.state')}</TableHead>
                          <TableHead className={`w-28 ${sy.TH}`}>{t('itemExplorer.table.review')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map((item, idx) => (
                          <TableRow key={item.id || idx} className={sy.TR}>
                            <TableCell className="font-mono text-xs rtl:text-[13px] text-[var(--sy-text)]">
                              {item.item_code}
                            </TableCell>
                            <TableCell className="text-[var(--sy-text)]">{item.domain_id}</TableCell>
                            <TableCell className="text-sm text-[var(--sy-text)]">
                              {localizedDimName({ dimension_id: item.dimension_id, name: item.dimension_name }, t)}
                            </TableCell>
                            <TableCell className="text-sm text-[var(--sy-text)]">
                              {glossaryLabel(t, 'method', item.method_family)}
                            </TableCell>
                            <TableCell
                              className="text-sm max-w-xs truncate text-[var(--sy-muted)]"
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
                                <span className="text-sm text-[var(--sy-muted)]">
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
                        className={sy.BTN_GHOST}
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
