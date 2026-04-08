import { useState, useEffect, useCallback } from 'react';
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
import api from '@/services/api';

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
      <h1 className="text-2xl font-bold text-white">Item Explorer</h1>

      {/* Bank selector */}
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-64">
              <label className="text-sm font-medium mb-1 block text-white/50">
                Item Bank
              </label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08]">
                  <SelectValue placeholder="Select a bank" />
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
              <label className="text-sm font-medium mb-1 block text-white/50">Domain</label>
              <Select value={domain} onValueChange={setDomain}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08]">
                  <SelectValue placeholder="All" />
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
              <label className="text-sm font-medium mb-1 block text-white/50">
                Bank State
              </label>
              <Select value={bankState} onValueChange={setBankState}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08]">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  {BANK_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-36">
              <label className="text-sm font-medium mb-1 block text-white/50">
                Use Status
              </label>
              <Select value={useStatus} onValueChange={setUseStatus}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08]">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  {USE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button variant="outline" size="sm" onClick={clearFilters} className="border-white/[0.1] text-white/50 hover:text-white hover:bg-white/[0.05]">
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Empty state when no bank selected */}
      {!selectedBank && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
            <span className="text-2xl text-white/20">&#9671;</span>
          </div>
          <p className="text-sm text-white/40 max-w-md">Select an item bank above to explore items.</p>
        </div>
      )}

      {/* Items table */}
      {selectedBank && (
        <Card className="bg-white/[0.03] border-white/[0.06]">
          <CardHeader>
            <CardTitle className="text-white">
              Items {items.length > 0 && `(${items.length} loaded)`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading && items.length === 0 ? (
              <p className="text-sm text-white/40 py-4">Loading items...</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-white/40 py-4">
                No items found. Try adjusting your filters.
              </p>
            ) : (
              <>
                <div className="rounded-md border border-white/[0.06]">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-white/[0.06] hover:bg-white/[0.02]">
                        <TableHead className="w-32 text-white/50">Code</TableHead>
                        <TableHead className="w-16 text-white/50">Domain</TableHead>
                        <TableHead className="text-white/50">Dimension</TableHead>
                        <TableHead className="text-white/50">Method</TableHead>
                        <TableHead className="min-w-[200px] text-white/50">
                          Item Text
                        </TableHead>
                        <TableHead className="w-16 text-white/50">Rev</TableHead>
                        <TableHead className="w-28 text-white/50">State</TableHead>
                        <TableHead className="w-28 text-white/50">Review</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, idx) => (
                        <TableRow key={item.id || idx} className="border-white/[0.06] hover:bg-purple-500/10 transition-colors">
                          <TableCell className="font-mono text-xs text-white/70">
                            {item.item_code}
                          </TableCell>
                          <TableCell className="text-white/70">{item.domain}</TableCell>
                          <TableCell className="text-sm text-white/70">
                            {item.dimension}
                          </TableCell>
                          <TableCell className="text-sm text-white/70">
                            {item.method}
                          </TableCell>
                          <TableCell
                            className="text-sm max-w-xs truncate text-white/60"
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
                              {item.bank_state}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {item.review_status === 'DIF' ? (
                              <Badge variant="destructive">DIF</Badge>
                            ) : (
                              <span className="text-sm text-white/30">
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
                      className="border-white/[0.1] text-white/50 hover:text-white hover:bg-white/[0.05]"
                    >
                      {loading ? 'Loading...' : 'Load More'}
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
