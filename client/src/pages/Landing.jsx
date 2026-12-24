import Icon from '../components/Icon';
import Reveal from '../components/Reveal';

const TICKER = [
  'National ID',
  'Passport',
  'Driving permit',
  'Birth certificate',
  'Diploma',
  'Transcripts',
  'CV',
  'Work contract',
  'Land title',
  'Rental agreement',
  'Receipts',
  'Insurance papers',
];

const FEATURES = [
  {
    icon: 'cloud-arrow-up',
    title: 'Upload in one go',
    text: 'Add one or several files at once, up to 5 MB together. Photos are made smaller before they are saved.',
  },
  {
    icon: 'eye',
    title: 'Open anything',
    text: 'Read PDFs, photos, videos, Word documents and code files right inside the app, or download any file.',
  },
  {
    icon: 'chart-simple',
    title: 'Grow when you need',
    text: 'Watch the space you use fill up, then upgrade with mobile money when you need more room.',
  },
];

const CATEGORIES = [
  {
    icon: 'id-card',
    title: 'Personal papers',
    text: 'National ID, passport, driving permit and birth certificate.',
  },
  {
    icon: 'graduation-cap',
    title: 'School and work',
    text: 'Diplomas, transcripts, your CV and employment contracts.',
  },
  {
    icon: 'house',
    title: 'Home and business',
    text: 'Land titles, rental agreements, receipts and insurance papers.',
  },
];

const STEPS = [
  {
    title: 'Create your account',
    text: 'Your name, email and phone number are all we need. It takes less than a minute.',
  },
  {
    title: 'Upload your documents',
    text: 'Drag them in from your phone or computer. We keep the originals exactly as they are.',
  },
  {
    title: 'Open them anywhere',
    text: 'Sign in on any device and your papers are there, ready to view or download.',
  },
];

const FAQ = [
  {
    q: 'Which files can I upload?',
    a: 'Any file, one or several at a time, up to 5 MB together, while you have space left. Photos may be made smaller before they are saved, so keep your originals.',
  },
  {
    q: 'What happens when my space is full?',
    a: 'Delete files you no longer need, or upgrade your plan from the dashboard. Upgrades are paid with MTN Mobile Money, Airtel Money or Pesapal.',
  },
  {
    q: 'Who can see my documents?',
    a: 'Only you. Every file is tied to your account and served through a signed request, so nobody else can open it — not even with the link.',
  },
  {
    q: 'How do I get help?',
    a: 'Open the Contact page to call us or send a WhatsApp message. We answer during working hours, Monday to Saturday.',
  },
];

const DOCS = [
  ['id-card', 'National ID', 'PDF · 248 KB'],
  ['graduation-cap', 'University Diploma', 'PDF · 512 KB'],
  ['file-signature', 'Employment Contract', 'PDF · 184 KB'],
  ['house', 'Land Title', 'PDF · 734 KB'],
];

export default function Landing({ onAuth }) {
  return (
    <div>
      {/* ---------- hero ---------- */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Personal document vault · Rwanda</p>
            <h1>
              Keep your important documents in <em>one safe place</em>.
            </h1>
            <p className="lede">
              SafeKeep stores your IDs, certificates and contracts online, so you can view or
              download them whenever you need them — from any device, at any hour.
            </p>

            <div className="hero-actions">
              <button type="button" className="btn lg" onClick={() => onAuth(true)}>
                Create account <Icon name="arrow-right" />
              </button>
              <button type="button" className="btn ghost lg" onClick={() => onAuth(false)}>
                Sign in
              </button>
            </div>

            <ul className="hero-facts">
              <li>
                <Icon name="check" /> Free space to start
              </li>
              <li>
                <Icon name="check" /> Any file type
              </li>
              <li>
                <Icon name="check" /> WhatsApp support
              </li>
            </ul>
          </div>

          <div className="hero-visual">
            <div className="stack-wrap">
              <span className="stack-back one" aria-hidden="true" />
              <span className="stack-back two" aria-hidden="true" />
              <div className="stack">
                <div className="stack-head">
                  <span>My vault</span>
                  <span className="badge ok">
                    <Icon name="lock" /> Private
                  </span>
                </div>
                {DOCS.map(([icon, name, meta]) => (
                  <div className="stack-doc" key={name}>
                    <i>
                      <Icon name={icon} />
                    </i>
                    <div>
                      <strong>{name}</strong>
                      <small>{meta}</small>
                    </div>
                    <Icon name="circle-check" />
                  </div>
                ))}
                <div className="seal">
                  <span>
                    Safe
                    <br />
                    &amp; sealed
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- ticker ---------- */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map(copy => (
            <div className="ticker-group" key={copy}>
              {TICKER.map(item => (
                <span key={item}>{item}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ---------- features ---------- */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">What you get</p>
            <h2>Everything you need for your papers</h2>
            <p className="lede">
              A quiet, dependable place for the documents that are hard to replace.
            </p>
          </Reveal>

          <Reveal className="feature-grid" delay={80}>
            {FEATURES.map((feature, index) => (
              <article className="feature" key={feature.title}>
                <span className="feature-num">0{index + 1}</span>
                <span className="feature-icon">
                  <Icon name={feature.icon} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- categories ---------- */}
      <section className="section" style={{ background: 'var(--card)', borderBlock: '1px solid var(--border)' }}>
        <div className="container split">
          <Reveal className="split-aside">
            <p className="eyebrow">The collection</p>
            <h2>What you can keep here</h2>
            <p className="lede">
              From the paper you were born with to the contract you signed last week — one
              index, always in reach.
            </p>
            <button type="button" className="btn ghost" onClick={() => onAuth(true)}>
              Start your vault <Icon name="arrow-right" />
            </button>
          </Reveal>

          <Reveal className="cat-list" delay={80}>
            {CATEGORIES.map(category => (
              <article className="cat" key={category.title}>
                <span className="cat-icon">
                  <Icon name={category.icon} />
                </span>
                <div>
                  <h3>{category.title}</h3>
                  <p>{category.text}</p>
                </div>
              </article>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- steps ---------- */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">How it works</p>
            <h2>Three steps, then never worry again</h2>
          </Reveal>

          <Reveal as="ol" className="steps" delay={80}>
            {STEPS.map(step => (
              <li className="step" key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- faq ---------- */}
      <section className="section" style={{ background: 'var(--card)', borderBlock: '1px solid var(--border)' }}>
        <div className="container-narrow">
          <Reveal className="section-head">
            <p className="eyebrow">Questions</p>
            <h2>Common questions</h2>
          </Reveal>

          <Reveal className="faq" delay={60}>
            {FAQ.map(item => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- cta ---------- */}
      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <h2>Your papers deserve better than a drawer.</h2>
            <p>
              Create your account today and put the documents that matter in a place you can
              always reach.
            </p>
          </div>
          <div className="row">
            <button type="button" className="btn lg" onClick={() => onAuth(true)}>
              Create account <Icon name="arrow-right" />
            </button>
            <button type="button" className="btn ghost lg" onClick={() => onAuth(false)}>
              Sign in
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
