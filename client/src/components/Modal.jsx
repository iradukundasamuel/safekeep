import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

export default function Modal({ open, onClose, title, children, wide, flush }) {
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="modal-root">
      <div className="modal-scrim" onClick={onClose} />
      <div
        className={wide ? 'modal wide' : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panel}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn icon-only" onClick={onClose} aria-label="Close">
            <Icon name="xmark" />
          </button>
        </header>
        <div className={flush ? 'modal-body flush' : 'modal-body'}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
