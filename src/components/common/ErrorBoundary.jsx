import { Component } from 'react';
import { withTranslation } from 'react-i18next';

/**
 * Catches render-time errors in the subtree and shows a styled fallback.
 * Class component is required — hooks cannot implement error boundaries.
 * `withTranslation` HOC provides a `t` prop so we can translate the fallback
 * UI even though we can't use the `useTranslation` hook here.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface in dev; a monitoring hook (e.g. Sentry) can be wired here later.
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info);
    }
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    const { t } = this.props;
    const rawMessage = this.state.error?.message || '';
    // Failed lazy-route chunk loads (stale deploy / flaky network) produce
    // opaque "Unable to preload CSS for ..." / "Failed to fetch dynamically
    // imported module" strings. Don't show those to users — and for this class
    // a plain re-render can't recover (the rejected import() is memoized), so a
    // hard reload is the only real fix.
    const isChunkError = /preload|dynamically imported module|importing a module|chunk/i.test(rawMessage);
    const message = isChunkError
      ? t('errorBoundary.chunkMessage')
      : (rawMessage || t('errorBoundary.fallbackMessage'));

    return (
      <div
        role="alert"
        className="min-h-screen flex items-center justify-center px-6"
        style={{ backgroundColor: 'var(--surface-base)' }}
      >
        <div className="max-w-md w-full rounded-xl border border-[var(--divider)] bg-transparent p-8 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full border border-rose-400/20 bg-rose-400/10"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h1 className="text-sm font-semibold tracking-wide text-[var(--text-secondary)] mb-2">
            {t('errorBoundary.heading')}
          </h1>
          <p className="text-xs text-[var(--text-faint)] mb-6 break-words">{message}</p>
          <div className="flex items-center justify-center gap-2">
            {!isChunkError && (
              <button
                type="button"
                onClick={this.handleReset}
                className="px-3 py-1.5 rounded-md text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--divider)] hover:bg-transparent transition-colors"
              >
                {t('errorBoundary.tryAgain')}
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="px-3 py-1.5 rounded-md text-[11px] font-semibold text-black transition-colors"
              style={{ backgroundColor: '#2DB4A5' }}
            >
              {t('errorBoundary.reloadPage')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default withTranslation('common')(ErrorBoundary);
