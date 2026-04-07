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
      <h1 className="text-2xl font-bold">Item Explorer</h1>

      {/* Bank selector */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-64">
              <label className="text-sm font-medium mb-1 block">
                Item Bank
              </label>
              <Select value={selectedBank} onValueChange={setSelectedBank}>
                <SelectTrigger>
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
              <label className="text-sm font-medium mb-1 block">Domain</label>
              <Select value={domain} onValueChange={setDomain}>
                <SelectTrigger>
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
              <label className="text-sm font-medium mb-1 block">
                Bank State
              </label>
              <Select value={bankState} onValueChange={setBankState}>
                <SelectTrigger>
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
              <label className="text-sm font-medium mb-1 block">
                Use Status
              </label>
              <Select value={useStatus} onValueChange={setUseStatus}>
                <SelectTrigger>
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

            <Button variant="outline" size="sm" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Items table */}
      {selectedBank && (
        <Card>
          <CardHeader>
            <CardTitle>
              Items {items.length > 0 && `(${items.length} loaded)`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading && items.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">Loading items...</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">
                No items found. Try adjusting your filters.
              </p>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-32">Code</TableHead>
                        <TableHead className="w-16">Domain</TableHead>
                        <TableHead>Dimension</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead className="min-w-[200px]">
                          Item Text
                        </TableHead>
                        <TableHead className="w-16">Rev</TableHead>
                        <TableHead className="w-28">State</TableHead>
                        <TableHead className="w-28">Review</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, idx) => (
                        <TableRow key={item.id || idx}>
                          <TableCell className="font-mono text-xs">
                            {item.item_code}
                          </TableCell>
                          <TableCell>{item.domain}</TableCell>
                          <TableCell className="text-sm">
                            {item.dimension}
                          </TableCell>
                          <TableCell className="text-sm">
                            {item.method}
                          </TableCell>
                          <TableCell
                            className="text-sm max-w-xs truncate"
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
                              <span className="text-sm text-gray-500">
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
