import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const API = 'https://api.getpaid.rw/api/v1';

function validSignature(raw, header, secret) {
  if (!raw || !header || !secret) return false;
  const parts = new Map(header.split(',').map(part => part.trim().split('=', 2)));
  const timestamp = parts.get('t'), signature = parts.get('v1');
  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest();
  let actual;
  try { actual = Buffer.from(signature, 'hex'); } catch { return false; }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export default async function payments(app, q, fail, limiter) {
  // Remove legacy gateway credentials that were stored in plaintext.
  await q('DROP TABLE IF EXISTS gateways');
  await q(`CREATE TABLE IF NOT EXISTS payments(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, provider VARCHAR(10) NOT NULL,
    ref VARCHAR(80) NOT NULL, amount INT NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending', UNIQUE(provider,ref),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)`);
  try { await q('ALTER TABLE settings ADD price INT NOT NULL DEFAULT 5000'); }
  catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }

  for (const column of ['created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP', 'paid_at TIMESTAMP NULL DEFAULT NULL']) {
    try { await q(`ALTER TABLE payments ADD ${column}`); }
    catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }
  }

  const secret = () => String(process.env.GETPAID_SECRET_KEY || '').trim();
  const mode = () => secret().startsWith('sk_test_') ? 'test' : secret().startsWith('sk_live_') ? 'live' : 'not configured';
  const configured = () => mode() !== 'not configured';
  const request = async (route, options = {}) => {
    if (!configured()) throw fail(503, 'GetPaid is not configured. Please contact the administrator.');
    let response;
    try {
      response = await fetch(API + route, {
        method: options.method || 'GET',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secret()}`,
          ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw fail(502, 'Could not reach GetPaid. Please try again.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = response.status === 401
        ? 'GetPaid rejected the server key. Check the GETPAID_SECRET_KEY setting.'
        : data.message || 'GetPaid could not process the payment. Please check the number and try again.';
      throw fail(response.status === 422 ? 400 : 502, message);
    }
    return data;
  };

  const activate = async (payment, state) => {
    if (state === 'succeeded') {
      // A repeated webhook must not upgrade a user the admin has since moved back to free.
      if (payment.status !== 'succeeded') {
        await q("UPDATE users SET plan='pro', upgrade_requested=0 WHERE id=?", [payment.user_id]);
        await q("UPDATE payments SET status='succeeded', paid_at=NOW() WHERE id=?", [payment.id]);
      }
    } else if (state === 'failed') {
      await q("UPDATE payments SET status='failed' WHERE id=? AND status='pending'", [payment.id]);
    }
    return state;
  };

  const verifiedStatus = async payment => {
    if (payment.status !== 'pending' || payment.provider !== 'getpaid') return payment.status;
    const remote = await request(`/payments/${encodeURIComponent(payment.ref)}`);
    if (remote.status === 'succeeded') {
      if (Number(remote.amount) !== Number(payment.amount) || !['mtn', 'airtel'].includes(remote.method)) {
        throw fail(502, 'GetPaid payment details did not match this order.');
      }
      return activate(payment, 'succeeded');
    }
    if (remote.status === 'failed') return activate(payment, 'failed');
    return 'pending';
  };

  // Confirms recent prompts even if the webhook is missing and the payer closed the page.
  const sync = async () => {
    if (!configured()) return;
    const waiting = await q(`SELECT * FROM payments WHERE provider='getpaid' AND status='pending'
      AND created_at > NOW() - INTERVAL 1 DAY ORDER BY id DESC LIMIT 5`);
    await Promise.allSettled(waiting.map(verifiedStatus));
  };

  const open = () => app.post('/api/getpaid/webhook', async (req, res) => {
    const signingSecret = String(process.env.GETPAID_WEBHOOK_SECRET || '').trim();
    const raw = req.rawBody?.toString();
    if (!validSignature(raw, req.get('GetPaid-Signature'), signingSecret)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }
    const event = req.body;
    const remote = event?.data?.object;
    if (['payment.succeeded', 'payment.failed'].includes(event?.type) && remote?.id) {
      const [payment] = await q("SELECT * FROM payments WHERE provider='getpaid' AND ref=?", [remote.id]);
      if (payment) {
        if (event.type === 'payment.succeeded' && Number(remote.amount) !== Number(payment.amount)) {
          return res.status(400).json({ error: 'Payment amount mismatch' });
        }
        await activate(payment, event.type === 'payment.succeeded' ? 'succeeded' : 'failed');
      }
    }
    res.sendStatus(200);
  });

  const secure = () => {
    const info = async () => (await q('SELECT price, contact_phone AS number FROM settings WHERE id=1'))[0];
    app.get('/api/pay', async (req, res) => {
      const [last] = await q('SELECT id,provider,status FROM payments WHERE user_id=? ORDER BY id DESC LIMIT 1', [req.user.id]);
      res.json({ ...await info(), methods: configured() ? ['getpaid'] : [], configured: configured(), last });
    });
    app.post('/api/pay', limiter, async (req, res) => {
      const { method, phone = '', txn = '' } = req.body;
      if (req.user.plan !== 'free') throw fail(400, 'You already have the upgrade plan');
      if (req.user.upgrade_requested && configured()) throw fail(400, 'A payment is already waiting for admin approval');
      const { price } = await info();
      if (!configured()) {
        if (!/^[\w.-]{5,60}$/.test(txn)) throw fail(400, 'Enter the transaction ID from your payment message');
        try { await q("INSERT INTO payments(user_id,provider,ref,amount) VALUES(?,'manual',?,?)", [req.user.id, txn, price]); }
        catch (e) { throw e.code === 'ER_DUP_ENTRY' ? fail(409, 'That transaction ID was already used') : e; }
        await q('UPDATE users SET upgrade_requested=1 WHERE id=?', [req.user.id]);
        return res.json({});
      }
      if (method !== 'getpaid') throw fail(400, 'Choose GetPaid to pay with MTN or Airtel Money');
      let digits = String(phone).replace(/\D/g, '');
      if (digits.startsWith('0')) digits = '250' + digits.slice(1);
      if (!/^250(72|73|78|79)\d{7}$/.test(digits)) {
        throw fail(400, 'Enter a valid Rwanda MTN (078/079) or Airtel (072/073) number');
      }
      const normalizedPhone = '+' + digits;
      // Do not send a second prompt (and risk a double charge) while one is still open.
      const [open] = await q(`SELECT * FROM payments WHERE user_id=? AND provider='getpaid' AND status='pending'
        AND created_at > NOW() - INTERVAL 3 MINUTE ORDER BY id DESC LIMIT 1`, [req.user.id]);
      if (open) {
        const state = await verifiedStatus(open);
        if (state === 'succeeded') return res.json({ status: state });
        if (state === 'pending') throw fail(409, 'A prompt is already waiting. Approve it on your phone, or try again in 3 minutes.');
      }
      const idempotencyKey = randomUUID();
      const remote = await request('/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          amount: Number(price),
          phone: normalizedPhone,
          description: 'SafeKeep storage upgrade',
          customer: { name: req.user.name || undefined, email: req.user.email },
          metadata: { userId: String(req.user.id), purpose: 'storage-upgrade' },
        },
      });
      if (!remote.id) throw fail(502, 'GetPaid did not return a payment reference.');
      await q("INSERT INTO payments(user_id,provider,ref,amount,status) VALUES(?,'getpaid',?,?,?)",
        [req.user.id, remote.id, price, remote.status === 'failed' ? 'failed' : 'pending']);
      res.json({ status: remote.status === 'failed' ? 'failed' : 'pending' });
    });
    app.post('/api/pay/:id/check', async (req, res) => {
      const [p] = await q('SELECT * FROM payments WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
      if (!p) throw fail(404, 'Payment not found');
      res.json({ status: await verifiedStatus(p) });
    });
    const admin = (req, res, next) => { if (req.user.role !== 'admin') throw fail(403, 'Admins only'); next(); };
    app.get('/api/admin/pay', admin, async (req, res) => res.json({
      ...await info(), getpaidConfigured: configured(), getpaidMode: mode(),
    }));
    app.put('/api/admin/price', admin, async (req, res) => {
      if (!Number.isInteger(req.body.price) || req.body.price < 100) throw fail(400, 'Enter a price of at least 100 RWF');
      await q('UPDATE settings SET price=? WHERE id=1', [req.body.price]);
      res.json({});
    });
  };
  return { open, secure, sync };
}
