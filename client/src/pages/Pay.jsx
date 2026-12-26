import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { Act, Form } from '../components/Action';
import { api } from '../lib/api';
import { money } from '../lib/format';

const NAMES = { pesapal: 'Pesapal', mtn: 'MTN Mobile Money', airtel: 'Airtel Money' };

export default function Pay({ me, run, onClose }) {
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState('');
  const [loadError, setLoadError] = useState('');

  const refresh = async () => {
    setLoadError('');
    try {
      const paymentInfo = await api('/pay');
      setInfo({ ...paymentInfo, methods: Array.isArray(paymentInfo.methods) ? paymentInfo.methods : [] });
      return paymentInfo;
    } catch (error) {
      setLoadError(error.message || 'Could not load payment options. Please try again.');
      throw error;
    }
  };

  useEffect(() => {
    run(refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = async data => {
    const result = await api('/pay', 'POST', Object.fromEntries(data));
    if (result.url) window.location.href = result.url;
    else await refresh();
  };

  const last = info?.last;

  return (
    <Modal open onClose={onClose} title="Upgrade your space">
      {!info ? (
        loadError ? (
          <div className="stack">
            <p className="notice bad" role="alert">
              <Icon name="circle-exclamation" />
              <span>{loadError}</span>
            </p>
            <button type="button" className="btn" onClick={() => run(refresh)}>
              Try again
            </button>
          </div>
        ) : (
          <p className="muted">Loading payment options…</p>
        )
      ) : (
        <div className="stack" style={{ gap: '1.15rem' }}>
          <div className="pay-summary">
            <div>
              <p className="eyebrow plain">Pro plan</p>
              <strong>{me.pro_mb} MB</strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p className="eyebrow plain">One payment</p>
              <strong>{money(info.price)}</strong>
            </div>
          </div>

          {me.plan !== 'free' ? (
            <p className="notice ok">
              <Icon name="circle-check" />
              <span>Your upgrade is active. You have {me.pro_mb} MB of space.</span>
            </p>
          ) : me.upgrade_requested ? (
            <p className="notice warn">
              <Icon name="clock" />
              <span>Payment sent. Your upgrade starts as soon as the admin approves it.</span>
            </p>
          ) : (
            <Form
              className="stack"
              run={run}
              task={pay}
              busy="Sending…"
              label={info.methods.length ? 'Pay now' : 'I have paid'}
              done={info.methods.length ? 'Opening the payment page' : 'Payment sent for approval'}
            >
              {info.methods.length ? (
                <>
                  <div className="field">
                    <span className="label">Pay with</span>
                    <div className="pay-methods">
                      {info.methods.map((method, index) => (
                        <label className="pay-method" key={method}>
                          <input
                            type="radio"
                            name="method"
                            value={method}
                            defaultChecked={index === 0}
                          />
                          <span>{NAMES[method] || method}</span>
                          <small>{method === 'pesapal' ? 'Secure checkout' : 'Mobile money'}</small>
                        </label>
                      ))}
                    </div>
                  </div>
                  <label className="field">
                    <span className="label">Phone number that will pay</span>
                    <input
                      className="input"
                      name="phone"
                      type="tel"
                      defaultValue={me.phone}
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  <p className="notice">
                    <Icon name="circle-info" />
                    <span>
                      Send <strong>{money(info.price)}</strong> by mobile money to{' '}
                      <strong>{info.number}</strong>, then enter the transaction ID from your
                      message.
                    </span>
                  </p>
                  <label className="field">
                    <span className="label">Transaction ID</span>
                    <input
                      className="input"
                      name="txn"
                      placeholder="e.g. 1234567890"
                      required
                    />
                  </label>
                </>
              )}
            </Form>
          )}

          {last && last.provider !== 'manual' && last.status !== 'paid' && me.plan === 'free' && (
            <div className="notice">
              <Icon name="receipt" />
              <span style={{ flex: 1 }}>
                Last payment: <strong>{last.status}</strong>
                {status ? ` — now ${status}` : ''}
              </span>
              {last.status === 'pending' && (
                <Act
                  className="btn sm ghost"
                  run={run}
                  busy="Checking…"
                  done={() => `Payment is ${status}`}
                  start={() => async () => {
                    const result = await api(`/pay/${last.id}/check`, 'POST');
                    setStatus(result.status);
                    await refresh();
                  }}
                >
                  Check payment
                </Act>
              )}
            </div>
          )}

          <p className="faint" style={{ fontSize: '0.75rem' }}>
            Upgrades are approved by our team, usually within a few hours. You keep every file you
            already uploaded.
          </p>
        </div>
      )}
    </Modal>
  );
}
