import Modal from './Modal';
import Icon from './Icon';
import { LABELS, kindOf } from '../lib/files';
import { size } from '../lib/format';

export default function FilePreview({ view, onClose }) {
  if (!view) return null;

  const kind = kindOf(view.type);

  return (
    <Modal open onClose={onClose} title={view.name} wide flush>
      <div className="preview-meta">
        <Icon name="file-lines" />
        <span>{LABELS[kind] || 'File'}</span>
        {view.size ? <span>· {size(view.size)}</span> : null}
        <span style={{ marginLeft: 'auto' }}>Preview</span>
      </div>

      {view.html !== undefined ? (
        <iframe className="preview-frame" sandbox="" srcDoc={view.html} title={view.name} />
      ) : view.text !== undefined ? (
        <pre className="preview-text">{view.text}</pre>
      ) : view.type === 'application/pdf' ? (
        <iframe className="preview-frame" src={view.url} title={view.name} />
      ) : String(view.type).startsWith('video/') ? (
        <div className="preview-media">
          <video src={view.url} controls autoPlay playsInline />
        </div>
      ) : (
        <div className="preview-media">
          <img src={view.url} alt={view.name} />
        </div>
      )}
    </Modal>
  );
}
