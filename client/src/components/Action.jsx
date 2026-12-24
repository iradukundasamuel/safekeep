import { useState } from 'react';
import Icon from './Icon';

/**
 * A button that reports what it is doing.
 * `start` returns the work to run, or nothing when the person cancels.
 */
export function Act({ run, start, busy, done, icon, children, className = 'btn', ...props }) {
  const [on, setOn] = useState(false);

  const click = async () => {
    const task = start();
    if (!task) return;
    setOn(true);
    await run(task, done);
    setOn(false);
  };

  return (
    <button
      type="button"
      className={className}
      {...props}
      disabled={on || props.disabled}
      aria-busy={on}
      onClick={click}
    >
      {(on || icon) && <Icon name={on ? 'spinner' : icon} spin={on} />}
      {on ? busy : children}
    </button>
  );
}

/** The same idea for forms. */
export function Form({ run, task, busy, done, label, children, after, className = '', ...props }) {
  const [on, setOn] = useState(false);

  const submit = async event => {
    event.preventDefault();
    if (on) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setOn(true);
    await run(() => task(data, form), done);
    setOn(false);
  };

  return (
    <form {...props} className={className} onSubmit={submit}>
      {children}
      <div className="form-actions">
        <button className="btn" disabled={on} aria-busy={on}>
          {on && <Icon name="spinner" spin />}
          {on ? busy : label}
        </button>
        {after}
      </div>
    </form>
  );
}
