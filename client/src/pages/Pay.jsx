import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { Act, Form } from '../components/Action';
import { api } from '../lib/api';
import { money } from '../lib/format';

export default function Pay({ me, run, onClose }) {
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState('');
  const [loadError, setLoadError] = useState('');
  const checking = useRef(false);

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
    else {
      setStatus(result.status || 'pending');
      await refresh();
      // Stops the "prompt sent" message from showing for a rejected request.
      if (result.status === 'failed') throw new Error('The payment failed. Check the number and try again.');
    }
  };

  const last = info?.last;

  useEffect(() => {
    if (last?.provider !== 'getpaid' || last.status !== 'pending') return undefined;
    const timer = setInterval(async () => {
      if (checking.current) return;
      checking.current = true;
      try {
        const result = await api(`/pay/${last.id}/check`, 'POST');
        setStatus(result.status);
        const paymentInfo = await api('/pay');
        setInfo({ ...paymentInfo, methods: Array.isArray(paymentInfo.methods) ? paymentInfo.methods : [] });
        if (result.status === 'succeeded') await run(async () => {});
      } catch {
        // A temporary provider/network error should not interrupt the payer's prompt.
      } finally {
        checking.current = false;
      }
    }, 4000);
    return () => clearInterval(timer);
    // Poll the current pending payment until the server confirms a terminal state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id, last?.provider, last?.status]);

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
              label={info.methods.length ? 'Send payment prompt' : 'I have paid'}
              done={info.methods.length ? 'Prompt sent. Enter your PIN on your phone to confirm.' : 'Payment sent for approval'}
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
                          <span>GetPaid · MTN MoMo / Airtel Money</span>
                          <small>Network detected from the phone number</small>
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
                  <p className="notice">
                    <Icon name="circle-info" />
                    <span>
                      A payment prompt will appear on this phone. Enter your mobile money PIN there to
                      confirm. SafeKeep never asks for your PIN.
                    </span>
                  </p>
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

          {last && last.provider !== 'manual' && last.status !== 'succeeded' && me.plan === 'free' && (
            <div className="notice">
              <Icon name="receipt" />
              <span style={{ flex: 1 }}>
                Payment {last.status === 'pending' ? 'waiting for your PIN on your phone' : 'status'}:{' '}
                <strong>{status || last.status}</strong>
              </span>
              {last.provider === 'getpaid' && last.status === 'pending' && (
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
            {info.configured
              ? 'GetPaid-confirmed payments activate your upgrade automatically. You keep every file you already uploaded.'
              : 'Manual payments are reviewed by the admin. You keep every file you already uploaded.'}
          </p>
        </div>
      )}
    </Modal>
  );
}
