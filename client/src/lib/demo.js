/* --------------------------------------------------------------------------
   Demo backend.
   Activates only when the real API cannot be reached, so the interface stays
   fully explorable. Every endpoint mirrors the production contract exactly.
   -------------------------------------------------------------------------- */

const KEY = 'safekeep.demo.v2';
const FLAG = 'safekeep.demo.on';

const uid = () => Math.random().toString(36).slice(2, 10);
const iso = daysAgo => new Date(Date.now() - daysAgo * 86400000).toISOString();

/* ---------- generated sample documents ---------- */

function makePdf(title, lines = []) {
  const esc = s =>
    String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const ops = [
    `BT /F1 24 Tf 56 762 Td (${esc(title)}) Tj ET`,
    'BT /F1 8 Tf 56 740 Td (SAFEKEEP - PERSONAL DOCUMENT VAULT) Tj ET',
    '0.6 w 56 728 m 539 728 l S',
    ...lines.map((l, i) => `BT /F1 11 Tf 56 ${700 - i * 20} Td (${esc(l)}) Tj ET`),
    'BT /F1 8 Tf 56 60 Td (Sample document generated in SafeKeep demo mode.) Tj ET',
  ];
  const content = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const start = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach(o => {
    out += `${String(o).padStart(10, '0')} 00000 n \n`;
  });
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new Blob([out], { type: 'application/pdf' });
}

function makeImage(name) {
  const c = document.createElement('canvas');
  c.width = 1000;
  c.height = 640;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f1ec';
  g.fillRect(0, 0, 1000, 640);
  g.strokeStyle = '#ded8ce';
  g.lineWidth = 1;
  for (let i = 0; i < 11; i += 1) {
    g.beginPath();
    g.moveTo(0, 90 + i * 48);
    g.lineTo(1000, 90 + i * 48);
    g.stroke();
  }
  g.fillStyle = '#8B1E1E';
  g.fillRect(0, 0, 1000, 10);
  g.fillStyle = '#121212';
  g.font = '600 40px Georgia, serif';
  g.fillText('SafeKeep', 56, 130);
  g.fillStyle = '#5b5b5b';
  g.font = '400 22px Helvetica, Arial, sans-serif';
  g.fillText(name, 56, 176);
  g.fillStyle = '#8B1E1E';
  g.font = '600 13px Helvetica, Arial, sans-serif';
  g.fillText('SAMPLE IMAGE · DEMO MODE', 56, 214);
  return c.toDataURL('image/png');
}

const dataUrlToBlob = async url => (await fetch(url)).blob();

/* ---------- seed ---------- */

function seed() {
  const demoFiles = [
    {
      id: uid(),
      name: 'National ID.pdf',
      size: 248320,
      created_at: iso(2),
      type: 'application/pdf',
      kind: 'pdf',
      title: 'National ID',
      lines: [
        'Full names: Eric Niyonsaba',
        'Document number: 1199 0800 1234567',
        'Date of issue: 14 March 2021',
        'Date of expiry: 13 March 2031',
        'Place of issue: Kigali, Rwanda',
      ],
    },
    {
      id: uid(),
      name: 'University Diploma.pdf',
      size: 512000,
      created_at: iso(9),
      type: 'application/pdf',
      kind: 'pdf',
      title: 'Bachelor of Science',
      lines: [
        'Awarded to: Eric Niyonsaba',
        'Institution: University of Rwanda',
        'Field of study: Computer Engineering',
        'Classification: Second Class Honours, Upper Division',
        'Year of award: 2023',
      ],
    },
    {
      id: uid(),
      name: 'Employment Contract.pdf',
      size: 184320,
      created_at: iso(21),
      type: 'application/pdf',
      kind: 'pdf',
      title: 'Employment Contract',
      lines: [
        'Employee: Eric Niyonsaba',
        'Employer: GoPrin Technologies Ltd',
        'Position: Software Engineer',
        'Start date: 1 February 2024',
        'Contract type: Permanent, full time',
      ],
    },
    {
      id: uid(),
      name: 'Passport Photo.png',
      size: 96256,
      created_at: iso(30),
      type: 'image/png',
      kind: 'image',
    },
    {
      id: uid(),
      name: 'Budget 2026.csv',
      size: 4096,
      created_at: iso(41),
      type: 'text/plain',
      kind: 'text',
      content:
        'month,income,expenses,saved\nJanuary,450000,310000,140000\nFebruary,450000,288000,162000\nMarch,470000,301000,169000\nApril,470000,265000,205000\n',
    },
    {
      id: uid(),
      name: 'Notes.txt',
      size: 1024,
      created_at: iso(58),
      type: 'text/plain',
      kind: 'text',
      content:
        'Things to keep in SafeKeep\n\n- Renew the national ID before March 2031\n- Ask HR for the signed contract copy\n- Scan the land title for the plot in Musanze\n- Keep the diploma and transcripts together\n',
    },
  ];

  return {
    settings: {
      free_mb: 5,
      pro_mb: 50,
      enabled: true,
      contact_phone: '+250 788 123 456',
    },
    price: 5000,
    gateways: [],
    payments: [],
    users: [
      {
        id: 'u-admin',
        name: 'Aline Mukamana',
        email: 'admin@safekeep.rw',
        password: 'admin1234',
        role: 'admin',
        plan: 'pro',
        country: 'Rwanda',
        phone: '+250 788 123 456',
        custom_mb: null,
        blocked: false,
        upgrade_requested: false,
        paid: '',
        files: [],
      },
      {
        id: 'u-demo',
        name: 'Eric Niyonsaba',
        email: 'demo@safekeep.rw',
        password: 'demo1234',
        role: 'user',
        plan: 'free',
        country: 'Rwanda',
        phone: '+250 788 654 321',
        custom_mb: null,
        blocked: false,
        upgrade_requested: false,
        paid: '',
        files: demoFiles,
      },
      {
        id: uid(),
        name: 'Claudine Uwase',
        email: 'claudine.uwase@gmail.com',
        password: 'demo1234',
        role: 'user',
        plan: 'pro',
        country: 'Rwanda',
        phone: '+250 722 118 904',
        custom_mb: null,
        blocked: false,
        upgrade_requested: false,
        paid: 'MTN · 5,000 RWF',
        files: [
          { id: uid(), name: 'Land Title.pdf', size: 734003, created_at: iso(12), type: 'application/pdf', kind: 'pdf', title: 'Land Title', lines: ['Owner: Claudine Uwase', 'Plot: 1421, Musanze', 'Area: 0.08 hectares'] },
          { id: uid(), name: 'Insurance Policy.pdf', size: 421888, created_at: iso(33), type: 'application/pdf', kind: 'pdf', title: 'Insurance Policy', lines: ['Holder: Claudine Uwase', 'Policy: RAMA-2024-8841', 'Cover: Health, family plan'] },
        ],
      },
      {
        id: uid(),
        name: 'Jean Bosco Habimana',
        email: 'jb.habimana@yahoo.com',
        password: 'demo1234',
        role: 'user',
        plan: 'free',
        country: 'Rwanda',
        phone: '+250 733 902 771',
        custom_mb: null,
        blocked: false,
        upgrade_requested: true,
        paid: 'Airtel · 5,000 RWF',
        files: [
          { id: uid(), name: 'Birth Certificate.pdf', size: 156672, created_at: iso(6), type: 'application/pdf', kind: 'pdf', title: 'Birth Certificate', lines: ['Name: Jean Bosco Habimana', 'Place of birth: Huye', 'Date of birth: 4 July 1996'] },
        ],
      },
      {
        id: uid(),
        name: 'Diane Ingabire',
        email: 'diane.ingabire@outlook.com',
        password: 'demo1234',
        role: 'user',
        plan: 'free',
        country: 'Rwanda',
        phone: '+250 789 445 210',
        custom_mb: 12,
        blocked: false,
        upgrade_requested: false,
        paid: '',
        files: [
          { id: uid(), name: 'Transcript.pdf', size: 302080, created_at: iso(17), type: 'application/pdf', kind: 'pdf', title: 'Academic Transcript', lines: ['Student: Diane Ingabire', 'Programme: Accounting', 'GPA: 3.7 / 4.0'] },
          { id: uid(), name: 'CV.pdf', size: 98304, created_at: iso(24), type: 'application/pdf', kind: 'pdf', title: 'Curriculum Vitae', lines: ['Diane Ingabire', 'Accountant · Kigali', 'Experience: 4 years'] },
        ],
      },
      {
        id: uid(),
        name: 'Patrick Nsengimana',
        email: 'p.nsengimana@gmail.com',
        password: 'demo1234',
        role: 'user',
        plan: 'free',
        country: 'Rwanda',
        phone: '+250 788 001 337',
        custom_mb: null,
        blocked: true,
        upgrade_requested: false,
        paid: '',
        files: [],
      },
    ],
  };
}

/* ---------- persistence ---------- */

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore corrupt state */
  }
  const fresh = seed();
  save(fresh);
  return fresh;
}

function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full — demo keeps working in memory */
  }
}

export const demoOn = () => {
  try {
    return sessionStorage.getItem(FLAG) === '1';
  } catch {
    return false;
  }
};

export const setDemoOn = on => {
  try {
    if (on) sessionStorage.setItem(FLAG, '1');
    else sessionStorage.removeItem(FLAG);
  } catch {
    /* ignore */
  }
};

export const resetDemo = () => {
  localStorage.removeItem(KEY);
  localStorage.removeItem('token');
};

/* ---------- helpers ---------- */

const limitFor = (user, settings) =>
  user.custom_mb ?? (user.plan === 'pro' ? settings.pro_mb : settings.free_mb);

const usedFor = user => user.files.reduce((n, f) => n + Number(f.size || 0), 0);

const publicFile = f => ({
  id: f.id,
  name: f.name,
  size: f.size,
  created_at: f.created_at,
  type: f.type,
});

const meShape = (user, settings) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  plan: user.plan,
  country: user.country,
  phone: user.phone,
  blocked: user.blocked,
  upgrade_requested: user.upgrade_requested ? 1 : 0,
  used: usedFor(user),
  limit: limitFor(user, settings),
  pro_mb: settings.pro_mb,
  files: user.files.map(publicFile),
});

const adminUserShape = (user, settings) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  country: user.country,
  phone: user.phone,
  count: user.files.length,
  used: usedFor(user),
  limit: limitFor(user, settings),
  plan: user.plan,
  upgrade_requested: user.upgrade_requested ? 1 : 0,
  paid: user.paid,
  custom_mb: user.custom_mb,
  blocked: user.blocked,
});

const current = state => {
  const token = localStorage.getItem('token') || '';
  const id = token.startsWith('demo:') ? token.slice(5) : '';
  return state.users.find(u => u.id === id) || null;
};

const fail = message => {
  throw new Error(message);
};

const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- router ---------- */

export async function demoRequest(url, method = 'GET', body) {
  await wait(180);
  const state = load();
  const path = url.split('?')[0];
  const parts = path.split('/').filter(Boolean);
  const [a, b, c, d] = parts;
  const user = current(state);

  /* public */
  if (a === 'contact' && method === 'GET') {
    return { enabled: state.settings.enabled, phone: state.settings.contact_phone };
  }

  if (a === 'register' && method === 'POST') {
    const data = body || {};
    if (state.users.some(u => u.email.toLowerCase() === String(data.email).toLowerCase())) {
      fail('An account with this email already exists');
    }
    const created = {
      id: uid(),
      name: data.name || 'New member',
      email: data.email,
      password: data.password,
      role: 'user',
      plan: 'free',
      country: data.country || 'Rwanda',
      phone: data.phone || '',
      custom_mb: null,
      blocked: false,
      upgrade_requested: false,
      paid: '',
      files: [],
    };
    state.users.push(created);
    save(state);
    localStorage.setItem('token', 'demo:' + created.id);
    return { token: 'demo:' + created.id };
  }

  if (a === 'login' && method === 'POST') {
    const data = body || {};
    const found = state.users.find(
      u => u.email.toLowerCase() === String(data.email || '').toLowerCase(),
    );

    // Demo mode stays frictionless: an unknown email opens a fresh sample account.
    if (!found) {
      const created = {
        id: uid(),
        name: String(data.email || 'Guest').split('@')[0].replace(/[._-]/g, ' '),
        email: data.email,
        password: data.password,
        role: 'user',
        plan: 'free',
        country: 'Rwanda',
        phone: '+250 788 000 000',
        custom_mb: null,
        blocked: false,
        upgrade_requested: false,
        paid: '',
        files: [],
      };
      state.users.push(created);
      save(state);
      localStorage.setItem('token', 'demo:' + created.id);
      return { token: 'demo:' + created.id };
    }

    if (found.blocked) fail('This account has been blocked. Please contact support.');
    localStorage.setItem('token', 'demo:' + found.id);
    return { token: 'demo:' + found.id };
  }

  if (!user) fail('Please sign in again');

  if (a === 'me' && method === 'GET') return meShape(user, state.settings);

  /* files */
  if (a === 'files' && method === 'POST') {
    const list = body && typeof body.getAll === 'function' ? body.getAll('files') : [];
    if (!list.length) fail('No files were received');
    const total = list.reduce((n, f) => n + f.size, 0);
    const limit = limitFor(user, state.settings) * 1024 * 1024;
    if (usedFor(user) + total > limit) fail('There is not enough space left for those files');
    list.forEach(f => {
      const type = f.type || 'application/octet-stream';
      user.files.unshift({
        id: uid(),
        name: f.name,
        size: f.size,
        created_at: new Date().toISOString(),
        type,
        kind: type === 'application/pdf' ? 'pdf' : type.startsWith('image/') ? 'image' : type.startsWith('text/') ? 'text' : 'placeholder',
      });
    });
    save(state);
    return { ok: true };
  }

  if (a === 'files' && b && method === 'GET') {
    const file = user.files.find(f => f.id === b);
    if (!file) fail('File not found');
    if (file.kind === 'pdf') return makePdf(file.title || file.name, file.lines || []);
    if (file.kind === 'image') return dataUrlToBlob(makeImage(file.name));
    if (file.kind === 'text') return new Blob([file.content || ''], { type: 'text/plain' });
    if (file.type === 'application/pdf') return makePdf(file.name, ['Uploaded in demo mode.']);
    if (String(file.type).startsWith('image/')) return dataUrlToBlob(makeImage(file.name));
    return new Blob([`${file.name}\n\nThis file was added in demo mode.`], { type: 'text/plain' });
  }

  if (a === 'files' && b && method === 'DELETE') {
    user.files = user.files.filter(f => f.id !== b);
    save(state);
    return { ok: true };
  }

  /* payments */
  if (a === 'pay' && method === 'GET') {
    const last = state.payments.filter(p => p.user === user.id).slice(-1)[0] || null;
    return {
      price: state.price,
      methods: state.gateways,
      number: state.settings.contact_phone,
      last,
    };
  }

  if (a === 'pay' && method === 'POST') {
    const data = body || {};
    const payment = {
      id: uid(),
      user: user.id,
      provider: data.method || 'manual',
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    state.payments.push(payment);
    user.upgrade_requested = true;
    user.paid = data.method
      ? `${data.method.toUpperCase()} · ${state.price.toLocaleString()} RWF`
      : `Manual · ${data.txn || 'no reference'}`;
    save(state);
    return { ok: true };
  }

  if (a === 'pay' && b && c === 'check' && method === 'POST') {
    return { status: 'pending' };
  }

  /* admin */
  if (a === 'admin') {
    if (user.role !== 'admin') fail('Only administrators can do that');

    if (!b && method === 'GET') {
      return {
        users: state.users.map(u => adminUserShape(u, state.settings)),
        settings: state.settings,
      };
    }

    if (b === 'users' && c && method === 'PUT') {
      const target = state.users.find(u => u.id === c);
      if (!target) fail('User not found');
      Object.assign(target, body || {});
      save(state);
      return { ok: true };
    }

    if (b === 'users' && c && method === 'DELETE') {
      state.users = state.users.filter(u => u.id !== c);
      save(state);
      return { ok: true };
    }

    if (b === 'settings' && method === 'PUT') {
      Object.assign(state.settings, body || {});
      save(state);
      return { ok: true };
    }

    if (b === 'price' && method === 'PUT') {
      state.price = Number(body?.price) || state.price;
      save(state);
      return { ok: true };
    }

    if (b === 'gateway' && c && method === 'PUT') {
      if (body?.remove) state.gateways = state.gateways.filter(g => g !== c);
      else if (!state.gateways.includes(c)) state.gateways.push(c);
      save(state);
      return { ok: true };
    }

    if (b === 'pay' && method === 'GET') {
      return { price: state.price, saved: state.gateways, number: state.settings.contact_phone };
    }

    if (b === 'system' && method === 'PUT') {
      state.settings.enabled = !!body?.enabled;
      save(state);
      return { ok: true };
    }

    if (b === 'contact' && method === 'PUT') {
      state.settings.contact_phone = body?.phone || state.settings.contact_phone;
      save(state);
      return { ok: true };
    }

    if (b === 'account' && method === 'PUT') {
      const data = body || {};
      if (data.current !== user.password) fail('The current password is not correct');
      if (data.email) user.email = data.email;
      if (data.password) user.password = data.password;
      save(state);
      return { token: 'demo:' + user.id };
    }
  }

  fail('Not found');
}
