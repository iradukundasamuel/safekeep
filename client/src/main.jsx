import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import '@fortawesome/fontawesome-free/css/brands.min.css';
import './styles.css';

const Icon = ({ name }) => <i className={`fa-solid fa-${name} fa-fw`} aria-hidden="true" />;

const size = b => b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

async function api(url, method = 'GET', body) {
  const form = body instanceof FormData;
  const r = await fetch('/api' + url, { method, body: form ? body : body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + localStorage.token, ...(!form && { 'Content-Type': 'application/json' }) } });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Request failed');
  return r.headers.get('content-disposition') ? r.blob() : r.json();
}

function Vault({ used, limit }) {
  const cells = 50, filled = used / limit * cells;
  return <section className="vault">
    <h2>{size(used)} <small>of {size(limit)} used</small></h2>
    <div className="cells" role="meter" aria-valuenow={used} aria-valuemax={limit} aria-label="Storage used">
      {Array.from({ length: cells }, (_, i) =>
        <i key={i}><b style={{ width: Math.max(0, Math.min(1, filled - i)) * 100 + '%' }} /></i>)}
    </div>
    <p>{size(Math.max(0, limit - used))} free</p>
  </section>;
}

// Rwandan numbers starting with 0 need the 250 country code for WhatsApp
const whatsapp = phone => 'https://wa.me/' + phone.replace(/\D/g, '').replace(/^0/, '250') + '?text=' + encodeURIComponent('Hello, I have a question about SafeKeep.');

function Home({ start }) {
  return <div className="home">
    <h1>Keep your important documents in one safe place.</h1>
    <p>SafeKeep stores your IDs, certificates and contracts online, so you can view or download them whenever you need them.</p>
    <div className="actions">
      <button className="main" onClick={() => start(true)}>Create account</button>
      <button onClick={() => start(false)}>Sign in</button>
    </div>
    <div className="features">
      <div><h3>Upload</h3><p>Add your documents and see how much space each one uses.</p></div>
      <div><h3>View any time</h3><p>Open PDFs, images and text files, or download any file.</p></div>
      <div><h3>Grow when needed</h3><p>Start with free space and ask for an upgrade when it fills up.</p></div>
    </div>
  </div>;
}

function Contact({ phone }) {
  return <div className="home">
    <h1>Contact us</h1>
    {phone ? <>
      <p>Questions about your account or an upgrade? Call or message us on <a href={'tel:' + phone.replace(/\s/g, '')}>{phone}</a>.</p>
      <div className="actions"><a className="wa" href={whatsapp(phone)} target="_blank" rel="noreferrer"><i className="fa-brands fa-whatsapp" aria-hidden="true" />Text us on WhatsApp</a></div>
    </> : <p>The contact number is not available right now.</p>}
  </div>;
}

function Auth({ done, joining }) {
  const [join, setJoin] = useState(joining), [error, setError] = useState('');
  const [busy, setBusy] = useState(false), [slow, setSlow] = useState(false);
  const [show, setShow] = useState(false);
  // after 5 seconds, explain the wait: a sleeping server takes about a minute to start
  useEffect(() => {
    if (!busy) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [busy]);
  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    setError(''); setBusy(true);
    try {
      const r = await api(join ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target)));
      localStorage.token = r.token; await done();
    } catch (x) { setError(x.message); }
    setBusy(false);
  };
  const pick = value => { setJoin(value); setError(''); };
  const field = (label, icon, props, extra) => <label>{label}
    <span className="field"><Icon name={icon} /><input {...props} />{extra}</span></label>;
  return <div className="auth">
    <h1>Your papers, kept safe.</h1>
    <form onSubmit={submit}>
      <div className="switch">
        <button type="button" aria-pressed={!join} disabled={busy} onClick={() => pick(false)}>Sign in</button>
        <button type="button" aria-pressed={join} disabled={busy} onClick={() => pick(true)}>Create account</button>
      </div>
      {join && field('Full names', 'user', { name: 'name', autoComplete: 'name', minLength: 2, maxLength: 100, required: true })}
      {field('Email', 'envelope', { name: 'email', type: 'email', autoComplete: 'email', required: true })}
      {field('Password', 'lock', { name: 'password', type: show ? 'text' : 'password', minLength: join ? 8 : 1,
        autoComplete: join ? 'new-password' : 'current-password', required: true },
        <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={e => { e.preventDefault(); setShow(!show); }}>
          <Icon name={show ? 'eye-slash' : 'eye'} /></button>)}
      {join && <>
        <small>Use at least 8 characters.</small>
        <div className="pair">
          {field('Country', 'globe', { name: 'country', autoComplete: 'country-name', required: true })}
          {field('Phone number', 'phone', { name: 'phone', type: 'tel', autoComplete: 'tel', placeholder: '+250 7XX XXX XXX', required: true })}
        </div></>}
      {error && <p className="error" role="alert"><Icon name="circle-exclamation" /> {error}</p>}
      <button className="main" disabled={busy} aria-busy={busy}>
        <Icon name={busy ? 'spinner fa-spin' : join ? 'user-plus' : 'right-to-bracket'} />{' '}
        {busy ? (join ? 'Creating account…' : 'Signing in…') : join ? 'Create account' : 'Sign in'}</button>
      {slow && <p role="status">The server is starting. This can take about a minute.</p>}
    </form>
  </div>;
}

// only these types are previewed, so an uploaded web page can never run inside the app
const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', txt: 'text/plain' };
const typeOf = name => TYPES[name.split('.').pop().toLowerCase()];

const NAMES = { pesapal: 'Pesapal', mtn: 'MTN MoMo', airtel: 'Airtel Money' };

function Pay({ me, run, back }) {
  const [info, setInfo] = useState(null);
  const refresh = () => api('/pay').then(setInfo);
  useEffect(() => { run(refresh); }, []);
  if (!info) return <p>Loading payment options</p>;
  const submit = e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    run(async () => {
      const r = await api('/pay', 'POST', body);
      if (r.url) location.href = r.url; else await refresh();
    });
  };
  const { last } = info;
  return <section className="pay">
    <button onClick={back}>Back to my files</button>
    <h2>Upgrade to {me.pro_mb} MB for {info.price.toLocaleString()} RWF</h2>
    {me.plan !== 'free' ? <p>Your upgrade is active.</p>
      : me.upgrade_requested ? <p>Payment sent. Your upgrade starts when the admin approves it.</p> : <form onSubmit={submit}>
      {info.methods.length ? <>
        <label>Pay with<select name="method">{info.methods.map(m => <option key={m} value={m}>{NAMES[m]}</option>)}</select></label>
        <label>Phone number that will pay<input name="phone" type="tel" defaultValue={me.phone} required /></label>
        <button className="main">Pay now</button>
      </> : <>
        <p>Send {info.price.toLocaleString()} RWF by mobile money to <strong>{info.number}</strong>, then enter the transaction ID from your message.</p>
        <label>Transaction ID<input name="txn" required /></label>
        <button className="main">I have paid</button>
      </>}
    </form>}
    {last && last.provider !== 'manual' && last.status !== 'paid' && me.plan === 'free' && (<p>Last payment: {last.status}. {last.status === 'pending' && <button onClick={() => run(async () => { await api(`/pay/${last.id}/check`, 'POST'); await refresh(); })}>Check payment</button>}</p>)}
  </section>;
}

function Files({ me, run }) {
  const [paying, setPaying] = useState(false);
  const [view, setView] = useState(null);
  const [uploading, setUploading] = useState(false), [message, setMessage] = useState('');
  // the success message disappears by itself after 4 seconds
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  const open = f => run(async () => {
    const type = typeOf(f.name), blob = await api('/files/' + f.id);
    setView(type === 'text/plain' ? { name: f.name, text: await blob.text() }
      : { name: f.name, type, url: URL.createObjectURL(new Blob([blob], { type })) });
  });
  const close = () => { if (view.url) URL.revokeObjectURL(view.url); setView(null); };
  const upload = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const data = new FormData(); data.append('file', f);
    setUploading(true); setMessage('');
    await run(async () => {
      await api('/files', 'POST', data);
      setMessage(`${f.name} uploaded successfully`);
    });
    setUploading(false);
  };
  // remembers which files are being downloaded or deleted, so each button can show it
  const [working, setWorking] = useState({});
  const act = async (f, kind, task, done) => {
    setWorking(w => ({ ...w, [f.id]: kind })); setMessage('');
    await run(async () => { await task(); setMessage(done); });
    setWorking(({ [f.id]: _, ...rest }) => rest);
  };
  const remove = f => confirm(`Delete ${f.name}?`)
    && act(f, 'delete', () => api('/files/' + f.id, 'DELETE'), `${f.name} deleted`);
  const download = f => act(f, 'download', async () => {
    const url = URL.createObjectURL(await api('/files/' + f.id));
    Object.assign(document.createElement('a'), { href: url, download: f.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, `${f.name} downloaded`);
  if (paying) return <Pay me={me} run={run} back={() => setPaying(false)} />;
  return <>
    {message && <p className="toast" role="status"><Icon name="circle-check" /> {message}</p>}
    {me.name && <h2>Hello, {me.name}</h2>}
    <Vault used={me.used} limit={me.limit} />
    <div className="actions">
      <label className="main upload" aria-busy={uploading}>
        <Icon name={uploading ? 'spinner fa-spin' : 'upload'} /> {uploading ? 'Uploading…' : 'Upload a document'}
        <input type="file" onChange={upload} disabled={uploading} /></label>
      {me.plan === 'free' && me.role !== 'admin' && <button onClick={() => setPaying(true)}>Upgrade to {me.pro_mb} MB</button>}
    </div>
    <h3>Your files ({me.files.length})</h3>
    {!me.files.length && <p>No documents yet. Upload your first one above.</p>}
    <ul>{me.files.map(f => <li key={f.id}>
      <div><strong>{f.name}</strong><span>{size(f.size)}, added {new Date(f.created_at).toLocaleDateString()}</span></div>
      {typeOf(f.name) && <button onClick={() => open(f)}>View</button>}
      <button disabled={!!working[f.id]} onClick={() => download(f)}>
        <Icon name={working[f.id] === 'download' ? 'spinner fa-spin' : 'download'} /> {working[f.id] === 'download' ? 'Downloading…' : 'Download'}</button>
      <button className="danger" disabled={!!working[f.id]} onClick={() => remove(f)}>
        <Icon name={working[f.id] === 'delete' ? 'spinner fa-spin' : 'trash'} /> {working[f.id] === 'delete' ? 'Deleting…' : 'Delete'}</button>
    </li>)}</ul>
    {view && <dialog ref={d => d && !d.open && d.showModal()} onClose={close}>
      <div className="bar"><strong>{view.name}</strong><button onClick={e => e.target.closest('dialog').close()}>Close</button></div>
      {view.text !== undefined ? <pre>{view.text}</pre>
        : view.type === 'application/pdf' ? <iframe src={view.url} title={view.name} />
        : <img src={view.url} alt={view.name} />}
    </dialog>}
  </>;
}

const ICONS = ['gauge', 'folder-open', 'users', 'circle-up', 'hard-drive', 'credit-card', 'phone', 'power-off'];
const TABS = ['Overview', 'My documents', 'Users', 'Upgrade requests', 'Storage limits', 'Payments', 'Contact number', 'System'];

const KEYS = { pesapal: ['consumer_key', 'consumer_secret'], mtn: ['subscription_key', 'api_user', 'api_key'], airtel: ['client_id', 'client_secret'] };

function Payments({ run }) {
  const [info, setInfo] = useState(null);
  const refresh = () => api('/admin/pay').then(setInfo);
  useEffect(() => { run(refresh); }, []);
  const send = (url, body) => run(async () => { await api(url, 'PUT', body); await refresh(); });
  if (!info) return null;
  return <>
    <form className="actions" onSubmit={e => { e.preventDefault(); send('/admin/price', { price: +new FormData(e.target).get('price') }); }}>
      <label>Upgrade price (RWF)<input name="price" type="number" min="100" defaultValue={info.price} /></label>
      <button className="main">Save price</button>
    </form>
    <p>{info.saved.length ? 'Users pay through the services saved below.' : `No keys saved, so users send money to ${info.number}.`}</p>
    {Object.entries(KEYS).map(([name, fields]) => <form className="gateway" key={name} onSubmit={e => {
      e.preventDefault(); const f = e.target; send('/admin/gateway/' + name, Object.fromEntries(new FormData(f))); f.reset(); }}>
      <h3>{NAMES[name]}{info.saved.includes(name) && ' (keys saved)'}</h3>
      {fields.map(k => <label key={k}>{k.replaceAll('_', ' ')}<input name={k} type="password" autoComplete="new-password" required /></label>)}
      <label><input name="live" type="checkbox" /> Real payments (leave off for testing)</label>
      <div className="actions"><button className="main">Save keys</button>
        {info.saved.includes(name) && <button type="button" className="danger" onClick={() => send('/admin/gateway/' + name, { remove: true })}>Remove keys</button>}</div>
    </form>)}
  </>;
}

function Admin({ me, data, run, error, children }) {
  const [tab, setTab] = useState('Overview');
  const waiting = data.users.filter(u => u.upgrade_requested);
  const saveContact = e => {
    e.preventDefault();
    const phone = new FormData(e.target).get('phone');
    run(() => api('/admin/contact', 'PUT', { phone }));
  };
  const save = e => {
    e.preventDefault();
    const d = new FormData(e.target);
    run(() => api('/admin/settings', 'PUT', { free_mb: +d.get('free'), pro_mb: +d.get('pro') }));
  };
  const set = (u, body) => run(() => api('/admin/users/' + u.id, 'PUT', body));
  const total = data.users.reduce((n, u) => n + u.used, 0);
  return <div className="admin">
    <nav aria-label="Admin">
      <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
      {TABS.map((t, i) => <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
        <Icon name={ICONS[i]} /> {t}{t === 'Upgrade requests' && waiting.length > 0 && ` (${waiting.length})`}</button>)}
      <div>{children}</div>
    </nav>
    <main>
    <h1>{tab}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {tab === 'Overview' && <div className="features">
      {[['Users', data.users.length], ['Stored', size(total)], ['Files', data.users.reduce((n, u) => n + Number(u.count), 0)], ['Waiting for upgrade', waiting.length]]
        .map(([label, value]) => <div key={label}><h2>{value}</h2><p>{label}</p></div>)}
    </div>}
    {tab === 'Storage limits' && <form className="actions" onSubmit={save}>
      <label>Free plan MB<input name="free" type="number" min="1" defaultValue={data.settings.free_mb} /></label>
      <label>Upgrade plan MB<input name="pro" type="number" min="1" defaultValue={data.settings.pro_mb} /></label>
      <button className="main">Save limits</button>
    </form>}
    {tab === 'My documents' && <Files me={me} run={run} />}
    {tab === 'System' && <>
      <p>The system is <strong>{data.settings.enabled ? 'enabled' : 'disabled'}</strong>. {data.settings.enabled
        ? 'Users can sign up, sign in and use their documents.' : 'Only admins can sign in. User files are kept.'}</p>
      <div className="actions"><button className={data.settings.enabled ? 'danger' : 'main'} onClick={() =>
        confirm(data.settings.enabled ? 'Disable SafeKeep for all users?' : 'Enable SafeKeep for all users?')
        && run(() => api('/admin/system', 'PUT', { enabled: !data.settings.enabled }))}>
        {data.settings.enabled ? 'Disable system' : 'Enable system'}</button></div>
    </>}
    {tab === 'Payments' && <Payments run={run} />}
    {tab === 'Contact number' && <form className="actions" onSubmit={saveContact}>
      <label>Contact and WhatsApp number<input name="phone" type="tel" defaultValue={data.settings.contact_phone} required /></label>
      <button className="main">Save number</button>
    </form>}
    {tab === 'Upgrade requests' && !waiting.length && <p>No upgrade requests right now.</p>}
    {(tab === 'Users' || tab === 'Upgrade requests') && <ul>{(tab === 'Users' ? data.users : waiting).map(u => <li key={u.id}>
      <div><strong>{u.name || u.email}</strong>
        {u.name && <span>{u.email}</span>}
        <span>{u.country}, {u.phone}. {u.count} files, {size(u.used)} of {u.limit} MB, {u.plan} plan</span>
        {!!u.upgrade_requested && u.paid && <span>{u.paid}</span>}</div>
      {!!u.upgrade_requested && <><button className="main" onClick={() => set(u, { plan: 'pro', upgrade_requested: 0 })}>Approve upgrade</button>
        <button onClick={() => set(u, { upgrade_requested: 0 })}>Decline</button></>}
      <button onClick={() => set(u, { plan: u.plan === 'pro' ? 'free' : 'pro', upgrade_requested: 0 })}>
        Move to {u.plan === 'pro' ? 'free' : 'upgrade'}</button>
      <button onClick={() => {
        const v = prompt('Custom MB for this user (leave empty to use the plan limit)', u.custom_mb ?? '');
        if (v !== null) set(u, { custom_mb: v.trim() ? +v : null });
      }}>Set MB</button>
      <button onClick={() => set(u, { blocked: !u.blocked })}>{u.blocked ? 'Unblock' : 'Block'}</button>
      <button className="danger" onClick={() => confirm(`Delete ${u.email} and all their files?`) && run(() => api('/admin/users/' + u.id, 'DELETE'))}>Delete</button>
    </li>)}</ul>}
    </main>
  </div>;
}

function App() {
  const [me, setMe] = useState(null), [admin, setAdmin] = useState(null), [error, setError] = useState('');
  const [page, setPage] = useState('home'), [joining, setJoining] = useState(false), [phone, setPhone] = useState('');
  const start = join => { setJoining(join); setPage('login'); };
  const [off, setOff] = useState(false);
  useEffect(() => { api('/contact').then(c => { setOff(!c.enabled); setPhone(c.phone); }).catch(() => {}); }, [me, page]);
  const [dark, setDark] = useState(localStorage.theme === 'dark');
  useEffect(() => { document.documentElement.dataset.theme = localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);
  const out = () => { localStorage.removeItem('token'); setMe(null); setAdmin(null); setError(''); setPage('home'); };
  const load = async () => {
    try {
      const u = await api('/me');
      if (u.role === 'admin') setAdmin(await api('/admin'));
      setMe(u);
    } catch { out(); }
  };
  useEffect(() => { if (localStorage.token) load(); }, []);
  const run = async fn => {
    setError('');
    try { await fn(); await load(); } catch (x) { setError(x.message); }
  };
  const theme = <button onClick={() => setDark(!dark)}><Icon name={dark ? 'sun' : 'moon'} /> {dark ? 'Light mode' : 'Dark mode'}</button>;
  if (me?.role === 'admin' && admin) return <Admin me={me} data={admin} run={run} error={error}>
    {theme}<button onClick={out}><Icon name="right-from-bracket" /> Sign out</button>
  </Admin>;
  return <>
    <header>
      <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
      <button className="link" onClick={() => setPage('home')}>{me ? 'My space' : 'Home'}</button>
      <button className="link" onClick={() => setPage('contact')}>Contact us</button>
      {!me && <button onClick={() => start(false)}>Sign in</button>}
      {theme}
      {me && <button onClick={out}>Sign out</button>}
    </header>
    <main>
      {off && <p className="error" role="status">SafeKeep is turned off for now. Please try again later.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {page === 'contact' ? <Contact phone={phone} />
        : !me ? (page === 'login' ? <Auth key={String(joining)} joining={joining} done={async () => { await load(); setPage('home'); }} /> : <Home start={start} />)
        : me.role === 'admin' ? null : <Files me={me} run={run} />}
    </main>
    <footer>
      <div className="cols">
        <div className="brand">
          <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
          <p>Your IDs, certificates and contracts, stored in one safe place.</p>
          {phone && <a className="wa" href={whatsapp(phone)} target="_blank" rel="noreferrer"><i className="fa-brands fa-whatsapp" aria-hidden="true" />Text us on WhatsApp</a>}
        </div>
        <nav aria-label="Footer">
          <h4>Quick links</h4>
          <button onClick={() => setPage('home')}>{me ? 'My space' : 'Home'}</button>
          <button onClick={() => setPage('contact')}>Contact us</button>
          {!me && <><button onClick={() => start(false)}>Sign in</button><button onClick={() => start(true)}>Create account</button></>}
        </nav>
        <div>
          <h4>Get in touch</h4>
          {phone && <a href={'tel:' + phone.replace(/\s/g, '')}>{phone}</a>}
          <a href="https://goprintechnologies.onrender.com" target="_blank" rel="noreferrer">goprintechnologies.onrender.com</a>
        </div>
      </div>
      <p className="legal">© {new Date().getFullYear()} SafeKeep. Built by <a href="https://goprintechnologies.onrender.com" target="_blank" rel="noreferrer">GoPrin Technologies</a></p>
    </footer>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
