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
        style={{ backgroundColor: 'var(--sy-bg)' }}
      >
        <div className="max-w-md w-full rounded-[26px] border border-sy-rim bg-sy-glass shadow-[var(--sy-shadow)] p-8 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--sy-tomato)_14%,transparent)] text-sy-bad"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h1 className="text-[20px] font-bold tracking-[-.015em] text-sy-text mb-2">
            {t('errorBoundary.heading')}
          </h1>
          <p className="text-[13px] text-sy-muted mb-6 break-words">{message}</p>
          <div className="flex items-center justify-center gap-2">
            {!isChunkError && (
              <button
                type="button"
                onClick={this.handleReset}
                className="h-[42px] px-[18px] rounded-full text-[13.5px] font-semibold text-sy-text border border-sy-line-2 bg-sy-glass hover:bg-sy-glass-2 transition-colors"
              >
                {t('errorBoundary.tryAgain')}
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="h-[42px] px-[18px] rounded-full text-[13.5px] font-semibold bg-sy-ink text-sy-on-ink hover:brightness-[1.15] dark:hover:brightness-[.92] transition-[filter]"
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
