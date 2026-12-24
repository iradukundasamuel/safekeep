export const size = bytes => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(2)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
};

export const date = iso => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const money = n => `${Number(n || 0).toLocaleString('en-US')} RWF`;

export const initials = name =>
  (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();

// Rwandan numbers starting with 0 need the 250 country code for WhatsApp
export const whatsapp = phone =>
  'https://wa.me/' +
  String(phone || '')
    .replace(/\D/g, '')
    .replace(/^0/, '250') +
  '?text=' +
  encodeURIComponent('Hello, I have a question about SafeKeep.');

export const tel = phone => 'tel:' + String(phone || '').replace(/\s/g, '');

export const pct = (used, limit) => {
  if (!limit) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
};
