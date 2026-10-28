import api from '@/lib/http';

/** Domains a report's PDF can be narrowed to (empty when none). */
export async function getPdfDomains(reportId) {
  const { data } = await api.get(`/reports/${reportId}/pdf/domains`);
  return data?.domains || [];
}

/**
 * Fetch a report PDF as a Blob. `domain` narrows it to one domain; it goes
 * through axios params so it is URL-encoded.
 */
export async function fetchReportPdf(reportId, { domain } = {}) {
  const config = { responseType: 'blob' };
  if (domain) config.params = { domain };
  const { data } = await api.get(`/reports/${reportId}/pdf`, config);
  return new Blob([data], { type: 'application/pdf' });
}

/** Hand a Blob to the browser as a file download. */
export function saveBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/** Fetch and save a report PDF. Throws on failure so callers can tell the user. */
export async function downloadReportPdf(reportId, { domain, filename }) {
  saveBlob(await fetchReportPdf(reportId, { domain }), filename);
}
