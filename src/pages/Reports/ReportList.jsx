/**
 * ReportList.jsx
 * Admin page for generating and managing Nexus assessment reports.
 *
 * Capabilities:
 *  1. Enter a session UUID
 *  2. Select audiences and POST to generate reports
 *  3. List existing reports for the session
 *  4. Click any report to navigate to ReportViewer
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui/tabs';

import { ValidityBadge } from '@/components/common/GovernanceChips';

// ── Constants ────────────────────────────────────────────────────────────────

const AUDIENCE_OPTIONS = [
  {
    id: 'candidate',
    label: 'Candidate',
    description: 'Score bands and narrative, no raw scores',
  },
  {
    id: 'admin',
    label: 'Admin',
    description: 'Full data including raw scores and governance',
  },
  {
    id: 'assessor',
    label: 'Assessor',
    description: 'Narrative summaries and facet detail',
  },
  {
    id: 'researcher',
    label: 'Researcher',
    description: 'Raw data, all layers, all QC detail',
  },
];

// ── Audience checkbox ────────────────────────────────────────────────────────

function AudienceCheckbox({ option, checked, onChange }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
        checked
          ? 'border-cyan-400/40 bg-cyan-400/10'
          : 'border-white/[0.08] hover:border-purple-400/20 hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:-translate-y-0.5'
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-cyan-400"
        checked={checked}
        onChange={(e) => onChange(option.id, e.target.checked)}
      />
      <div>
        <p className="text-sm font-medium text-foreground">{option.label}</p>
        <p className="text-xs text-muted-foreground">{option.description}</p>
      </div>
    </label>
  );
}

// ── Report row in the list ───────────────────────────────────────────────────

function ReportRow({ report, onView }) {
  const createdAt = report.created_at
    ? new Date(report.created_at).toLocaleString()
    : '—';

  const layerLabels = [];
  if (report.layer_b) layerLabels.push('Profile');
  if (report.layer_c) layerLabels.push('Context');
  if (report.layer_d) layerLabels.push('Facets');
  if (report.layer_e) layerLabels.push('QC');

  return (
    <TableRow
      className="cursor-pointer transition-all duration-200 hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01]"
      onClick={() => onView(report)}
    >
      <TableCell className="pl-5">
        <span className="font-mono text-xs text-muted-foreground">{report.id}</span>
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-xs font-medium capitalize text-white/60">
          {report.audience_type ?? '—'}
        </span>
      </TableCell>
      <TableCell>
        <ValidityBadge state={report.validity_state} />
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {layerLabels.map((l) => (
            <span
              key={l}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
            >
              {l}
            </span>
          ))}
        </div>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">{createdAt}</TableCell>
      <TableCell className="pr-5 text-right">
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            onView(report);
          }}
        >
          View
        </Button>
      </TableCell>
    </TableRow>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ReportList() {
  const navigate = useNavigate();

  // Session input
  const [sessionId, setSessionId] = useState('');

  // Selected audiences for generation
  const [selectedAudiences, setSelectedAudiences] = useState(
    new Set(['candidate', 'admin'])
  );

  // Generate state
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [generateSuccess, setGenerateSuccess] = useState('');

  // List state
  const [reports, setReports] = useState(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');

  // ── Toggle audience ──
  function toggleAudience(id, checked) {
    setSelectedAudiences((prev) => {
      const next = new Set(prev);
      checked ? next.add(id) : next.delete(id);
      return next;
    });
  }

  // ── Load existing reports ──
  const loadReports = useCallback(
    async (sid) => {
      const id = (sid ?? sessionId).trim();
      if (!id) return;
      setListLoading(true);
      setListError('');
      setReports(null);
      try {
        const res = await api.get(`/reports/session/${id}`);
        setReports(Array.isArray(res.data) ? res.data : res.data?.reports ?? []);
      } catch (err) {
        setListError(
          err.response?.data?.detail || err.message || 'Failed to load reports.'
        );
      } finally {
        setListLoading(false);
      }
    },
    [sessionId]
  );

  // ── Generate reports ──
  async function handleGenerate() {
    const id = sessionId.trim();
    if (!id || selectedAudiences.size === 0) return;
    setGenerating(true);
    setGenerateError('');
    setGenerateSuccess('');

    const audienceParams = [...selectedAudiences]
      .map((a) => `audiences=${a}`)
      .join('&');

    try {
      await api.post(`/reports/generate/${id}?${audienceParams}`);
      setGenerateSuccess(
        `Generated reports for: ${[...selectedAudiences].join(', ')}`
      );
      // Refresh the list after generation
      await loadReports(id);
    } catch (err) {
      setGenerateError(
        err.response?.data?.detail || err.message || 'Report generation failed.'
      );
    } finally {
      setGenerating(false);
    }
  }

  // ── Navigate to viewer ──
  function handleView(report) {
    navigate(`/reports/${sessionId.trim()}/${report.audience_type}`);
  }

  const canGenerate = sessionId.trim().length > 0 && selectedAudiences.size > 0;

  return (
    <div className="max-w-5xl space-y-8">
      {/* ── Page heading ── */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate and review assessment reports for any scoring session.
        </p>
      </div>

      {/* ── Tabs: Generate vs Load ── */}
      <Tabs defaultValue="generate">
        <TabsList>
          <TabsTrigger value="generate">Generate New</TabsTrigger>
          <TabsTrigger value="list">View Existing</TabsTrigger>
        </TabsList>

        {/* ── Generate tab ── */}
        <TabsContent value="generate" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Generate Reports</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Session ID */}
              <div className="max-w-md space-y-1.5">
                <Label htmlFor="gen-session-id">Session ID</Label>
                <Input
                  id="gen-session-id"
                  placeholder="Enter session UUID…"
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && canGenerate && handleGenerate()}
                />
              </div>

              {/* Audience selection */}
              <div className="space-y-2">
                <Label>Audiences</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <AudienceCheckbox
                      key={opt.id}
                      option={opt}
                      checked={selectedAudiences.has(opt.id)}
                      onChange={toggleAudience}
                    />
                  ))}
                </div>
              </div>

              {/* Action */}
              <div className="flex items-center gap-3">
                <Button
                  onClick={handleGenerate}
                  disabled={generating || !canGenerate}
                >
                  {generating ? (
                    <>
                      <svg
                        className="mr-1.5 size-3.5 animate-spin"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          d="M12 3v3m0 12v3M3 12h3m12 0h3"
                        />
                      </svg>
                      Generating…
                    </>
                  ) : (
                    'Generate Reports'
                  )}
                </Button>
                {selectedAudiences.size === 0 && (
                  <span className="text-xs text-muted-foreground">
                    Select at least one audience
                  </span>
                )}
              </div>

              {/* Feedback messages */}
              {generateSuccess && (
                <div className="rounded-md border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5 text-sm text-emerald-400">
                  {generateSuccess}
                </div>
              )}
              {generateError && (
                <div className="rounded-md border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-sm text-rose-400">
                  {generateError}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── View existing tab ── */}
        <TabsContent value="list" className="mt-6 space-y-5">
          {/* Load control */}
          <Card>
            <CardHeader>
              <CardTitle>Load Session Reports</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3">
                <div className="flex-1 max-w-md space-y-1.5">
                  <Label htmlFor="list-session-id">Session ID</Label>
                  <Input
                    id="list-session-id"
                    placeholder="Enter session UUID…"
                    value={sessionId}
                    onChange={(e) => setSessionId(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && sessionId.trim() && loadReports()
                    }
                  />
                </div>
                <Button
                  onClick={() => loadReports()}
                  disabled={listLoading || !sessionId.trim()}
                  variant="outline"
                >
                  {listLoading ? 'Loading…' : 'Load Reports'}
                </Button>
              </div>

              {listError && (
                <div className="mt-4 rounded-md border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-sm text-rose-400">
                  {listError}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Report list table */}
          {reports !== null && (
            <Card>
              <CardHeader className="border-b pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">
                    {reports.length === 0
                      ? 'No reports found'
                      : `${reports.length} report${reports.length !== 1 ? 's' : ''}`}
                  </CardTitle>
                  {reports.length > 0 && (
                    <span className="font-mono text-xs text-muted-foreground">
                      {sessionId.trim()}
                    </span>
                  )}
                </div>
              </CardHeader>

              {reports.length > 0 ? (
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="pl-5 text-xs">Report ID</TableHead>
                          <TableHead className="text-xs">Audience</TableHead>
                          <TableHead className="text-xs">Validity</TableHead>
                          <TableHead className="text-xs">Layers</TableHead>
                          <TableHead className="text-xs">Generated</TableHead>
                          <TableHead className="pr-5 text-right text-xs" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reports.map((r) => (
                          <ReportRow
                            key={r.id}
                            report={r}
                            onView={handleView}
                          />
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              ) : (
                <CardContent>
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <svg
                      className="size-8 text-white/20"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M5.625 1.5c-1.036 0-1.875.84-1.875 1.875v17.25c0 1.035.84 1.875 1.875 1.875h12.75c1.035 0 1.875-.84 1.875-1.875V12.75A3.75 3.75 0 0 0 16.5 9h-1.875a1.875 1.875 0 0 1-1.875-1.875V5.25A3.75 3.75 0 0 0 9 1.5H5.625Z" />
                      <path d="M12.971 1.816A5.23 5.23 0 0 1 14.25 5.25v1.875c0 .207.168.375.375.375H16.5a5.23 5.23 0 0 1 3.434 1.279 9.768 9.768 0 0 0-6.963-6.963Z" />
                    </svg>
                    <p className="text-sm text-muted-foreground">
                      No reports found for this session.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Switch to Generate New to create reports.
                    </p>
                  </div>
                </CardContent>
              )}
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
