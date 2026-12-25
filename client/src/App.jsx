import { useCallback, useEffect, useRef, useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import ToastStack from './components/Toast';
import Icon from './components/Icon';
import Landing from './pages/Landing';
import Contact from './pages/Contact';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import { api, onDemoChange } from './lib/api';
import { demoOn, resetDemo, setDemoOn } from './lib/demo';

export default function App() {
  const [me, setMe] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState('home');
  const [joining, setJoining] = useState(false);
  const [phone, setPhone] = useState('');
  const [off, setOff] = useState(false);
  const [notes, setNotes] = useState([]);
  const [demo, setDemo] = useState(demoOn());
  const [booting, setBooting] = useState(() => Boolean(localStorage.getItem('token')));
  const timers = useRef([]);

  const notify = useCallback((text, bad = false) => {
    const id = Date.now() + Math.random();
    setNotes(list => [...list, { id, text, bad }]);
    const timer = setTimeout(() => {
      setNotes(list => list.filter(note => note.id !== id));
    }, 4200);
    timers.current.push(timer);
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    onDemoChange(() => setDemo(true));
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    setMe(null);
    setAdmin(null);
    setError('');
    setPage('home');
  }, []);

  const load = useCallback(async () => {
    try {
      const user = await api('/me');
      if (user.role === 'admin') setAdmin(await api('/admin'));
      setMe(user);
      return user;
    } catch {
      signOut();
      return null;
    }
  }, [signOut]);

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    load().finally(() => setBooting(false));
  }, [load]);

  useEffect(() => {
    api('/contact')
      .then(info => {
        setOff(!info.enabled);
        setPhone(info.phone || '');
      })
      .catch(() => {});
  }, [me, page]);

  const run = useCallback(
    async (fn, done) => {
      setError('');
      try {
        await fn();
        await load();
        if (done) notify(typeof done === 'function' ? done() : done);
      } catch (err) {
        setError(err.message);
        notify(err.message, true);
      }
    },
    [load, notify],
  );

  const start = join => {
    setJoining(join);
    setPage('login');
  };

  const go = id => {
    setPage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitDemo = () => {
    resetDemo();
    setDemoOn(false);
    window.location.reload();
  };

  if (booting) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', gap: '1rem' }}>
        <img src="/logo.svg" alt="" width="44" height="44" />
        <p className="mono">Opening your vault…</p>
      </div>
    );
  }

  if (me?.role === 'admin' && admin) {
    return (
      <>
        <ToastStack items={notes} />
        <Admin me={me} data={admin} run={run} error={error} onSignOut={signOut} />
      </>
    );
  }

  return (
    <div className="app">
      <ToastStack items={notes} />

      {demo && (
        <div className="demo-bar">
          <span className="dot" />
          <span>
            Demo mode — the API is unreachable, so you are seeing sample data. Sign in with a
            demo account or <strong>demo@safekeep.rw</strong> / <strong>demo1234</strong>.
          </span>
          <button type="button" onClick={exitDemo}>
            Exit demo
          </button>
        </div>
      )}

      <Header
        page={page}
        go={go}
        me={me}
        onAuth={start}
        onSignOut={() => {
          signOut();
          notify('You are signed out');
        }}
      />

      <main className="app-main">
        {off && (
          <div className="container" style={{ paddingTop: '1.25rem' }}>
            <p className="notice warn" role="status">
              <Icon name="circle-info" />
              <span>SafeKeep is turned off for now. Please try again later.</span>
            </p>
          </div>
        )}

        {page === 'contact' ? (
          <Contact phone={phone} />
        ) : page === 'login' ? (
          <Auth
            key={String(joining)}
            joining={joining}
            demo={demo}
            onDone={async message => {
              await load();
              setPage('home');
              notify(message);
            }}
          />
        ) : me ? (
          <Dashboard me={me} run={run} />
        ) : (
          <Landing onAuth={start} />
        )}
      </main>

      <Footer go={go} me={me} onAuth={start} phone={phone} />
    </div>
  );
}
