import Icon from '../components/Icon';
import Reveal from '../components/Reveal';
import { tel, whatsapp } from '../lib/format';

export default function Contact({ phone }) {
  return (
    <div>
      <section className="contact-hero">
        <div className="container">
          <p className="eyebrow">Contact</p>
          <h1 style={{ marginTop: '0.9rem', maxWidth: '18ch' }}>
            Talk to a person, <em className="italic" style={{ color: 'var(--accent)' }}>not a form</em>.
          </h1>
          <p className="lede" style={{ marginTop: '1rem' }}>
            Questions about your account, your space or an upgrade? Call us or send a message on
            WhatsApp — we answer during working hours.
          </p>
        </div>
      </section>

      <div className="container contact-grid">
        <Reveal>
          <h2 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)' }}>Reach us directly</h2>
          <dl className="contact-list">
            <div className="contact-item">
              <dt>Phone</dt>
              <dd>{phone ? <a href={tel(phone)}>{phone}</a> : 'Not available right now'}</dd>
            </div>
            <div className="contact-item">
              <dt>WhatsApp</dt>
              <dd>{phone ? 'Message us any time — we reply the same day' : 'Not available right now'}</dd>
            </div>
            <div className="contact-item">
              <dt>Hours</dt>
              <dd>Monday to Saturday, 08:00 – 18:00 (CAT)</dd>
            </div>
            <div className="contact-item">
              <dt>Built by</dt>
              <dd>
                <a href="https://goprintechnologies.onrender.com" target="_blank" rel="noreferrer">
                  GoPrin Technologies
                </a>
              </dd>
            </div>
          </dl>
        </Reveal>

        <Reveal delay={80}>
          <div className="contact-card">
            <span className="badge accent" style={{ alignSelf: 'flex-start' }}>
              <Icon name="headset" /> Support
            </span>
            <h3>We are one message away</h3>
            <p className="muted" style={{ fontSize: '0.9375rem' }}>
              {phone
                ? 'Choose whichever is easier. Both reach the same team.'
                : 'The contact number is not available right now. Please try again later.'}
            </p>

            {phone && (
              <>
                <a className="btn" href={tel(phone)}>
                  <Icon name="phone" /> Call {phone}
                </a>
                <a className="wa-btn" href={whatsapp(phone)} target="_blank" rel="noreferrer">
                  <Icon name="whatsapp" brand /> Text us on WhatsApp
                </a>
              </>
            )}

            <p className="contact-note">
              For account security we never ask for your password by phone, WhatsApp or email.
            </p>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
