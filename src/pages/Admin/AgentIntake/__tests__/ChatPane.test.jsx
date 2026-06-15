import { render, screen, fireEvent } from '@testing-library/react';
import { vi, beforeAll } from 'vitest';
import i18n from '@/i18n';
import { ChatPane } from '../ChatPane';

beforeAll(() => {
  i18n.changeLanguage('en');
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
