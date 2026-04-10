import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focused, setFocused] = useState(null);
  const { login, isLoading, error } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch {
      // error surfaced via store
    }
  };

  const inputBase = {
    width: '100%',
    height: 48,
    padding: '0 18px',
    borderRadius: 14,
    background: 'var(--nr-bg)',
    border: 'none',
    outline: 'none',
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--nr-fg)',
    fontFamily: 'inherit',
    boxShadow: 'var(--nr-pressed-sm)',
    transition: 'box-shadow 0.25s ease',
  };

  const inputFocused = {
    boxShadow:
      'inset -3px -3px 6px rgba(255,255,255,0.85), inset 3px 3px 6px rgba(183,198,215,0.45), 0 0 0 3px rgba(77, 212, 197, 0.18)',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--nr-bg)',
        position: 'relative',
        overflow: 'hidden',
        padding: 24,
      }}
    >
      {/* Atmospheric background glows */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '20%',
          left: '50%',
          transform: 'translate(-50%, -20%)',
          width: 620,
          height: 620,
          background:
            'radial-gradient(circle, rgba(77, 212, 197, 0.18) 0%, transparent 65%)',
          filter: 'blur(80px)',
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: '10%',
          left: '50%',
          transform: 'translate(-50%, 0)',
          width: 420,
          height: 420,
          background:
            'radial-gradient(circle, rgba(45, 180, 165, 0.1) 0%, transparent 65%)',
          filter: 'blur(60px)',
          pointerEvents: 'none',
        }}
      />

      {/* Login composition */}
      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420 }}>
        {/* Brand mark */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              margin: '0 auto 20px',
              background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
              display: 'grid',
              placeItems: 'center',
              boxShadow:
                '-6px -6px 16px rgba(255,255,255,0.95), 8px 8px 18px rgba(45,180,165,0.35), inset 2px 2px 4px rgba(255,255,255,0.4), inset -2px -2px 4px rgba(26,150,138,0.2)',
            }}
          >
            <span
              style={{
                fontSize: 32,
                fontWeight: 800,
                color: '#FFFFFF',
                letterSpacing: '-0.05em',
                lineHeight: 1,
              }}
            >
              N
            </span>
          </div>
          <h1
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: 'var(--nr-fg)',
              letterSpacing: '0.2em',
              margin: 0,
            }}
          >
            NEXUS
          </h1>
          <p
            style={{
              fontSize: 10.5,
              color: 'var(--nr-fg-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.22em',
              marginTop: 10,
              fontFamily: 'var(--font-mono, monospace)',
              fontWeight: 500,
            }}
          >
            Intelligence Platform
          </p>
        </div>

        {/* Form card */}
        <div
          style={{
            background: 'var(--nr-bg)',
            borderRadius: 28,
            padding: '36px 32px',
            boxShadow: 'var(--nr-raised-lg)',
          }}
        >
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && (
              <div
                role="alert"
                style={{
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: 'var(--nr-bg)',
                  boxShadow: 'var(--nr-pressed-sm)',
                  color: 'var(--nr-low)',
                  fontSize: 12.5,
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: 'var(--nr-low)',
                    boxShadow: '0 0 8px var(--nr-low)',
                    flexShrink: 0,
                  }}
                />
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                style={{
                  display: 'block',
                  fontSize: 10,
                  fontWeight: 600,
                  color: 'var(--nr-fg-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.16em',
                  marginBottom: 10,
                  marginLeft: 4,
                  fontFamily: 'var(--font-mono, monospace)',
                }}
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocused('email')}
                onBlur={() => setFocused(null)}
                placeholder="you@nexus.com"
                required
                autoComplete="email"
                style={{ ...inputBase, ...(focused === 'email' ? inputFocused : null) }}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                style={{
                  display: 'block',
                  fontSize: 10,
                  fontWeight: 600,
                  color: 'var(--nr-fg-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.16em',
                  marginBottom: 10,
                  marginLeft: 4,
                  fontFamily: 'var(--font-mono, monospace)',
                }}
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused(null)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
                style={{ ...inputBase, ...(focused === 'password' ? inputFocused : null) }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              style={{
                width: '100%',
                height: 52,
                marginTop: 8,
                borderRadius: 14,
                border: 'none',
                cursor: isLoading ? 'wait' : 'pointer',
                background: 'linear-gradient(135deg, #5DE0D1 0%, #2DB4A5 100%)',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                fontFamily: 'inherit',
                boxShadow:
                  '-4px -4px 12px rgba(255,255,255,0.9), 5px 5px 14px rgba(45,180,165,0.4), inset 1px 1px 2px rgba(255,255,255,0.4), inset -1px -1px 2px rgba(26,150,138,0.2)',
                opacity: isLoading ? 0.75 : 1,
                transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              onMouseEnter={(e) => {
                if (isLoading) return;
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow =
                  '-4px -4px 14px rgba(255,255,255,0.95), 7px 7px 18px rgba(45,180,165,0.5), inset 1px 1px 2px rgba(255,255,255,0.5)';
              }}
              onMouseLeave={(e) => {
                if (isLoading) return;
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow =
                  '-4px -4px 12px rgba(255,255,255,0.9), 5px 5px 14px rgba(45,180,165,0.4), inset 1px 1px 2px rgba(255,255,255,0.4), inset -1px -1px 2px rgba(26,150,138,0.2)';
              }}
            >
              {isLoading ? 'Authenticating…' : 'Sign In →'}
            </button>
          </form>
        </div>

        <p
          style={{
            textAlign: 'center',
            fontSize: 10,
            color: 'var(--nr-fg-faint)',
            marginTop: 28,
            letterSpacing: '0.1em',
            fontFamily: 'var(--font-mono, monospace)',
          }}
        >
          Governed Assessment Platform · v0.1.0
        </p>
      </div>
    </div>
  );
}
