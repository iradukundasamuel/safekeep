import { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import '@fortawesome/fontawesome-free/css/brands.min.css';
import './styles.css';

const Icon = ({ name }) => <i className={`fa-solid fa-${name} fa-fw`} aria-hidden="true" />;

const size = b => b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

async function api(url, method = 'GET', body, signal) {
  const form = body instanceof FormData;
  const r = await fetch('/api' + url, { method, signal, body: form ? body : body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + localStorage.token, ...(!form && { 'Content-Type': 'application/json' }) } });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Request failed');
  return r.headers.get('content-disposition') ? r.blob() : r.json();
}

// makes photos smaller before upload; other files are sent exactly as they are
async function shrink(file) {
  if (!['image/jpeg', 'image/webp'].includes(file.type)) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height)); // longest side 2000 pixels
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(done => canvas.toBlob(done, file.type, 0.8));
    return blob && blob.type === file.type && blob.size < file.size ? new File([blob], file.name, { type: file.type }) : file;
  } catch { return file; }
}

// a button that shows what it is doing; `start` returns the work to do, or nothing if the person cancels
function Act({ run, start, busy, done, icon, children, ...props }) {
  const [on, setOn] = useState(false);
  const click = async () => {
    const task = start();
    if (!task) return;
    setOn(true); await run(task, done); setOn(false);
  };
  return <button type="button" {...props} disabled={on} aria-busy={on} onClick={click}>
    {(on || icon) && <Icon name={on ? 'spinner fa-spin' : icon} />}{(on || icon) && ' '}{on ? busy : children}</button>;
}

// the same idea for forms
function Form({ run, task, busy, done, label, children, after, ...props }) {
  const [on, setOn] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (on) return;
    const form = e.target, data = new FormData(form);
    setOn(true); await run(() => task(data, form), done); setOn(false);
  };
  return <form {...props} onSubmit={submit}>{children}
    <button className="main" disabled={on} aria-busy={on}>{on && <Icon name="spinner fa-spin" />}{on && ' '}{on ? busy : label}</button>
    {after}</form>;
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

const Cards = ({ items }) => <div className="features">{items.map(([icon, title, text]) =>
  <div key={title}><Icon name={icon} /><h3>{title}</h3><p>{text}</p></div>)}</div>;

function Home({ start }) {
  return <div className="landing">
    <section className="band night"><div className="wrap intro">
      <div>
        <h1>Keep your important documents in one safe place.</h1>
        <p>SafeKeep stores your IDs, certificates and contracts online, so you can view or download them whenever you need them.</p>
        <div className="actions">
          <button className="light round" onClick={() => start(true)}>Create account</button>
          <button className="ghost round" onClick={() => start(false)}>Sign in</button>
        </div>
      </div>
      <div className="safebox" aria-hidden="true">
        <div className="lock"><Icon name="lock" /></div>
        {[['id-card', 'National ID'], ['graduation-cap', 'Diploma'], ['file-signature', 'Work contract'], ['house', 'Land title']].map(([icon, name]) =>
          <div className="doc" key={name}><Icon name={icon} /><span>{name}</span><Icon name="circle-check" /></div>)}
      </div>
    </div></section>
    <section className="band"><div className="wrap">
      <h2>Everything you need for your papers</h2>
      <Cards items={[['cloud-arrow-up', 'Upload', 'Add one or several files at once, up to 5 MB together.'],
        ['eye', 'View any time', 'Open PDFs, photos, videos, Word documents and code files, or download any file.'],
        ['chart-simple', 'Grow when needed', 'See the space you use and ask for an upgrade when it fills up.']]} />
    </div></section>
    <section className="band sky"><div className="wrap">
      <h2>What you can keep here</h2>
      <Cards items={[['id-card', 'Personal papers', 'National ID, passport, driving permit and birth certificate.'],
        ['graduation-cap', 'School and work', 'Diplomas, transcripts, your CV and employment contracts.'],
        ['house', 'Home and business', 'Land titles, rental agreements, receipts and insurance papers.']]} />
    </div></section>
    <section className="band mint"><div className="wrap">
      <h2>How it works</h2>
      <ol className="steps">
        <li><b>Create your account</b> with your name, email and phone number.</li>
        <li><b>Upload your documents</b> from your phone or computer.</li>
        <li><b>Open them when you need them</b> by signing in on any device.</li>
      </ol>
    </div></section>
    <section className="band"><div className="wrap narrow">
      <h2>Common questions</h2>
      <details><summary>Which files can I upload?</summary><p>Any file, one or several at a time, up to 5 MB together, while you have space left. Photos may be made smaller before they are saved, so keep your originals.</p></details>
      <details><summary>What happens when my space is full?</summary><p>Delete files you no longer need, or ask for an upgrade.</p></details>
      <details><summary>How do I get help?</summary><p>Open the Contact us page to call or send a WhatsApp message.</p></details>
    </div></section>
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
      localStorage.token = r.token; await done(join ? 'Your account was created' : 'You are signed in');
    } catch (x) { setError(x.message); }
    setBusy(false);
  };
  const pick = value => { setJoin(value); setError(''); };
  const field = (label, icon, props, extra) => <label>{label}
    <span className="field"><Icon name={icon} /><input {...props} />{extra}</span></label>;
  return <div className="auth">
    <aside className="night">
      <div className="lock"><Icon name="shield-halved" /></div>
      <h1>Your papers, kept safe.</h1>
      <p>Sign in to reach your IDs, certificates and contracts from any device.</p>
    </aside>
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
const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', txt: 'text/plain',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime' };
// code is always shown as plain text, so it is never run
const CODE = 'js jsx ts tsx mjs cjs json css scss html htm xml svg md csv log yml yaml ini toml py java c h cpp hpp cs php rb go rs swift kt dart sql sh bat ps1 r vue'.split(' ');
const typeOf = name => {
  const ext = name.split('.').pop().toLowerCase();
  return ext === 'docx' ? 'word' : CODE.includes(ext) ? 'text/plain' : TYPES[ext];
};

const LIMIT = 5 * 1024 * 1024; // the server enforces the same limit

const NAMES = { pesapal: 'Pesapal', mtn: 'MTN MoMo', airtel: 'Airtel Money' };

function Pay({ me, run, back }) {
  const [info, setInfo] = useState(null);
  const refresh = () => api('/pay').then(setInfo);
  useEffect(() => { run(refresh); }, []);
  if (!info) return <p>Loading payment options</p>;
  const pay = async data => {
    const r = await api('/pay', 'POST', Object.fromEntries(data));
    if (r.url) location.href = r.url; else await refresh();
  };
  let status = '';
  const { last } = info;
  return <section className="pay">
    <button onClick={back}>Back to my files</button>
    <h2>Upgrade to {me.pro_mb} MB for {info.price.toLocaleString()} RWF</h2>
    {me.plan !== 'free' ? <p>Your upgrade is active.</p>
      : me.upgrade_requested ? <p>Payment sent. Your upgrade starts when the admin approves it.</p> : <Form run={run} task={pay} busy="Sending…" label={info.methods.length ? 'Pay now' : 'I have paid'}
      done={info.methods.length ? 'Opening the payment page' : 'Payment sent for approval'}>
      {info.methods.length ? <>
        <label>Pay with<select name="method">{info.methods.map(m => <option key={m} value={m}>{NAMES[m]}</option>)}</select></label>
        <label>Phone number that will pay<input name="phone" type="tel" defaultValue={me.phone} required /></label>
      </> : <>
        <p>Send {info.price.toLocaleString()} RWF by mobile money to <strong>{info.number}</strong>, then enter the transaction ID from your message.</p>
        <label>Transaction ID<input name="txn" required /></label>
      </>}
    </Form>}
    {last && last.provider !== 'manual' && last.status !== 'paid' && me.plan === 'free' && (<p>Last payment: {last.status}. {last.status === 'pending' && <Act run={run} busy="Checking…" done={() => `Payment is ${status}`}
      start={() => async () => { status = (await api(`/pay/${last.id}/check`, 'POST')).status; await refresh(); }}>Check payment</Act>}</p>)}
  </section>;
}

function Files({ me, run }) {
  const [paying, setPaying] = useState(false);
  const [view, setView] = useState(null);
  const [uploading, setUploading] = useState(false);
  const cancel = useRef(null); // lets the Cancel button stop the upload
  const [over, setOver] = useState(false); // a file is being dragged onto the upload box
  const open = f => async () => {
    const type = typeOf(f.name), blob = await api('/files/' + f.id);
    if (type === 'word') {
      const { default: mammoth } = await import('mammoth'); // loaded only when someone opens a Word file
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
      const style = '<style>body{font-family:sans-serif;line-height:1.5;padding:16px;background:#fff;color:#111}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}</style>';
      return setView({ name: f.name, html: style + value });
    }
    setView(type === 'text/plain' ? { name: f.name, text: await blob.text() }
      : { name: f.name, type, url: URL.createObjectURL(new Blob([blob], { type })) });
  };
  const close = () => { if (view.url) URL.revokeObjectURL(view.url); setView(null); };
  const send = async list => {
    const picked = [...list];
    if (!picked.length || uploading) return;
    // the limit is for everything chosen together, measured before any photo is made smaller
    const total = picked.reduce((n, f) => n + f.size, 0);
    if (total > LIMIT) return run(async () => { throw new Error(`Those files are ${size(total)}. You can upload up to 5 MB at a time.`); });
    setUploading(true);
    const controller = cancel.current = new AbortController();
    let cancelled = false;
    const data = new FormData();
    for (const f of picked) data.append('files', await shrink(f));
    await run(async () => {
      try { await api('/files', 'POST', data, controller.signal); }
      catch (x) { if (x.name !== 'AbortError') throw x; cancelled = true; }
    }, () => cancelled ? 'Upload cancelled' : picked.length > 1 ? `${picked.length} files uploaded` : `${picked[0].name} uploaded`);
    setUploading(false);
  };
  const download = f => async () => {
    const url = URL.createObjectURL(await api('/files/' + f.id));
    Object.assign(document.createElement('a'), { href: url, download: f.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (paying) return <Pay me={me} run={run} back={() => setPaying(false)} />;
  return <>
    <div className="welcome night"><Icon name="vault" /><div>
      <h2>{me.name ? `Hello, ${me.name}` : 'My documents'}</h2><p>Your documents are in your SafeKeep space.</p></div></div>
    <div className="dash"><aside>
    <Vault used={me.used} limit={me.limit} />
      <label className={over ? 'upload over' : 'upload'} aria-busy={uploading}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); send(e.dataTransfer.files); }}>
        <Icon name={uploading ? 'spinner fa-spin' : 'cloud-arrow-up'} />
        <span>{uploading ? 'Uploading…' : 'Upload documents'}</span>
        <small>Choose or drop files, 5 MB in total</small>
        <input type="file" multiple disabled={uploading} onChange={e => { send([...e.target.files]); e.target.value = ''; }} /></label>
      {uploading && <button type="button" className="danger" onClick={() => cancel.current?.abort()}><Icon name="xmark" /> Cancel upload</button>}
      {me.plan === 'free' && me.role !== 'admin' && <button onClick={() => setPaying(true)}>Upgrade to {me.pro_mb} MB</button>}
    </aside><section>
    <h3>Your files ({me.files.length})</h3>
    {!me.files.length && <p>No documents yet. Upload your first one above.</p>}
    <ul>{me.files.map(f => <li key={f.id}>
      <b className="kind"><Icon name={/^image/.test(typeOf(f.name)) ? 'image' : /^video/.test(typeOf(f.name)) ? 'film' : 'file-lines'} /></b>
      <div><strong>{f.name}</strong><span>{size(f.size)}, added {new Date(f.created_at).toLocaleDateString()}</span></div>
      {typeOf(f.name) && <Act run={run} icon="eye" busy="Opening…" start={() => open(f)}>View</Act>}
      <Act run={run} icon="download" busy="Downloading…" done={`${f.name} downloaded`} start={() => download(f)}>Download</Act>
      <Act run={run} icon="trash" className="danger" busy="Deleting…" done={`${f.name} deleted`}
        start={() => confirm(`Delete ${f.name}?`) && (() => api('/files/' + f.id, 'DELETE'))}>Delete</Act>
    </li>)}</ul>
    </section></div>
    {view && <dialog ref={d => d && !d.open && d.showModal()} onClose={close}>
      <div className="bar"><strong>{view.name}</strong><button onClick={e => e.target.closest('dialog').close()}>Close</button></div>
      {view.html !== undefined ? <iframe sandbox="" srcDoc={view.html} title={view.name} />
        : view.text !== undefined ? <pre><code>{view.text}</code></pre>
        : view.type === 'application/pdf' ? <iframe src={view.url} title={view.name} />
        : view.type.startsWith('video/') ? <video src={view.url} controls autoPlay playsInline />
        : <img src={view.url} alt={view.name} />}
    </dialog>}
  </>;
}

const ICONS = ['gauge', 'folder-open', 'users', 'circle-up', 'hard-drive', 'credit-card', 'phone', 'power-off', 'user-gear'];
const TABS = ['Overview', 'My documents', 'Users', 'Upgrade requests', 'Storage limits', 'Payments', 'Contact number', 'System', 'Account'];

const KEYS = { pesapal: ['consumer_key', 'consumer_secret'], mtn: ['subscription_key', 'api_user', 'api_key'], airtel: ['client_id', 'client_secret'] };

function Payments({ run }) {
  const [info, setInfo] = useState(null);
  const refresh = () => api('/admin/pay').then(setInfo);
  useEffect(() => { run(refresh); }, []);
  const send = async (url, body) => { await api(url, 'PUT', body); await refresh(); };
  if (!info) return null;
  return <>
    <Form className="actions" run={run} label="Save price" busy="Saving…" done="Price saved"
      task={data => send('/admin/price', { price: +data.get('price') })}>
      <label>Upgrade price (RWF)<input name="price" type="number" min="100" defaultValue={info.price} /></label>
    </Form>
    <p>{info.saved.length ? 'Users pay through the services saved below.' : `No keys saved, so users send money to ${info.number}.`}</p>
    {Object.entries(KEYS).map(([name, fields]) => <Form className="gateway" key={name} run={run} label="Save keys" busy="Saving…"
      done={`${NAMES[name]} keys saved`}
      task={async (data, form) => { await send('/admin/gateway/' + name, Object.fromEntries(data)); form.reset(); }}
      after={info.saved.includes(name) && <Act run={run} className="danger" busy="Removing…" done={`${NAMES[name]} keys removed`}
        start={() => () => send('/admin/gateway/' + name, { remove: true })}>Remove keys</Act>}>
      <h3>{NAMES[name]}{info.saved.includes(name) && ' (keys saved)'}</h3>
      {fields.map(k => <label key={k}>{k.replaceAll('_', ' ')}<input name={k} type="password" autoComplete="new-password" required /></label>)}
      <label><input name="live" type="checkbox" /> Real payments (leave off for testing)</label>
    </Form>)}
  </>;
}

function Admin({ me, data, run, error, children }) {
  const [tab, setTab] = useState('Overview');
  const [menu, setMenu] = useState(false); // the side menu on phones
  useEffect(() => {
    if (!menu) return;
    const esc = e => e.key === 'Escape' && setMenu(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);
  const waiting = data.users.filter(u => u.upgrade_requested);
  const set = (u, body) => () => api('/admin/users/' + u.id, 'PUT', body);
  const total = data.users.reduce((n, u) => n + u.used, 0);
  return <div className="admin">
    <div className="topbar">
      <button type="button" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="bars" /></button>
      <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
    </div>
    {menu && <div className="backdrop" onClick={() => setMenu(false)} />}
    <nav aria-label="Admin" className={menu ? 'open' : ''}>
      <button type="button" className="close" aria-label="Close menu" onClick={() => setMenu(false)}><Icon name="xmark" /></button>
      <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
      {TABS.map((t, i) => <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => { setTab(t); setMenu(false); }}>
        <Icon name={ICONS[i]} /> {t}{t === 'Upgrade requests' && waiting.length > 0 && ` (${waiting.length})`}</button>)}
      <div>{children}</div>
    </nav>
    <main>
    <h1>{tab}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {tab === 'Overview' && <div className="features">
      {[['Users', data.users.length], ['Stored', size(total)], ['Files', data.users.reduce((n, u) => n + Number(u.count), 0)], ['Waiting for upgrade', waiting.length]]
        .map(([label, value], i) => <div key={label}><Icon name={['users', 'database', 'file', 'clock'][i]} /><h2>{value}</h2><p>{label}</p></div>)}
    </div>}
    {tab === 'Storage limits' && <Form className="actions" run={run} label="Save limits" busy="Saving…" done="Storage limits saved"
      task={d => api('/admin/settings', 'PUT', { free_mb: +d.get('free'), pro_mb: +d.get('pro') })}>
      <label>Free plan MB<input name="free" type="number" min="1" defaultValue={data.settings.free_mb} /></label>
      <label>Upgrade plan MB<input name="pro" type="number" min="1" defaultValue={data.settings.pro_mb} /></label>
    </Form>}
    {tab === 'My documents' && <Files me={me} run={run} />}
    {tab === 'System' && <>
      <p>The system is <strong>{data.settings.enabled ? 'enabled' : 'disabled'}</strong>. {data.settings.enabled
        ? 'Users can sign up, sign in and use their documents.' : 'Only admins can sign in. User files are kept.'}</p>
      <div className="actions"><Act run={run} className={data.settings.enabled ? 'danger' : 'main'}
        busy={data.settings.enabled ? 'Disabling…' : 'Enabling…'} done={data.settings.enabled ? 'System disabled' : 'System enabled'}
        start={() => confirm(data.settings.enabled ? 'Disable SafeKeep for all users?' : 'Enable SafeKeep for all users?')
          && (() => api('/admin/system', 'PUT', { enabled: !data.settings.enabled }))}>
        {data.settings.enabled ? 'Disable system' : 'Enable system'}</Act></div>
    </>}
    {tab === 'Payments' && <Payments run={run} />}
    {tab === 'Account' && <Form className="gateway" run={run} label="Save changes" busy="Saving…" done="Your login details were changed"
      task={async (d, form) => {
        if (d.get('password') !== d.get('repeat')) throw new Error('The new passwords do not match');
        const r = await api('/admin/account', 'PUT', Object.fromEntries(d));
        localStorage.token = r.token; form.current.value = form.password.value = form.repeat.value = '';
      }}>
      <label>Email<input name="email" type="email" autoComplete="username" defaultValue={me.email} required /></label>
      <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
      <label>New password (leave empty to keep it)<input name="password" type="password" autoComplete="new-password" minLength="8" /></label>
      <label>Repeat new password<input name="repeat" type="password" autoComplete="new-password" /></label>
    </Form>}
    {tab === 'Contact number' && <Form className="actions" run={run} label="Save number" busy="Saving…" done="Contact number saved"
      task={d => api('/admin/contact', 'PUT', { phone: d.get('phone') })}>
      <label>Contact and WhatsApp number<input name="phone" type="tel" defaultValue={data.settings.contact_phone} required /></label>
    </Form>}
    {tab === 'Upgrade requests' && !waiting.length && <p>No upgrade requests right now.</p>}
    {(tab === 'Users' || tab === 'Upgrade requests') && <ul>{(tab === 'Users' ? data.users : waiting).map(u => <li key={u.id}>
      <div><strong>{u.name || u.email}</strong>
        {u.name && <span>{u.email}</span>}
        <span>{u.country}, {u.phone}. {u.count} files, {size(u.used)} of {u.limit} MB, {u.plan} plan</span>
        {!!u.upgrade_requested && u.paid && <span>{u.paid}</span>}</div>
      {!!u.upgrade_requested && <><Act run={run} className="main" busy="Approving…" done="Upgrade approved"
        start={() => set(u, { plan: 'pro', upgrade_requested: 0 })}>Approve upgrade</Act>
        <Act run={run} busy="Declining…" done="Upgrade declined" start={() => set(u, { upgrade_requested: 0 })}>Decline</Act></>}
      <Act run={run} busy="Moving…" done={`${u.email} moved to ${u.plan === 'pro' ? 'free' : 'upgrade'}`}
        start={() => set(u, { plan: u.plan === 'pro' ? 'free' : 'pro', upgrade_requested: 0 })}>Move to {u.plan === 'pro' ? 'free' : 'upgrade'}</Act>
      <Act run={run} busy="Saving…" done="Storage space updated" start={() => {
        const v = prompt('Custom MB for this user (leave empty to use the plan limit)', u.custom_mb ?? '');
        return v !== null && set(u, { custom_mb: v.trim() ? +v : null });
      }}>Set MB</Act>
      <Act run={run} busy={u.blocked ? 'Unblocking…' : 'Blocking…'} done={`${u.email} ${u.blocked ? 'unblocked' : 'blocked'}`}
        start={() => set(u, { blocked: !u.blocked })}>{u.blocked ? 'Unblock' : 'Block'}</Act>
      <Act run={run} className="danger" busy="Deleting…" done={`${u.email} deleted`}
        start={() => confirm(`Delete ${u.email} and all their files?`) && (() => api('/admin/users/' + u.id, 'DELETE'))}>Delete</Act>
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
  const out = () => { localStorage.removeItem('token'); setMe(null); setAdmin(null); setError(''); setPage('home'); };
  const load = async () => {
    try {
      const u = await api('/me');
      if (u.role === 'admin') setAdmin(await api('/admin'));
      setMe(u);
    } catch { out(); }
  };
  useEffect(() => { if (localStorage.token) load(); }, []);
  const [note, setNote] = useState(null);
  const [menu, setMenu] = useState(false); // the header menu on phones
  useEffect(() => {
    if (!menu) return;
    const esc = e => e.key === 'Escape' && setMenu(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);
  const notify = (text, bad) => setNote({ text, bad, id: Date.now() });
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(timer);
  }, [note]);
  const run = async (fn, done) => {
    setError('');
    try {
      await fn(); await load();
      if (done) notify(typeof done === 'function' ? done() : done);
    } catch (x) { setError(x.message); notify(x.message, true); }
  };
  const toast = note && <p className={note.bad ? 'toast bad' : 'toast'} role="status">
    <Icon name={note.bad ? 'circle-exclamation' : 'circle-check'} /> {note.text}</p>;
  const signOut = () => { out(); notify('You are signed out'); };
  if (me?.role === 'admin' && admin) return <>{toast}<Admin me={me} data={admin} run={run} error={error}>
    <button onClick={signOut}><Icon name="right-from-bracket" /> Sign out</button>
  </Admin></>;
  return <>
    {toast}
    <header>
      <strong><img className="logo" src="/logo.svg" alt="" />SafeKeep</strong>
      <button type="button" className="burger" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="bars" /></button>
      {menu && <div className="backdrop" onClick={() => setMenu(false)} />}
      <nav aria-label="Main" className={menu ? 'links open' : 'links'} onClick={e => e.target.closest('button') && setMenu(false)}>
        <button type="button" className="close" aria-label="Close menu"><Icon name="xmark" /></button>
        <button className="link" aria-current={page === 'home' ? 'page' : undefined} onClick={() => setPage('home')}><Icon name="house" /> {me ? 'My space' : 'Home'}</button>
        <button className="link" aria-current={page === 'contact' ? 'page' : undefined} onClick={() => setPage('contact')}><Icon name="phone" /> Contact us</button>
        {!me && <button className="round" onClick={() => start(false)}><Icon name="right-to-bracket" /> Sign in</button>}
        {!me && <button className="cta" onClick={() => start(true)}><Icon name="user-plus" /> Create account</button>}
        {me && <button onClick={signOut}><Icon name="right-from-bracket" /> Sign out</button>}
      </nav>
    </header>
    <main>
      {off && <p className="error" role="status">SafeKeep is turned off for now. Please try again later.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {page === 'contact' ? <Contact phone={phone} />
        : !me ? (page === 'login' ? <Auth key={String(joining)} joining={joining} done={async message => { await load(); setPage('home'); notify(message); }} /> : <Home start={start} />)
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