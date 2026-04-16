import { create } from 'zustand';

let _id = 0;
const nextId = () => ++_id;

const DEFAULT_DURATION_MS = 4500;

const useToastStore = create((set, get) => ({
  toasts: [],

  push: (toast) => {
    const id = nextId();
    const entry = {
      id,
      type: toast.type || 'info',
      title: toast.title || null,
      message: toast.message || '',
      duration: toast.duration ?? DEFAULT_DURATION_MS,
    };
    set((s) => ({ toasts: [...s.toasts, entry] }));
    if (entry.duration > 0) {
      setTimeout(() => get().dismiss(id), entry.duration);
    }
    return id;
  },

  dismiss: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  clear: () => set({ toasts: [] }),
}));

export const toast = {
  success: (message, opts = {}) => useToastStore.getState().push({ type: 'success', message, ...opts }),
  error:   (message, opts = {}) => useToastStore.getState().push({ type: 'error',   message, ...opts }),
  info:    (message, opts = {}) => useToastStore.getState().push({ type: 'info',    message, ...opts }),
  warning: (message, opts = {}) => useToastStore.getState().push({ type: 'warning', message, ...opts }),
};

export default useToastStore;
