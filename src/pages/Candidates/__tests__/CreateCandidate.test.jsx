import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CreateCandidate from '../CreateCandidate';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: vi.fn((err) => {
    const code = err?.response?.data?.error_code;
    if (code) return `translated:${code}`;
    return err?.response?.data?.detail || err?.message || 'translated:GENERIC_ERROR';
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    // Mirrors real i18next's `defaultValue` fallback (used by nsLabel for
    // job_family/role_level) so this English-mode mock still degrades the
    // way the actual i18n instance does, instead of leaking raw keys.
    t: (k, o) => {
      if (o?.name) return `${k}:${o.name}`;
      if (o?.reason != null) return `${k}:${o.reason}`;
      if (o?.defaultValue !== undefined) return o.defaultValue;
      return k;
    },
    i18n: { language: 'en' },
  }),
}));

function renderPage() {
  return render(<MemoryRouter><CreateCandidate /></MemoryRouter>);
}

describe('CreateCandidate', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  it('masks the password by default and toggles it with the eye button', async () => {
    renderPage();
    await screen.findByText('form.assessment');
    const input = screen.getByLabelText('form.password');
    fireEvent.change(input, { target: { value: 'Secret123' } });
    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'profile.showPassword' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('Secret123');

    const hide = screen.getByRole('button', { name: 'profile.hidePassword' });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(hide);
    expect(input).toHaveAttribute('type', 'password');
  });

  it('creates a candidate then assigns an assessment (happy path)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.resolve({ data: { id: 'sess-1' } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');

    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ role: 'candidate', email: 'jane@x.com' })));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/sessions/assign', expect.objectContaining({ candidate_email: 'jane@x.com', form_id: 'f1' })));
    await screen.findByText(/result.success/);
  });

  it('shows a translated partial-failure message when assignment fails (error_code wins over raw detail)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.reject({ response: { status: 404, data: { detail: 'boom', error_code: 'FORM_NOT_FOUND' } } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));
    // Reason must be the translateError output, never the raw backend detail.
    await screen.findByText('result.partial:translated:FORM_NOT_FOUND');
    expect(screen.queryByText(/boom/)).toBeNull();
  });

  it('lists only approved/validated roles and sends role_blueprint_id on register', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      if (url.startsWith('/blueprints')) return Promise.resolve({ data: [
        { id: 'bp1', role_title: 'Software Engineer', role_level: 'Professional', job_family: 'Engineering', approval_status: 'validated' },
        { id: 'bp2', role_title: 'Draft Role', role_level: 'IC', job_family: 'Product', approval_status: 'draft' },
      ] });
      return Promise.resolve({ data: [] });
    });
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.resolve({ data: { id: 'sess-1' } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');

    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));

    // Open the role dropdown: only the validated blueprint is listed.
    fireEvent.click(screen.getByLabelText('form.role'));
    expect(screen.queryByText('Draft Role · IC · Product')).toBeNull();
    fireEvent.click(await screen.findByText('Software Engineer · Professional · Engineering'));

    fireEvent.click(screen.getByText('form.submit'));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register',
      expect.objectContaining({ role: 'candidate', email: 'jane@x.com', role_blueprint_id: 'bp1' })));
  });

  it('shows each candidate role and filters the list by role', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [] });
      if (url.startsWith('/blueprints')) return Promise.resolve({ data: [] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [
        { id: 'u1', full_name: 'Alice', email: 'alice@x.com', role_blueprint_id: 'bp1', role_title: 'Software Engineer' },
        { id: 'u2', full_name: 'Bob', email: 'bob@x.com', role_blueprint_id: 'bp2', role_title: 'Data Scientist' },
        { id: 'u3', full_name: 'Carol', email: 'carol@x.com', role_blueprint_id: null, role_title: null },
      ] });
      return Promise.resolve({ data: [] });
    });
    renderPage();

    // All three candidates visible, each role rendered.
    await screen.findByText('Alice');
    expect(screen.getByText('Software Engineer')).toBeTruthy();
    expect(screen.getByText('Data Scientist')).toBeTruthy();

    // Filter to "Software Engineer" → only Alice remains.
    fireEvent.click(screen.getByLabelText('list.filterByRole'));
    fireEvent.click(await screen.findByText('Software Engineer · 1'));
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('Bob')).toBeNull();
    expect(screen.queryByText('Carol')).toBeNull();
  });

  it('shows the translated EMAIL_TAKEN error on a coded register 409 (not the quota message)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.reject({ response: { status: 409, data: { detail: 'Email already registered', error_code: 'EMAIL_TAKEN' } } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));
    await screen.findByText('result.createFailed:translated:EMAIL_TAKEN');
  });

  it('keeps the localized quota message for a codeless 409 when the cap is known (status fallback)', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/auth/me/candidate-quota')) return Promise.resolve({ data: { limit: 2, used: 1, remaining: 1 } });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.reject({ response: { status: 409, data: { detail: 'Candidate limit reached (2/2).' } } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));
    await screen.findByText('result.createFailed:quota.limitReached');
  });
});

// ---------------------------------------------------------------------------
// NEXUS-35: the Assessment picker was fed only from /forms (built forms), while
// everything the product calls an "Assessment" in the nav is a blueprint. Any
// blueprint without a built form was silently unavailable.
// ---------------------------------------------------------------------------
describe('CreateCandidate — assessment picker completeness (NEXUS-35)', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/blueprints')) return Promise.resolve({ data: [
        { id: 'bp-approved', role_title: 'Data Scientist', approval_status: 'approved' },
        { id: 'bp-draft', role_title: 'Legal Counsel', approval_status: 'draft' },
      ] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  it('offers blueprints in the Assessment dropdown, not just built forms', async () => {
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.click(screen.getByLabelText('form.assessment'));

    // the built form is still offered
    expect(await screen.findByText('Form One · v1')).toBeInTheDocument();
    // and so is every assignable blueprint, regardless of approval status
    expect(await screen.findByText('Data Scientist')).toBeInTheDocument();
    expect(await screen.findByText('Legal Counsel')).toBeInTheDocument();
  });

  it('builds the form on demand and assigns via session_form_id when a blueprint is picked', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/blueprints/bp-approved/build-form') return Promise.resolve({ data: { session_form_id: 'sf-9', created: true } });
      if (url === '/sessions/assign') return Promise.resolve({ data: { id: 'sess-1' } });
      return Promise.reject(new Error(`unexpected ${url}`));
    });
    renderPage();
    await screen.findByText('form.assessment');

    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Data Scientist'));
    fireEvent.click(screen.getByText('form.submit'));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/blueprints/bp-approved/build-form'));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/sessions/assign',
      expect.objectContaining({ candidate_email: 'jane@x.com', session_form_id: 'sf-9' }),
    ));
    // form_id must NOT be sent alongside session_form_id — the backend rejects both
    const assignBody = api.post.mock.calls.find((c) => c[0] === '/sessions/assign')[1];
    expect(assignBody.form_id).toBeUndefined();
    await screen.findByText(/result.success/);
  });

  it('surfaces an honest reason when the blueprint has no eligible items to build from', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/blueprints/bp-draft/build-form') {
        return Promise.reject({ response: { status: 422, data: { error_code: 'FORM_ASSEMBLY_FAILED' } } });
      }
      return Promise.reject(new Error(`unexpected ${url}`));
    });
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Legal Counsel'));
    fireEvent.click(screen.getByText('form.submit'));

    // the candidate was created, so the failure must be reported as partial, not
    // as "create failed" — and it must name the real reason
    await screen.findByText(/translated:FORM_ASSEMBLY_FAILED/);
    expect(api.post).not.toHaveBeenCalledWith('/sessions/assign', expect.anything());
  });
});

// ---------------------------------------------------------------------------
// NEXUS-36: a 422 from /auth/register was flattened into one generic banner, so
// "Password must be at least 8 characters" never appeared next to the field.
// ---------------------------------------------------------------------------
describe('CreateCandidate — field-level validation errors (NEXUS-36)', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  async function fillAndSubmit(password) {
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: password } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));
  }

  it('shows the backend password message next to the Password field', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') {
        return Promise.reject({ response: { status: 422, data: {
          detail: [{ type: 'value_error', loc: ['body', 'password'], msg: 'Value error, Password must be at least 8 characters', input: '123' }],
          error_code: 'VALIDATION_ERROR',
          message: 'password: Value error, Password must be at least 8 characters',
        } } });
      }
      return Promise.reject(new Error('unexpected'));
    });
    await fillAndSubmit('123');

    const msg = await screen.findByText('Password must be at least 8 characters');
    expect(msg).toBeInTheDocument();

    const pw = screen.getByLabelText('form.password');
    expect(pw).toHaveAttribute('aria-invalid', 'true');
    // the message must be programmatically tied to the field
    expect(pw.getAttribute('aria-describedby')).toBe(msg.id);
  });

  it('clears the field error once the user edits the field again', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') {
        return Promise.reject({ response: { status: 422, data: {
          detail: [{ loc: ['body', 'password'], msg: 'Value error, Password must be at least 8 characters' }],
        } } });
      }
      return Promise.reject(new Error('unexpected'));
    });
    await fillAndSubmit('123');
    await screen.findByText('Password must be at least 8 characters');

    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    await waitFor(() =>
      expect(screen.queryByText('Password must be at least 8 characters')).not.toBeInTheDocument());
    expect(screen.getByLabelText('form.password')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('tells the user which required field is missing instead of silently doing nothing', async () => {
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    // no assessment picked
    fireEvent.click(screen.getByText('form.submit'));

    await screen.findByText('form.required');
    expect(api.post).not.toHaveBeenCalled();
  });
});
