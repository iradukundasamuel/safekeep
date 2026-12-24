import { useEffect, useState } from 'react';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';

export default function Header({ page, go, me, onAuth, onSignOut }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const items = [
    { id: 'home', label: me ? 'My space' : 'Home', icon: 'house' },
    { id: 'contact', label: 'Contact', icon: 'phone' },
  ];

  const jump = id => {
    go(id);
    setOpen(false);
  };

  return (
    <>
      <header className="masthead">
        <div className="container masthead-inner">
          <button type="button" className="brand" onClick={() => jump('home')} aria-label="SafeKeep home">
            <img src="/logo.svg" alt="" />
            <span>
              SafeKeep
              <small>Document vault</small>
            </span>
          </button>

          <nav className="masthead-nav" aria-label="Main">
            {items.map(item => (
              <button
                key={item.id}
                type="button"
                className="nav-link"
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => jump(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="masthead-actions">
            <ThemeToggle />
            {me ? (
              <button type="button" className="btn ghost sm desktop-only" onClick={onSignOut}>
                <Icon name="right-from-bracket" /> Sign out
              </button>
            ) : (
              <>
                <button type="button" className="btn ghost sm desktop-only" onClick={() => onAuth(false)}>
                  Sign in
                </button>
                <button type="button" className="btn sm desktop-only" onClick={() => onAuth(true)}>
                  Create account
                </button>
              </>
            )}
            <button
              type="button"
              className="burger"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Icon name="bars" />
            </button>
          </div>
        </div>
      </header>

      {/* Rendered outside the header: its backdrop-filter would otherwise become
          the containing block for this fixed drawer and clip it to the bar. */}
      {open && (
        <>
          <div className="drawer-scrim" onClick={() => setOpen(false)} />
          <aside className="drawer" aria-label="Menu">
            <div className="drawer-head">
              <span className="brand" style={{ margin: 0 }}>
                <img src="/logo.svg" alt="" />
                SafeKeep
              </span>
              <button
                type="button"
                className="btn icon-only"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
              >
                <Icon name="xmark" />
              </button>
            </div>

            {items.map(item => (
              <button
                key={item.id}
                type="button"
                className="nav-link"
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => jump(item.id)}
              >
                <Icon name={item.icon} /> {item.label}
              </button>
            ))}

            <div className="drawer-sep" />

            {me ? (
              <button type="button" className="nav-link" onClick={() => { setOpen(false); onSignOut(); }}>
                <Icon name="right-from-bracket" /> Sign out
              </button>
            ) : (
              <>
                <button type="button" className="nav-link" onClick={() => { setOpen(false); onAuth(false); }}>
                  <Icon name="right-to-bracket" /> Sign in
                </button>
                <button type="button" className="nav-link" onClick={() => { setOpen(false); onAuth(true); }}>
                  <Icon name="user-plus" /> Create account
                </button>
              </>
            )}
          </aside>
        </>
      )}
    </>
  );
}
