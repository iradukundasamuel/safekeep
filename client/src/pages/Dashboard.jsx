import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';
import StorageMeter from '../components/StorageMeter';
import FilePreview from '../components/FilePreview';
import { Act } from '../components/Action';
import Pay from './Pay';
import { api } from '../lib/api';
import { date, size } from '../lib/format';
import { ICONS, LABELS, LIMIT, kindOf, shrink, typeOf } from '../lib/files';

const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  oldest: (a, b) => new Date(a.created_at) - new Date(b.created_at),
  name: (a, b) => a.name.localeCompare(b.name),
  size: (a, b) => b.size - a.size,
};

const FILTERS = ['all', 'pdf', 'image', 'video', 'text', 'word', 'other'];

export default function Dashboard({ me, run }) {
  const [view, setView] = useState(null);
  const [paying, setPaying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [over, setOver] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [layout, setLayout] = useState('grid');

  const cancel = useRef(null);
  const search = useRef(null);

  // "/" or Cmd/Ctrl+K jumps to the search field.
  useEffect(() => {
    const onKey = event => {
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const cmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (cmdK || (event.key === '/' && !typing)) {
        event.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const files = useMemo(() => {
    let list = (me.files || []).map(file => ({
      ...file,
      type: typeOf(file.name, file.type),
    }));

    const q = query.trim().toLowerCase();
    if (q) list = list.filter(file => file.name.toLowerCase().includes(q));
    if (filter !== 'all') list = list.filter(file => kindOf(file.type) === filter);

    return [...list].sort(SORTS[sort]);
  }, [me.files, query, filter, sort]);

  const open = file => async () => {
    const blob = await api('/files/' + file.id);

    if (file.type === 'word') {
      const { default: mammoth } = await import('mammoth');
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
      const style =
        '<style>body{font-family:Georgia,serif;line-height:1.6;padding:32px;background:#fff;color:#121212;max-width:760px;margin:auto}img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px 10px}</style>';
      setView({ name: file.name, html: style + value, type: file.type, size: file.size });
      return;
    }

    setView(
      file.type === 'text/plain'
        ? { name: file.name, text: await blob.text(), type: file.type, size: file.size }
        : {
            name: file.name,
            type: file.type,
            size: file.size,
            url: URL.createObjectURL(new Blob([blob], { type: file.type })),
          },
    );
  };

  const close = () => {
    if (view?.url) URL.revokeObjectURL(view.url);
    setView(null);
  };

  const download = file => async () => {
    const url = URL.createObjectURL(await api('/files/' + file.id));
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const send = async list => {
    const picked = [...list];
    if (!picked.length || uploading) return;

    // The limit is for everything chosen together, measured before any photo is made smaller.
    const total = picked.reduce((n, f) => n + f.size, 0);
    if (total > LIMIT) {
      await run(async () => {
        throw new Error(`Those files are ${size(total)}. You can upload up to 5 MB at a time.`);
      });
      return;
    }

    const limitBytes = Number(me.limit) * 1024 * 1024;
    const available = Math.max(0, limitBytes - Number(me.used || 0));
    if (!available) {
      await run(async () => {
        throw new Error('Your storage is full. Delete files or ask the admin for more space.');
      });
      return;
    }

    setUploading(true);
    setCancelling(false);
    const controller = (cancel.current = new AbortController());
    let cancelled = false;

    try {
      const prepared = await Promise.race([
        Promise.all(picked.map(shrink)),
        new Promise(resolve => {
          if (controller.signal.aborted) resolve(null);
          else controller.signal.addEventListener('abort', () => resolve(null), { once: true });
        }),
      ]);
      if (!prepared) {
        await run(async () => {}, 'Upload cancelled');
        return;
      }

      const uploadTotal = prepared.reduce((n, file) => n + file.size, 0);
      if (uploadTotal > available) {
        await run(async () => {
          throw new Error(
            `These files need ${size(uploadTotal)}, but only ${size(available)} of storage is left.`,
          );
        });
        return;
      }

      const data = new FormData();
      prepared.forEach(file => data.append('files', file));

      await run(
        async () => {
          try {
            await api('/files', 'POST', data, controller.signal);
          } catch (err) {
            if (err.name !== 'AbortError') throw err;
            cancelled = true;
          }
        },
        () =>
          cancelled
            ? 'Upload cancelled'
            : picked.length > 1
              ? `${picked.length} files uploaded`
              : `${picked[0].name} uploaded`,
      );
    } finally {
      setUploading(false);
      setCancelling(false);
      if (cancel.current === controller) cancel.current = null;
    }
  };

  const canUpgrade = me.plan === 'free' && me.role !== 'admin';
  const all = me.files || [];

  return (
    <div className="container dash">
      <header className="dash-head">
        <div>
          <p className="eyebrow">Your vault</p>
          <h1>{me.name ? `Hello, ${me.name.split(' ')[0]}` : 'My documents'}</h1>
          <p className="lede">
            {me.files?.length
              ? `${me.files.length} document${me.files.length === 1 ? '' : 's'} kept safe and ready when you need them.`
              : 'Your vault is ready. Upload your first document to get started.'}
          </p>
        </div>

        <div className="dash-head-actions">
          <span className={me.plan === 'pro' ? 'badge accent' : 'badge'}>
            <Icon name={me.plan === 'pro' ? 'crown' : 'leaf'} />
            {me.plan === 'pro' ? 'Pro plan' : 'Free plan'}
          </span>
          {canUpgrade && (
            <button type="button" className="btn" onClick={() => setPaying(true)}>
              <Icon name="arrow-up-right-dots" /> Upgrade
            </button>
          )}
        </div>
      </header>

      <div className="dash-grid">
        <aside className="rail">
          <StorageMeter used={me.used} limit={Number(me.limit) * 1024 * 1024} />

          <label
            className={over ? 'upload over' : 'upload'}
            aria-busy={uploading}
            onDragOver={event => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={event => {
              event.preventDefault();
              setOver(false);
              send(event.dataTransfer.files);
            }}
          >
            <Icon name={uploading ? 'spinner' : 'cloud-arrow-up'} spin={uploading} />
            <strong>{uploading ? 'Uploading…' : 'Upload documents'}</strong>
            <small>Choose or drop files · 5 MB in total</small>
            <input
              type="file"
              multiple
              disabled={uploading}
              onChange={event => {
                send([...event.target.files]);
                event.target.value = '';
              }}
            />
          </label>

          {uploading && (
            <button
              type="button"
              className="btn danger sm"
              disabled={cancelling}
              onClick={() => {
                setCancelling(true);
                cancel.current?.abort();
              }}
              aria-label="Cancel file upload"
            >
              <Icon name={cancelling ? 'spinner' : 'xmark'} spin={cancelling} />
              {cancelling ? 'Cancelling…' : 'Cancel upload'}
            </button>
          )}

          {canUpgrade && (
            <div className="rail-card accent">
              <h3>Need more room?</h3>
              <p>
                Move to {me.pro_mb} MB and keep everything you already uploaded. One payment, no
                subscription.
              </p>
              <button type="button" className="btn accent sm" onClick={() => setPaying(true)}>
                Upgrade to {me.pro_mb} MB
              </button>
            </div>
          )}

          <div className="rail-card">
            <h3>Good to know</h3>
            <p>
              Photos are made smaller before they are saved. Keep your originals somewhere safe
              too.
            </p>
          </div>
        </aside>

        <section className="panel files-panel">
          <div className="panel-head">
            <h2>Your files</h2>
            <span className="count">
              {files.length}
              {files.length !== all.length ? ` / ${all.length}` : ''}
            </span>
          </div>

          <div className="toolbar">
            <span className="input-icon search">
              <Icon name="magnifying-glass" />
              <input
                ref={search}
                className="input"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search your documents"
                aria-label="Search your documents"
              />
            </span>

            <select
              className="select"
              value={filter}
              onChange={event => setFilter(event.target.value)}
              aria-label="Filter by type"
            >
              {FILTERS.map(value => (
                <option key={value} value={value}>
                  {value === 'all' ? 'All types' : LABELS[value]}
                </option>
              ))}
            </select>

            <select
              className="select"
              value={sort}
              onChange={event => setSort(event.target.value)}
              aria-label="Sort files"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
              <option value="size">Largest first</option>
            </select>

            <div className="segmented" role="group" aria-label="Layout">
              <button
                type="button"
                aria-pressed={layout === 'grid'}
                aria-label="Grid view"
                onClick={() => setLayout('grid')}
              >
                <Icon name="table-cells-large" />
              </button>
              <button
                type="button"
                aria-pressed={layout === 'list'}
                aria-label="List view"
                onClick={() => setLayout('list')}
              >
                <Icon name="list" />
              </button>
            </div>
          </div>

          {!files.length ? (
            <div className="empty">
              <Icon name={all.length ? 'magnifying-glass' : 'folder-open'} />
              <h3>{all.length ? 'Nothing matches that search' : 'No documents yet'}</h3>
              <p>
                {all.length
                  ? 'Try a different word, or clear the filters to see everything again.'
                  : 'Upload your first document using the box on the left. You can add several at once.'}
              </p>
              {all.length > 0 && (
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : layout === 'grid' ? (
            <div className="files-grid">
              {files.map(file => {
                const kind = kindOf(file.type);
                return (
                  <article className="file-card" key={file.id}>
                    <span className={`file-kind ${kind}`}>
                      <Icon name={ICONS[kind]} />
                    </span>
                    <h3 className="file-name" title={file.name}>
                      {file.name}
                    </h3>
                    <p className="file-meta">
                      {size(file.size)} · {date(file.created_at)}
                    </p>
                    <div className="file-actions">
                      {file.type && (
                        <Act
                          className="btn icon-only"
                          run={run}
                          icon="eye"
                          busy=""
                          title="View"
                          aria-label={`View ${file.name}`}
                          start={() => open(file)}
                        />
                      )}
                      <Act
                        className="btn icon-only"
                        run={run}
                        icon="download"
                        busy=""
                        title="Download"
                        aria-label={`Download ${file.name}`}
                        done={`${file.name} downloaded`}
                        start={() => download(file)}
                      />
                      <Act
                        className="btn icon-only danger"
                        run={run}
                        icon="trash"
                        busy=""
                        title="Delete"
                        aria-label={`Delete ${file.name}`}
                        done={`${file.name} deleted`}
                        start={() =>
                          window.confirm(`Delete ${file.name}?`) &&
                          (() => api('/files/' + file.id, 'DELETE'))
                        }
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="files-list">
              {files.map(file => {
                const kind = kindOf(file.type);
                return (
                  <div className="file-row" key={file.id}>
                    <span className={`file-kind ${kind}`}>
                      <Icon name={ICONS[kind]} />
                    </span>
                    <div className="file-row-main">
                      <h3 className="file-name" title={file.name}>
                        {file.name}
                      </h3>
                      <p className="file-meta">
                        {size(file.size)} · added {date(file.created_at)}
                      </p>
                    </div>
                    <div className="file-actions">
                      {file.type && (
                        <Act
                          className="btn icon-only"
                          run={run}
                          icon="eye"
                          busy=""
                          title="View"
                          aria-label={`View ${file.name}`}
                          start={() => open(file)}
                        />
                      )}
                      <Act
                        className="btn icon-only"
                        run={run}
                        icon="download"
                        busy=""
                        title="Download"
                        aria-label={`Download ${file.name}`}
                        done={`${file.name} downloaded`}
                        start={() => download(file)}
                      />
                      <Act
                        className="btn icon-only danger"
                        run={run}
                        icon="trash"
                        busy=""
                        title="Delete"
                        aria-label={`Delete ${file.name}`}
                        done={`${file.name} deleted`}
                        start={() =>
                          window.confirm(`Delete ${file.name}?`) &&
                          (() => api('/files/' + file.id, 'DELETE'))
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <FilePreview view={view} onClose={close} />
      {paying && <Pay me={me} run={run} onClose={() => setPaying(false)} />}
    </div>
  );
}
