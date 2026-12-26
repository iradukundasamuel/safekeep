import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { Act, Form } from '../components/Action';
import Dashboard from './Dashboard';
import { api } from '../lib/api';
import { initials, money, size } from '../lib/format';

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'gauge' },
  { id: 'documents', label: 'My documents', icon: 'folder-open' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'requests', label: 'Upgrade requests', icon: 'circle-up' },
  { id: 'limits', label: 'Storage limits', icon: 'hard-drive' },
  { id: 'payments', label: 'Payments', icon: 'credit-card' },
  { id: 'contact', label: 'Contact number', icon: 'phone' },
  { id: 'system', label: 'System', icon: 'power-off' },
  { id: 'account', label: 'Account', icon: 'user-gear' },
];

const NAMES = { pesapal: 'Pesapal', mtn: 'MTN Mobile Money', airtel: 'Airtel Money' };
const KEYS = {
  pesapal: ['consumer_key', 'consumer_secret'],
  mtn: ['subscription_key', 'api_user', 'api_key'],
  airtel: ['client_id', 'client_secret'],
};

/* ---------- payments ---------- */

function Payments({ run }) {
  const [info, setInfo] = useState(null);

  const refresh = () => api('/admin/pay').then(setInfo);

  useEffect(() => {
    run(refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async (url, body) => {
    await api(url, 'PUT', body);
    await refresh();
  };

  if (!info) return <p className="muted">Loading payment settings…</p>;

  return (
    <div className="admin-section">
      <div className="card">
        <div className="card-head">
          <h2>Upgrade price</h2>
          <span className="badge">{money(info.price)}</span>
        </div>
        <div className="card-body">
          <Form
            className="form-grid"
            run={run}
            label="Save price"
            busy="Saving…"
            done="Price saved"
            task={data => send('/admin/price', { price: Number(data.get('price')) })}
          >
            <label className="field">
              <span className="label">Upgrade price (RWF)</span>
              <input
                className="input"
                name="price"
                type="number"
                min="100"
                defaultValue={info.price}
              />
            </label>
          </Form>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Mobile money gateways</h2>
        </div>
        <div className="card-body">
          <p className="muted" style={{ fontSize: '0.875rem' }}>
            {info.saved.length
              ? 'Users pay through the services saved below.'
              : `No keys saved, so users send money to ${info.number} and enter a transaction ID.`}
          </p>
        </div>
      </div>

      {Object.entries(KEYS).map(([name, fields]) => (
        <div className="card" key={name}>
          <div className="card-head">
            <h2>{NAMES[name]}</h2>
            {info.saved.includes(name) ? (
              <span className="badge ok">
                <Icon name="check" /> Keys saved
              </span>
            ) : (
              <span className="badge">Not connected</span>
            )}
          </div>
          <div className="card-body">
            <Form
              className="gateway"
              run={run}
              label="Save keys"
              busy="Saving…"
              done={`${NAMES[name]} keys saved`}
              task={async (data, form) => {
                await send('/admin/gateway/' + name, Object.fromEntries(data));
                form.reset();
              }}
              after={
                info.saved.includes(name) && (
                  <Act
                    className="btn danger sm"
                    run={run}
                    busy="Removing…"
                    done={`${NAMES[name]} keys removed`}
                    start={() => () => send('/admin/gateway/' + name, { remove: true })}
                  >
                    Remove keys
                  </Act>
                )
              }
            >
              {fields.map(key => (
                <label className="field" key={key}>
                  <span className="label">{key.replaceAll('_', ' ')}</span>
                  <input
                    className="input"
                    name={key}
                    type="password"
                    autoComplete="new-password"
                    required
                  />
                </label>
              ))}
              <label className="check">
                <input name="live" type="checkbox" /> Real payments (leave off for testing)
              </label>
            </Form>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- users ---------- */

function UserRow({ user, run, onSet, onDelete }) {
  return (
    <div className="user-row">
      <span className="avatar">{initials(user.name || user.email)}</span>
      <div className="user-main">
        <strong>{user.name || user.email}</strong>
        {user.name && <span>{user.email}</span>}
        <span>
          {user.country}, {user.phone} · {user.count} files · {size(user.used)} of {user.limit} MB ·{' '}
          {user.plan} plan
        </span>
        {user.paid ? <span>{user.paid}</span> : null}
      </div>

      <div className="user-actions">
        {user.blocked ? <span className="badge bad">Blocked</span> : null}
        {user.upgrade_requested ? (
          <>
            <Act
              className="btn sm"
              run={run}
              busy="Approving…"
              done="Upgrade approved"
              start={() => onSet(user, { plan: 'pro', upgrade_requested: 0 })}
            >
              Approve
            </Act>
            <Act
              className="btn sm ghost"
              run={run}
              busy="Declining…"
              done="Upgrade declined"
              start={() => onSet(user, { upgrade_requested: 0 })}
            >
              Decline
            </Act>
          </>
        ) : null}

        <Act
          className="btn sm ghost"
          run={run}
          busy="Moving…"
          done={`${user.email} moved to ${user.plan === 'pro' ? 'free' : 'upgrade'}`}
          start={() =>
            onSet(user, { plan: user.plan === 'pro' ? 'free' : 'pro', upgrade_requested: 0 })
          }
        >
          {user.plan === 'pro' ? 'Move to free' : 'Move to upgrade'}
        </Act>

        <Act
          className="btn sm ghost"
          run={run}
          busy="Saving…"
          done="Storage space updated"
          start={() => {
            const value = window.prompt(
              'Custom MB for this user (leave empty to use the plan limit)',
              user.custom_mb ?? '',
            );
            return value !== null && onSet(user, { custom_mb: value.trim() ? Number(value) : null });
          }}
        >
          Set MB
        </Act>

        <Act
          className="btn sm ghost"
          run={run}
          busy={user.blocked ? 'Unblocking…' : 'Blocking…'}
          done={`${user.email} ${user.blocked ? 'unblocked' : 'blocked'}`}
          start={() => onSet(user, { blocked: !user.blocked })}
        >
          {user.blocked ? 'Unblock' : 'Block'}
        </Act>

        <Act
          className="btn sm danger"
          run={run}
          busy="Deleting…"
          done={`${user.email} deleted`}
          start={() =>
            window.confirm(`Delete ${user.email} and all their files?`) && onDelete
          }
        >
          Delete
        </Act>
      </div>
    </div>
  );
}

/* ---------- shell ---------- */

export default function Admin({ me, data, run, error, onSignOut }) {
  const [tab, setTab] = useState('overview');
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const waiting = data.users.filter(user => user.upgrade_requested);
  const totalUsed = data.users.reduce((n, user) => n + Number(user.used || 0), 0);
  const totalFiles = data.users.reduce((n, user) => n + Number(user.count || 0), 0);

  const set = (user, body) => () => api('/admin/users/' + user.id, 'PUT', body);
  const remove = user => () => api('/admin/users/' + user.id, 'DELETE');

  const current = TABS.find(item => item.id === tab);

  return (
    <div className="admin">
      <div className="admin-topbar">
        <img src="/logo.svg" alt="" width="24" height="24" />
        <strong>SafeKeep</strong>
        <button type="button" aria-label="Open menu" onClick={() => setMenu(true)}>
          <Icon name="bars" />
        </button>
      </div>

      {menu && <div className="drawer-scrim" onClick={() => setMenu(false)} />}

      <nav className={menu ? 'admin-nav open' : 'admin-nav'} aria-label="Admin">
        <span className="brand">
          <img src="/logo.svg" alt="" />
          <span>
            SafeKeep
            <small>Admin</small>
          </span>
        </span>

        <p className="admin-nav-label">Manage</p>
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            className="admin-link"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => {
              setTab(item.id);
              setMenu(false);
            }}
          >
            <Icon name={item.icon} />
            {item.label}
            {item.id === 'requests' && waiting.length > 0 && (
              <span className="pill">{waiting.length}</span>
            )}
          </button>
        ))}

        <div className="admin-nav-foot">
          <button type="button" className="admin-link" onClick={onSignOut}>
            <Icon name="right-from-bracket" /> Sign out
          </button>
        </div>
      </nav>

      <main className="admin-main">
        <header className="admin-head">
          <div>
            <p className="eyebrow">Admin console</p>
            <h1>{current?.label}</h1>
            <p>
              {tab === 'overview' && 'A quick read on the whole vault.'}
              {tab === 'documents' && 'Your own files, kept the same way as everyone else.'}
              {tab === 'users' && `${data.users.length} accounts in total.`}
              {tab === 'requests' && `${waiting.length} waiting for approval.`}
              {tab === 'limits' && 'Default space for each plan.'}
              {tab === 'payments' && 'Price and mobile money connections.'}
              {tab === 'contact' && 'The number users see on the contact page.'}
              {tab === 'system' && 'Turn the service on or off for everyone.'}
              {tab === 'account' && 'Your own login details.'}
            </p>
          </div>
          <span className="badge accent">
            <Icon name="shield-halved" /> {me.email}
          </span>
        </header>

        {error && (
          <p className="notice bad" role="alert" style={{ marginBottom: '1.25rem' }}>
            <Icon name="circle-exclamation" />
            <span>{error}</span>
          </p>
        )}

        {tab === 'overview' && (
          <div className="admin-section wide">
            <div className="stat-grid">
              <div className="stat">
                <span className="stat-label">
                  <Icon name="users" /> Users
                </span>
                <span className="stat-value">{data.users.length}</span>
                <span className="stat-note">
                  {data.users.filter(user => user.plan === 'pro').length} on the upgrade plan
                </span>
              </div>
              <div className="stat">
                <span className="stat-label">
                  <Icon name="database" /> Stored
                </span>
                <span className="stat-value">{size(totalUsed)}</span>
                <span className="stat-note">across every account</span>
              </div>
              <div className="stat">
                <span className="stat-label">
                  <Icon name="file" /> Files
                </span>
                <span className="stat-value">{totalFiles}</span>
                <span className="stat-note">documents kept safe</span>
              </div>
              <div className="stat">
                <span className="stat-label">
                  <Icon name="clock" /> Waiting
                </span>
                <span className="stat-value">{waiting.length}</span>
                <span className="stat-note">upgrade requests</span>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <h2>Latest upgrade requests</h2>
                <button type="button" className="btn sm ghost" onClick={() => setTab('requests')}>
                  View all
                </button>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {waiting.length ? (
                  <div className="user-list">
                    {waiting.slice(0, 3).map(user => (
                      <UserRow
                        key={user.id}
                        user={user}
                        run={run}
                        onSet={set}
                        onDelete={remove(user)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ padding: '1.25rem', fontSize: '0.875rem' }}>
                    No upgrade requests right now.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'documents' && <Dashboard me={me} run={run} />}

        {(tab === 'users' || tab === 'requests') && (
          <div className="admin-section wide">
            <div className="card">
              <div className="card-head">
                <h2>{tab === 'users' ? 'All users' : 'Waiting for approval'}</h2>
                <span className="badge">
                  {tab === 'users' ? data.users.length : waiting.length}
                </span>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {(tab === 'users' ? data.users : waiting).length ? (
                  <div className="user-list">
                    {(tab === 'users' ? data.users : waiting).map(user => (
                      <UserRow
                        key={user.id}
                        user={user}
                        run={run}
                        onSet={set}
                        onDelete={remove(user)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ padding: '1.25rem', fontSize: '0.875rem' }}>
                    No upgrade requests right now.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'limits' && (
          <div className="admin-section">
            <div className="card">
              <div className="card-head">
                <h2>Plan storage</h2>
              </div>
              <div className="card-body">
                <Form
                  className="form-grid two"
                  run={run}
                  label="Save limits"
                  busy="Saving…"
                  done="Storage limits saved"
                  task={data =>
                    api('/admin/settings', 'PUT', {
                      free_mb: Number(data.get('free')),
                      pro_mb: Number(data.get('pro')),
                    })
                  }
                >
                  <label className="field">
                    <span className="label">Free plan (MB)</span>
                    <input
                      className="input"
                      name="free"
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      required
                      defaultValue={data.settings.free_mb}
                    />
                  </label>
                  <label className="field">
                    <span className="label">Upgrade plan (MB)</span>
                    <input
                      className="input"
                      name="pro"
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      required
                      defaultValue={data.settings.pro_mb}
                    />
                  </label>
                </Form>
              </div>
            </div>
          </div>
        )}

        {tab === 'payments' && <Payments run={run} />}

        {tab === 'contact' && (
          <div className="admin-section">
            <div className="card">
              <div className="card-head">
                <h2>Contact and WhatsApp number</h2>
              </div>
              <div className="card-body">
                <Form
                  className="form-grid"
                  run={run}
                  label="Save number"
                  busy="Saving…"
                  done="Contact number saved"
                  task={data => api('/admin/contact', 'PUT', { phone: data.get('phone') })}
                >
                  <label className="field">
                    <span className="label">Phone number</span>
                    <input
                      className="input"
                      name="phone"
                      type="tel"
                      defaultValue={data.settings.contact_phone}
                      required
                    />
                  </label>
                </Form>
              </div>
            </div>
          </div>
        )}

        {tab === 'system' && (
          <div className="admin-section">
            <div className="card">
              <div className="card-head">
                <h2>Service availability</h2>
                <span className={data.settings.enabled ? 'badge ok' : 'badge bad'}>
                  {data.settings.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div className="card-body">
                <p className="muted" style={{ fontSize: '0.875rem' }}>
                  {data.settings.enabled
                    ? 'Users can sign up, sign in and use their documents.'
                    : 'Only admins can sign in. User files are kept exactly as they are.'}
                </p>
              </div>
              <div className="card-foot">
                <Act
                  className={data.settings.enabled ? 'btn danger' : 'btn'}
                  run={run}
                  busy={data.settings.enabled ? 'Disabling…' : 'Enabling…'}
                  done={data.settings.enabled ? 'System disabled' : 'System enabled'}
                  start={() =>
                    window.confirm(
                      data.settings.enabled
                        ? 'Disable SafeKeep for all users?'
                        : 'Enable SafeKeep for all users?',
                    ) && (() => api('/admin/system', 'PUT', { enabled: !data.settings.enabled }))
                  }
                >
                  {data.settings.enabled ? 'Disable system' : 'Enable system'}
                </Act>
              </div>
            </div>
          </div>
        )}

        {tab === 'account' && (
          <div className="admin-section">
            <div className="card">
              <div className="card-head">
                <h2>Your login details</h2>
              </div>
              <div className="card-body">
                <Form
                  className="form-grid"
                  run={run}
                  label="Save changes"
                  busy="Saving…"
                  done="Your login details were changed"
                  task={async (data, form) => {
                    if (data.get('password') !== data.get('repeat')) {
                      throw new Error('The new passwords do not match');
                    }
                    const result = await api('/admin/account', 'PUT', Object.fromEntries(data));
                    localStorage.setItem('token', result.token);
                    form.current.value = '';
                    form.password.value = '';
                    form.repeat.value = '';
                  }}
                >
                  <label className="field">
                    <span className="label">Email</span>
                    <input
                      className="input"
                      name="email"
                      type="email"
                      autoComplete="username"
                      defaultValue={me.email}
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="label">Current password</span>
                    <input
                      className="input"
                      name="current"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="label">New password (leave empty to keep it)</span>
                    <input
                      className="input"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      minLength="8"
                    />
                  </label>
                  <label className="field">
                    <span className="label">Repeat new password</span>
                    <input
                      className="input"
                      name="repeat"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                </Form>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
