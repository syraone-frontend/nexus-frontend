import { create } from 'zustand';

/**
 * In-app replacement for window.confirm, rendered by <ConfirmHost />.
 *
 *   if (!(await confirmDialog(t('x.deleteConfirm'), { destructive: true }))) return;
 *
 * One dialog at a time: a new request answers a pending one with `false`.
 */
const useConfirmStore = create((set, get) => ({
  request: null, // { message, confirmLabel, destructive, resolve }

  open: (request) => {
    get().request?.resolve(false);
    set({ request });
  },

  answer: (value) => {
    const { request } = get();
    if (!request) return;
    set({ request: null });
    request.resolve(value);
  },
}));

export function confirmDialog(message, { confirmLabel, destructive = false } = {}) {
  return new Promise((resolve) => {
    useConfirmStore.getState().open({ message, confirmLabel, destructive, resolve });
  });
}

export default useConfirmStore;
