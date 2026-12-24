import Icon from './Icon';
import { tel, whatsapp } from '../lib/format';

export default function Footer({ go, me, onAuth, phone }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <span className="brand" style={{ margin: 0 }}>
              <img src="/logo.svg" alt="" />
              SafeKeep
            </span>
            <p>Your IDs, certificates and contracts, kept in one safe place.</p>
            {phone && (
              <a className="wa-btn" href={whatsapp(phone)} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" brand /> Text us on WhatsApp
              </a>
            )}
          </div>

          <div>
            <h4>Quick links</h4>
            <div className="footer-links">
              <button type="button" onClick={() => go('home')}>
                {me ? 'My space' : 'Home'}
              </button>
              <button type="button" onClick={() => go('contact')}>
                Contact us
              </button>
              {!me && (
                <>
                  <button type="button" onClick={() => onAuth(false)}>
                    Sign in
                  </button>
                  <button type="button" onClick={() => onAuth(true)}>
                    Create account
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <h4>Get in touch</h4>
            <div className="footer-links">
              {phone ? (
                <a href={tel(phone)}>{phone}</a>
              ) : (
                <span className="faint">Number not available</span>
              )}
              <a href="https://goprintechnologies.onrender.com" target="_blank" rel="noreferrer">
                GoPrin Technologies
              </a>
            </div>
          </div>
        </div>

        <div className="footer-legal">
          <span>© {new Date().getFullYear()} SafeKeep. All rights reserved.</span>
          <span>
            Built by{' '}
            <a href="https://goprintechnologies.onrender.com" target="_blank" rel="noreferrer">
              GoPrin Technologies
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
