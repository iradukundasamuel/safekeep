import { randomUUID } from 'node:crypto';

const FIELDS = { pesapal: ['consumer_key', 'consumer_secret'], mtn: ['subscription_key', 'api_user', 'api_key'], airtel: ['client_id', 'client_secret'] };

export default async function payments(app, q, fail, limiter) {
  await q(`CREATE TABLE IF NOT EXISTS gateways(name VARCHAR(10) PRIMARY KEY, config TEXT NOT NULL)`);
  await q(`CREATE TABLE IF NOT EXISTS payments(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, provider VARCHAR(10) NOT NULL,
    ref VARCHAR(80) NOT NULL, amount INT NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending', UNIQUE(provider,ref),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)`);
  try { await q('ALTER TABLE settings ADD price INT NOT NULL DEFAULT 5000'); }
  catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }

  const config = async name => { const [g] = await q('SELECT config FROM gateways WHERE name=?', [name]); return g && JSON.parse(g.config); };
  const call = async (url, { body, headers, method } = {}) => {
    const r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), body: body && JSON.stringify(body),
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...headers }, signal: AbortSignal.timeout(20000) });
    const text = await r.text();
    if (!r.ok) { console.error(url, r.status, text); throw fail(502, 'The payment service refused the request'); }
    return text ? JSON.parse(text) : {};
  };

  async function connect(name, c) {
    if (name === 'pesapal') {
      const base = c.live ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3';
      const t = await call(base + '/api/Auth/RequestToken', { body: { consumer_key: c.consumer_key, consumer_secret: c.consumer_secret } });
      if (!t.token) throw fail(502, 'Pesapal keys were not accepted');
      return { base, headers: { Authorization: 'Bearer ' + t.token } };
    }
    if (name === 'mtn') {
      const base = c.live ? 'https://proxy.momoapi.mtn.com' : 'https://sandbox.momodeveloper.mtn.com';
      const key = { 'Ocp-Apim-Subscription-Key': c.subscription_key };
      const t = await call(base + '/collection/token/', { method: 'POST',
        headers: { ...key, Authorization: 'Basic ' + Buffer.from(`${c.api_user}:${c.api_key}`).toString('base64') } });
      return { base, headers: { ...key, Authorization: 'Bearer ' + t.access_token, 'X-Target-Environment': c.live ? 'mtnrwanda' : 'sandbox' } };
    }
    const base = c.live ? 'https://openapi.airtel.africa' : 'https://openapiuat.airtel.africa';
    const t = await call(base + '/auth/oauth2/token', { body: { client_id: c.client_id, client_secret: c.client_secret, grant_type: 'client_credentials' } });
    return { base, headers: { Authorization: 'Bearer ' + t.access_token, 'X-Country': 'RW', 'X-Currency': 'RWF' } };
  }

  // asks the provider directly, so a user cannot fake a successful payment
  async function check(p) {
    if (p.status !== 'pending' || p.provider === 'manual') return p.status;
    const c = await config(p.provider);
    if (!c) return p.status;
    const g = await connect(p.provider, c);
    let status = 'pending';
    if (p.provider === 'pesapal') {
      const r = await call(`${g.base}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(p.ref)}`, g);
      const s = r.payment_status_description?.toUpperCase();
      if (s === 'COMPLETED' && Number(r.amount) >= p.amount && r.currency === 'RWF') status = 'paid';
      else if (s === 'FAILED') status = 'failed';
    } else if (p.provider === 'mtn') {
      const r = await call(`${g.base}/collection/v1_0/requesttopay/${p.ref}`, g);
      status = { SUCCESSFUL: 'paid', FAILED: 'failed' }[r.status] || 'pending';
    } else {
      const r = await call(`${g.base}/standard/v1/payments/${p.ref}`, g);
      status = { TS: 'paid', TF: 'failed' }[r.data?.transaction?.status] || 'pending';
    }
    if (status !== 'pending') await q("UPDATE payments SET status=? WHERE id=? AND status='pending'", [status, p.id]);
    if (status === 'paid') await q("UPDATE users SET upgrade_requested=1 WHERE id=? AND plan='free'", [p.user_id]);
    return status;
  }

  async function start(name, c, user, amount, phone) {
    const g = await connect(name, c), id = randomUUID();
    const msisdn = phone.replace(/\D/g, '').replace(/^0/, '250');
    if (name === 'pesapal') {
      const app_url = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
      const ipn = await call(g.base + '/api/URLSetup/RegisterIPN', { headers: g.headers,
        body: { url: app_url + '/api/pesapal/ipn', ipn_notification_type: 'GET' } });
      const r = await call(g.base + '/api/Transactions/SubmitOrderRequest', { headers: g.headers, body: {
        id, currency: 'RWF', amount, description: 'SafeKeep upgrade', callback_url: app_url, notification_id: ipn.ipn_id,
        billing_address: { email_address: user.email, phone_number: msisdn } } });
      if (!r.redirect_url) throw fail(502, 'Pesapal did not return a payment page');
      return { ref: r.order_tracking_id, url: r.redirect_url };
    }
    if (name === 'mtn') {
      await call(g.base + '/collection/v1_0/requesttopay', { headers: { ...g.headers, 'X-Reference-Id': id }, body: {
        amount: String(amount), currency: c.live ? 'RWF' : 'EUR', externalId: id,
        payer: { partyIdType: 'MSISDN', partyId: msisdn }, payerMessage: 'SafeKeep upgrade', payeeNote: 'SafeKeep upgrade' } });
    } else {
      const short = id.replace(/-/g, '');
      const r = await call(g.base + '/merchant/v1/payments/', { headers: g.headers, body: { reference: 'SafeKeep upgrade',
        subscriber: { country: 'RW', currency: 'RWF', msisdn: msisdn.replace(/^250/, '') },
        transaction: { amount, country: 'RW', currency: 'RWF', id: short } } });
      if (r.status?.success === false) throw fail(502, r.status.message || 'Airtel refused the payment');
      return { ref: short };
    }
    return { ref: id };
  }

  // call before the sign-in check: Pesapal has no user token
  const open = () => app.get('/api/pesapal/ipn', async (req, res) => {
    const { OrderTrackingId, OrderMerchantReference, OrderNotificationType } = req.query;
    const [p] = await q("SELECT * FROM payments WHERE provider='pesapal' AND ref=?", [String(OrderTrackingId)]);
    if (p) await check(p);
    res.json({ orderNotificationType: OrderNotificationType, orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
  });

  const secure = () => {
    const info = async () => (await q('SELECT price, contact_phone AS number FROM settings WHERE id=1'))[0];
    const saved = async () => (await q('SELECT name FROM gateways')).map(g => g.name);
    app.get('/api/pay', async (req, res) => {
      const [last] = await q('SELECT id,provider,status FROM payments WHERE user_id=? ORDER BY id DESC LIMIT 1', [req.user.id]);
      res.json({ ...await info(), methods: await saved(), last });
    });
    app.post('/api/pay', limiter, async (req, res) => {
      const { method, phone = '', txn = '' } = req.body;
      if (req.user.plan !== 'free') throw fail(400, 'You already have the upgrade plan');
      if (req.user.upgrade_requested) throw fail(400, 'Your payment is already waiting for admin approval');
      const { price } = await info(), methods = await saved();
      if (!methods.length) {
        if (!/^[\w.-]{5,60}$/.test(txn)) throw fail(400, 'Enter the transaction ID from your payment message');
        try { await q("INSERT INTO payments(user_id,provider,ref,amount) VALUES(?,'manual',?,?)", [req.user.id, txn, price]); }
        catch (e) { throw e.code === 'ER_DUP_ENTRY' ? fail(409, 'That transaction ID was already used') : e; }
        await q('UPDATE users SET upgrade_requested=1 WHERE id=?', [req.user.id]);
        return res.json({});
      }
      if (!methods.includes(method)) throw fail(400, 'Choose a payment method');
      if (!/^\+?[\d\s-]{9,20}$/.test(phone)) throw fail(400, 'Enter the phone number that will pay');
      const { ref, url } = await start(method, await config(method), req.user, price, phone);
      await q('INSERT INTO payments(user_id,provider,ref,amount) VALUES(?,?,?,?)', [req.user.id, method, ref, price]);
      res.json({ url });
    });
    app.post('/api/pay/:id/check', async (req, res) => {
      const [p] = await q('SELECT * FROM payments WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
      if (!p) throw fail(404, 'Payment not found');
      res.json({ status: await check(p) });
    });
    const admin = (req, res, next) => { if (req.user.role !== 'admin') throw fail(403, 'Admins only'); next(); };
    app.get('/api/admin/pay', admin, async (req, res) => res.json({ ...await info(), saved: await saved() }));
    app.put('/api/admin/price', admin, async (req, res) => {
      if (!Number.isInteger(req.body.price) || req.body.price < 100) throw fail(400, 'Enter a price of at least 100 RWF');
      await q('UPDATE settings SET price=? WHERE id=1', [req.body.price]);
      res.json({});
    });
    app.put('/api/admin/gateway/:name', admin, async (req, res) => {
      const { name } = req.params, fields = FIELDS[name];
      if (!fields) throw fail(404, 'Unknown payment service');
      if (req.body.remove) await q('DELETE FROM gateways WHERE name=?', [name]);
      else {
        if (!fields.every(f => String(req.body[f] || '').trim())) throw fail(400, 'Fill in every key');
        const data = JSON.stringify({ ...Object.fromEntries(fields.map(f => [f, req.body[f].trim()])), live: !!req.body.live });
        await q('INSERT INTO gateways VALUES(?,?) ON DUPLICATE KEY UPDATE config=?', [name, data, data]);
      }
      res.json({});
    });
  };
  return { open, secure };
}
