import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/api/forms', () => ({
  getForm: vi.fn(),
  getFormPreview: vi.fn(),
  startSelfSession: vi.fn(),
}));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));

import { getForm, getFormPreview, startSelfSession } from '@/api/forms';
import { confirmDialog } from '@/store/confirmStore';
import FormPreview from '../FormPreview';
import { groupByModule } from '../groupByModule';

const FORM = {
  id: 'f1', name: 'Ops Lead form', version: '1.0', bank_id: 'b1', target_domains: ['D1', 'D2'],
  target_job_level: 'manager_plus', counterbalance_condition: 'A', module_order: ['D2', 'D1'],
  is_active: true, item_count: 3, created_at: '2026-11-01T10:00:00',
};
const PREVIEW = {
  form_id: 'f1', form_name: 'Ops Lead form', total_items: 3, modules: ['D2', 'D1'],
  items: [
    { item_id: 'i3', item_code: 'D1-001', dimension_id: 'D1-SA', dimension_name: 'Self awareness', domain_id: 'D1', method_family: 'likert', item_text: 'I notice my mood.', module: 'D1', sequence_order: 3 },
    { item_id: 'i1', item_code: 'D2-002', dimension_id: 'D2-RE', dimension_name: 'Reasoning', domain_id: 'D2', method_family: 'cognitive_multiple_choice', item_text: 'Which comes next?', module: 'D2', sequence_order: 2 },
    { item_id: 'i2', item_code: 'D2-001', dimension_id: 'D2-RE', dimension_name: 'Reasoning', domain_id: 'D2', method_family: 'cognitive_multiple_choice', item_text: 'Pick the odd one.', module: 'D2', sequence_order: 1 },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/forms/f1']}>
      <Routes>
        <Route path="/admin/forms/:formId" element={<FormPreview />} />
        <Route path="/assessment/:sessionId" element={<div>ASSESSMENT SHELL</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  getForm.mockResolvedValue(FORM);
  getFormPreview.mockResolvedValue(PREVIEW);
});

describe('groupByModule', () => {
  test('follows the form module order and sorts by sequence', () => {
    const groups = groupByModule(PREVIEW.items, PREVIEW.modules);
    expect(groups.map(([m]) => m)).toEqual(['D2', 'D1']);
    expect(groups[0][1].map((i) => i.item_code)).toEqual(['D2-001', 'D2-002']);
  });
});

describe('FormPreview', () => {
  test('shows form metadata and every item, grouped by module', async () => {
    renderPage();
    expect(await screen.findByText('Pick the odd one.')).toBeInTheDocument();
    expect(screen.getByText('Which comes next?')).toBeInTheDocument();
    expect(screen.getByText('I notice my mood.')).toBeInTheDocument();
    expect(screen.getByTestId('form-preview-meta')).toHaveTextContent('1.0');
    expect(screen.getByTestId('form-preview-module-D2')).toBeInTheDocument();
    expect(getForm).toHaveBeenCalledWith('f1');
    expect(getFormPreview).toHaveBeenCalledWith('f1');
  });

  test('try-it asks for confirmation and does nothing when cancelled', async () => {
    confirmDialog.mockResolvedValue(false);
    renderPage();
    fireEvent.click(await screen.findByTestId('form-preview-try'));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(startSelfSession).not.toHaveBeenCalled();
  });

  test('try-it starts a session and opens the assessment once confirmed', async () => {
    confirmDialog.mockResolvedValue(true);
    startSelfSession.mockResolvedValue({ id: 'sess-9' });
    renderPage();
    fireEvent.click(await screen.findByTestId('form-preview-try'));
    expect(await screen.findByText('ASSESSMENT SHELL')).toBeInTheDocument();
    expect(startSelfSession).toHaveBeenCalledWith({ formId: 'f1' });
  });

  test('try-it is disabled for an inactive form', async () => {
    getForm.mockResolvedValue({ ...FORM, is_active: false });
    renderPage();
    expect(await screen.findByTestId('form-preview-try')).toBeDisabled();
  });

  test('shows the server message when the form is not visible', async () => {
    getForm.mockRejectedValue({ response: { status: 404, data: { detail: 'This form could not be found.' } } });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('This form could not be found.');
    expect(screen.queryByTestId('form-preview-try')).not.toBeInTheDocument();
  });

  test('renders in Arabic', async () => {
    await i18n.changeLanguage('ar');
    renderPage();
    expect(await screen.findByText('جرّبه بنفسك')).toBeInTheDocument();
    await i18n.changeLanguage('en');
  });
});
