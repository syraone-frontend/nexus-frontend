import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import i18n from '@/i18n';
import ConfirmHost from '../ConfirmHost';
import { confirmDialog } from '@/store/confirmStore';

// F-23: native window.confirm/alert can't be translated, styled or mirrored
// for RTL, and block the page. confirmDialog() is the in-app replacement.
describe('confirmDialog + ConfirmHost', () => {
  beforeEach(async () => { await i18n.changeLanguage('en'); });

  it('shows the message and resolves true on confirm', async () => {
    render(<ConfirmHost />);
    let result;
    act(() => { confirmDialog('Delete this blueprint?').then((r) => { result = r; }); });

    expect(await screen.findByText('Delete this blueprint?')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: i18n.t('common:confirmDialog.confirm') })); });

    expect(result).toBe(true);
    expect(screen.queryByText('Delete this blueprint?')).not.toBeInTheDocument();
  });

  it('resolves false on cancel', async () => {
    render(<ConfirmHost />);
    let result;
    act(() => { confirmDialog('Leave without saving?').then((r) => { result = r; }); });

    await screen.findByText('Leave without saving?');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: i18n.t('common:confirmDialog.cancel') })); });

    expect(result).toBe(false);
  });

  it('resolves false on Escape', async () => {
    render(<ConfirmHost />);
    let result;
    act(() => { confirmDialog('Void this session?').then((r) => { result = r; }); });

    const dialog = await screen.findByRole('dialog');
    await act(async () => { fireEvent.keyDown(dialog, { key: 'Escape' }); });

    expect(result).toBe(false);
  });

  it('uses a custom confirm label', async () => {
    render(<ConfirmHost />);
    act(() => { confirmDialog('Remove reviewer?', { confirmLabel: 'Remove' }); });
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });
});
