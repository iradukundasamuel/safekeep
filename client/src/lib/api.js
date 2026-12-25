/** Calls the real SafeKeep backend only. */
export async function api(url, method = 'GET', body, signal) {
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
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  const type = res.headers.get('content-type') || '';

  if (type.includes('text/html')) {
    throw new Error('Authentication service is unavailable');
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let message = 'Request failed';
    try {
      const parsed = JSON.parse(text);
      message = parsed.error || message;
    } catch {
      /* Keep the default message for non-JSON responses. */
    }
    throw new Error(message);
  }

  if (res.headers.get('content-disposition')) return res.blob();
  if (type.includes('application/json')) return res.json();
  return res.text();
}
