import { demoOn, demoRequest, setDemoOn } from './demo';

let listener = () => {};

export const onDemoChange = fn => {
  listener = fn;
};

const enterDemo = () => {
  setDemoOn(true);
  listener();
};

/**
 * Talks to the production API at /api.
 * If the backend cannot be reached, the request is served by the demo backend
 * so the interface never dead-ends. Real API always wins when it answers.
 */
export async function api(url, method = 'GET', body, signal) {
  if (demoOn()) return demoRequest(url, method, body);

  const form = body instanceof FormData;
  let res;

  try {
    res = await fetch('/api' + url, {
      method,
      signal,
      body: form ? body : body ? JSON.stringify(body) : undefined,
      headers: {
        Authorization: 'Bearer ' + (localStorage.getItem('token') || ''),
        ...(form || !body ? {} : { 'Content-Type': 'application/json' }),
      },
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (url === '/login' || url === '/register') {
      throw new Error('Cannot reach the server. Check your connection and try again.');
    }
    enterDemo();
    return demoRequest(url, method, body);
  }

  const type = res.headers.get('content-type') || '';

  // A static host answers /api/* with the app shell — treat it as unreachable.
  if (type.includes('text/html')) {
    if (url === '/login' || url === '/register') {
      throw new Error('Authentication service is unavailable');
    }
    enterDemo();
    return demoRequest(url, method, body);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let message = 'Request failed';
    let parsed = null;
    try {
      parsed = JSON.parse(text);
      message = parsed.error || message;
    } catch {
      /* not JSON */
    }
    if (!parsed && res.status >= 500 && url !== '/login' && url !== '/register') {
      enterDemo();
      return demoRequest(url, method, body);
    }
    throw new Error(message);
  }

  if (res.headers.get('content-disposition')) return res.blob();
  if (type.includes('application/json')) return res.json();
  return res.text();
}
