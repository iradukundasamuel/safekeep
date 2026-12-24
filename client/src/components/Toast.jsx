import Icon from './Icon';

export default function ToastStack({ items }) {
  if (!items.length) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {items.map(item => (
        <p key={item.id} className={item.bad ? 'toast bad' : 'toast'}>
          <Icon name={item.bad ? 'circle-exclamation' : 'circle-check'} />
          {item.text}
        </p>
      ))}
    </div>
  );
}
