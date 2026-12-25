import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { api } from '../lib/api';

export default function Auth({ joining, onDone, demo }) {
  const [join, setJoin] = useState(!!joining);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [show, setShow] = useState(false);

  // After five seconds, explain the wait: a sleeping server takes about a minute to start.
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [busy]);

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      const result = await api(join ? '/register' : '/login', 'POST', data);
      localStorage.setItem('token', result.token);
      await onDone(join ? 'Your account was created' : 'You are signed in');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const pick = value => {
    setJoin(value);
    setError('');
  };

  return (
    <div className="auth">
      <aside className="auth-aside">
        <span className="brand" style={{ margin: 0, color: 'var(--on-ink)' }}>
          <img src="/logo.svg" alt="" />
          SafeKeep
        </span>

        <div>
          <h2>Your papers, kept safe.</h2>
          <p>
            Sign in to reach your IDs, certificates and contracts from any device — no drawer, no
            folder, no searching.
          </p>
        </div>

        <blockquote className="auth-quote">
          “The documents you cannot replace should not live in a place you can lose.”
          <span>SafeKeep</span>
        </blockquote>
      </aside>

      <div className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <div>
            <p className="eyebrow">{join ? 'New here' : 'Welcome back'}</p>
            <h1 style={{ marginTop: '0.6rem' }}>{join ? 'Create your account' : 'Sign in'}</h1>
            <p className="lede" style={{ marginTop: '0.5rem' }}>
              {join
                ? 'One account, every device, all your documents in one place.'
                : 'Enter your details to open your vault.'}
            </p>
          </div>

          <div className="tabs" role="tablist" aria-label="Sign in or create account">
            <button
              type="button"
              role="tab"
              aria-pressed={!join}
              disabled={busy}
              onClick={() => pick(false)}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-pressed={join}
              disabled={busy}
              onClick={() => pick(true)}
            >
              Create account
            </button>
          </div>

          {join && (
            <label className="field">
              <span className="label">Full names</span>
              <span className="input-icon">
                <Icon name="user" />
                <input
                  className="input"
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  placeholder="Eric Niyonsaba"
                  required
                />
              </span>
            </label>
          )}

          <label className="field">
            <span className="label">Email</span>
            <span className="input-icon">
              <Icon name="envelope" />
              <input
                className="input"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </span>
          </label>

          <label className="field">
            <span className="label">Password</span>
            <span className="pw-wrap">
              <input
                className="input"
                name="password"
                type={show ? 'text' : 'password'}
                minLength={join ? 12 : 1}
                autoComplete={join ? 'new-password' : 'current-password'}
                placeholder={join ? 'At least 12 characters' : 'Your password'}
                required
              />
              <button
                type="button"
                className="pw-toggle"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(v => !v)}
              >
                <Icon name={show ? 'eye-slash' : 'eye'} />
              </button>
            </span>
          </label>

          {join && (
            <div className="pair">
              <label className="field">
                <span className="label">Country</span>
                <input
                  className="input"
                  name="country"
                  autoComplete="country-name"
                  placeholder="Rwanda"
                  required
                />
              </label>
              <label className="field">
                <span className="label">Phone number</span>
                <input
                  className="input"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+250 7XX XXX XXX"
                  required
                />
              </label>
            </div>
          )}

          {error && (
            <p className="notice bad" role="alert">
              <Icon name="circle-exclamation" />
              <span>{error}</span>
            </p>
          )}

          <button className="btn block" disabled={busy} aria-busy={busy}>
            <Icon name={busy ? 'spinner' : join ? 'user-plus' : 'right-to-bracket'} spin={busy} />
            {busy ? (join ? 'Creating account…' : 'Signing in…') : join ? 'Create account' : 'Sign in'}
          </button>

          {slow && (
            <p className="notice" role="status">
              <Icon name="clock" />
              <span>The server is starting. This can take about a minute.</span>
            </p>
          )}

          {demo && (
            <p className="notice" role="note">
              <Icon name="circle-info" />
              <span>
                Demo mode is on. Use an existing demo account, or use{' '}
                <strong>demo@safekeep.rw</strong> / <strong>demo1234</strong>. Administrators can use{' '}
                <strong>admin@safekeep.rw</strong> / <strong>admin1234</strong>.
              </span>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
