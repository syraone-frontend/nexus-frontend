import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, beforeAll, afterEach } from 'vitest';
import i18n from '@/i18n';
import { ChatPane } from '../ChatPane';
import { redirectWheelToTranscript } from '../wheelRedirect';

beforeAll(() => {
  i18n.changeLanguage('en');
});

// Guard against a test that switches the UI language leaking that state into
// whichever test runs next (labels/aria-labels below assume English).
afterEach(async () => {
  await i18n.changeLanguage('en');
});

// ── Wheel redirection ─────────────────────────────────────────────────────
// The transcript is the only vertically-scrollable region in the chat column;
// the pinned header, composer and surrounding gaps are overflow:hidden, so a
// wheel over them scrolls nothing ("scrolling only works in a specific area").
// redirectWheelToTranscript, attached to the center pane, forwards those wheels
// to the transcript.
describe('redirectWheelToTranscript', () => {
  const makeEvent = ({ deltaY, transcript, contains = () => false, composer = null }) => ({
    deltaY,
    currentTarget: { querySelector: (sel) => (sel === '.ai-transcript' ? transcript : null) },
    target: { closest: (sel) => (sel === '.ai-composer-input' ? composer : null) },
    __contains: contains,
  });

  test('a wheel over a dead zone scrolls the transcript by deltaY', () => {
    const transcript = { scrollTop: 20, contains: () => false };
    redirectWheelToTranscript(makeEvent({ deltaY: 100, transcript }));
    expect(transcript.scrollTop).toBe(120);
  });

  test('a wheel already over the transcript is left to native scrolling', () => {
    const transcript = { scrollTop: 20, contains: () => true };
    redirectWheelToTranscript(makeEvent({ deltaY: 100, transcript }));
    expect(transcript.scrollTop).toBe(20); // untouched — browser handles it
  });

  test('a scrollable composer textarea keeps its own scroll (not redirected)', () => {
    const transcript = { scrollTop: 0, contains: () => false };
    const composer = { scrollTop: 0, clientHeight: 44, scrollHeight: 200 }; // can scroll down
    redirectWheelToTranscript(makeEvent({ deltaY: 50, transcript, composer }));
    expect(transcript.scrollTop).toBe(0);
  });

  test('a composer textarea already at the bottom redirects downward wheels to the transcript', () => {
    const transcript = { scrollTop: 0, contains: () => false };
    const composer = { scrollTop: 156, clientHeight: 44, scrollHeight: 200 }; // at bottom
    redirectWheelToTranscript(makeEvent({ deltaY: 50, transcript, composer }));
    expect(transcript.scrollTop).toBe(50);
  });

  test('is wired to the center pane so a wheel over the header scrolls the transcript', () => {
    const session = { turns: [], current_stage: 'role_identity' };
    render(
      <main className="ai-center-pane" onWheel={redirectWheelToTranscript}>
        <ChatPane session={session} pending={false} onSubmit={vi.fn()} />
      </main>,
    );
    const transcript = document.querySelector('.ai-transcript');
    let written = null;
    Object.defineProperty(transcript, 'scrollTop', {
      configurable: true,
      get: () => written ?? 0,
      set: (v) => { written = v; },
    });
    fireEvent.wheel(document.querySelector('.ai-center-header'), { deltaY: 90 });
    expect(written).toBe(90);
  });
});

test('renders transcript and submits composer', () => {
  const onSubmit = vi.fn();
  const session = {
    turns: [
      {
        turn_index: 0,
        role: 'assistant',
        content: 'Hi admin',
        stage: 'role_identity',
      },
    ],
    current_stage: 'role_identity',
  };
  render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  expect(screen.getByText('Hi admin')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Data Engineer' },
  });
  fireEvent.click(screen.getByRole('button', { name: /send/i }));
  expect(onSubmit).toHaveBeenCalledWith('Data Engineer');
});

test('skips empty/blank agent turns (no empty bubbles, no crash)', () => {
  const session = {
    turns: [
      { turn_index: 0, role: 'assistant', content: 'First question', stage: 'role_identity' },
      { turn_index: 1, role: 'user', content: 'My answer', stage: 'role_identity' },
      { turn_index: 2, role: 'assistant', content: '', stage: 'role_identity' },       // empty
      { turn_index: 3, role: 'assistant', content: '   ', stage: 'role_identity' },     // blank
      { turn_index: 4, role: 'assistant', content: 'Next question', stage: 'role_identity' },
    ],
    current_stage: 'role_identity',
  };
  render(<ChatPane session={session} pending={false} onSubmit={vi.fn()} />);
  expect(screen.getByText('First question')).toBeInTheDocument();
  expect(screen.getByText('Next question')).toBeInTheDocument();
  // exactly two agent bubbles + one admin bubble = 3 turns rendered (empties dropped)
  expect(document.querySelectorAll('.ai-turn').length).toBe(3);
});

// ── Per-message text direction ────────────────────────────────────────────
// NEXUS: switching the app language mid-chat used to leave a stale-language
// bubble rendered in the NEW language's global direction, garbling its own
// (untranslated) text. Each bubble's direction must follow its own content,
// not the current UI language.
test('an Arabic-content bubble renders RTL even while the UI language is English', async () => {
  await i18n.changeLanguage('en');
  const session = {
    turns: [
      { turn_index: 0, role: 'assistant', content: 'لنبدأ. ما اسم الدور؟', stage: 'role_identity' },
    ],
    current_stage: 'role_identity',
  };
  render(<ChatPane session={session} pending={false} onSubmit={vi.fn()} />);
  expect(screen.getByText('لنبدأ. ما اسم الدور؟').closest('.ai-bubble')).toHaveAttribute('dir', 'rtl');
});

test('an English-content bubble renders LTR even while the UI language is Arabic', async () => {
  await i18n.changeLanguage('ar');
  const session = {
    turns: [
      { turn_index: 0, role: 'assistant', content: "Let's begin. What role?", stage: 'role_identity' },
    ],
    current_stage: 'role_identity',
  };
  render(<ChatPane session={session} pending={false} onSubmit={vi.fn()} />);
  expect(screen.getByText("Let's begin. What role?").closest('.ai-bubble')).toHaveAttribute('dir', 'ltr');
});

test('disables send button when pending', () => {
  const onSubmit = vi.fn();
  const session = { turns: [], current_stage: 'role_identity' };
  render(<ChatPane session={session} pending={true} onSubmit={onSubmit} />);
  expect(screen.getByRole('button', { name: /send/i })).toBeDisabled();
});

test('disables send button when textarea is empty', () => {
  const onSubmit = vi.fn();
  const session = { turns: [], current_stage: 'role_identity' };
  render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  expect(screen.getByRole('button', { name: /send/i })).toBeDisabled();
});

test('shows typing indicator when pending', () => {
  const session = { turns: [], current_stage: 'role_identity' };
  render(<ChatPane session={session} pending={true} onSubmit={vi.fn()} />);
  expect(screen.getByLabelText('Agent is typing')).toBeInTheDocument();
});

test('plain Enter submits the composer', () => {
  const onSubmit = vi.fn();
  const session = { turns: [], current_stage: 'role_identity' };
  render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  const textarea = screen.getByRole('textbox');
  fireEvent.change(textarea, { target: { value: 'Hello' } });
  fireEvent.keyDown(textarea, { key: 'Enter' });
  expect(onSubmit).toHaveBeenCalledWith('Hello');
});

test('Shift+Enter does NOT submit (inserts a newline)', () => {
  const onSubmit = vi.fn();
  const session = { turns: [], current_stage: 'role_identity' };
  render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  const textarea = screen.getByRole('textbox');
  fireEvent.change(textarea, { target: { value: 'Hello' } });
  fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
  expect(onSubmit).not.toHaveBeenCalled();
});

// ── Closed sessions ───────────────────────────────────────────────────────
// NEXUS-23: after finishing the intake the composer stayed live, so typing and
// pressing Send did nothing visible — the request 400s with
// INTAKE_SESSION_CLOSED. The composer must show the session is closed instead
// of accepting input it cannot deliver.
describe('ChatPane composer on a closed session', () => {
  const baseSession = (status) => ({
    id: 's1',
    status,
    current_stage: 'role_identity',
    turns: [{ turn_index: 0, role: 'agent', content: 'Hello' }],
    evidence: {},
    suggestions: {},
  });

  test('an in-progress session has a usable composer', () => {
    render(<ChatPane session={baseSession('in_progress')} pending={false} onSubmit={vi.fn()} />);
    expect(screen.getByRole('textbox')).not.toBeDisabled();
  });

  test.each(['finalized', 'abandoned'])('a %s session disables the composer', (status) => {
    render(<ChatPane session={baseSession(status)} pending={false} onSubmit={vi.fn()} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  test('a closed session explains why input is unavailable', () => {
    render(<ChatPane session={baseSession('finalized')} pending={false} onSubmit={vi.fn()} />);
    expect(screen.getByText(i18n.t('admin:agentIntake.chat.sessionClosed'))).toBeInTheDocument();
  });

  test('a closed session never calls onSubmit, even via the Enter key', () => {
    const onSubmit = vi.fn();
    render(<ChatPane session={baseSession('finalized')} pending={false} onSubmit={onSubmit} />);
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'another answer' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

// BUG-13: a failed turn (502 / 409 INTAKE_TURN_IN_PROGRESS) dropped the typed
// text silently. The composer must give it back and show the error.
test('restores the draft and shows the error when a turn fails', async () => {
  const onSubmit = vi.fn().mockResolvedValue(false);
  const session = { turns: [], current_stage: 'role_identity', status: 'in_progress' };
  const { rerender } = render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Team Lead' } });
  fireEvent.click(screen.getByRole('button', { name: /send/i }));
  await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('Team Lead'));
  rerender(<ChatPane session={session} pending={false} onSubmit={onSubmit} errorMessage="The assistant is still answering" />);
  expect(screen.getByRole('alert')).toHaveTextContent('The assistant is still answering');
});

test('keeps the composer empty after a successful turn', async () => {
  const onSubmit = vi.fn().mockResolvedValue(true);
  const session = { turns: [], current_stage: 'role_identity', status: 'in_progress' };
  render(<ChatPane session={session} pending={false} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Team Lead' } });
  fireEvent.click(screen.getByRole('button', { name: /send/i }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(screen.getByRole('textbox')).toHaveValue('');
});
