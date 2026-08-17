const GRAPH = 'https://graph.threads.net/v1.0';

async function api(path, { method = 'GET', token, params = {} } = {}) {
  const url = new URL(`${GRAPH}${path}`);
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') body.set(k, String(v));
  if (method === 'GET') {
    for (const [k, v] of body) url.searchParams.set(k, v);
    if (token) url.searchParams.set('access_token', token);
  } else if (token) body.set('access_token', token);
  const res = await fetch(url, { method, headers: method === 'GET' ? undefined : { 'content-type': 'application/x-www-form-urlencoded' }, body: method === 'GET' ? undefined : body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data?.error?.message || `Threads API error ${res.status}`);
  return data;
}

async function getProfile(token) {
  return api('/me', { token, params: { fields: 'id,username,name,threads_profile_picture_url' } });
}

async function publish({ userId, token, text, imageUrl }) {
  if (!text?.trim() && !imageUrl) throw new Error('Konten kosong.');
  const params = imageUrl
    ? { media_type: 'IMAGE', image_url: imageUrl, text: text || '' }
    : { media_type: 'TEXT', text };
  const container = await api(`/${encodeURIComponent(userId)}/threads`, { method: 'POST', token, params });
  if (!container.id) throw new Error('Threads tidak mengembalikan creation_id.');
  const published = await api(`/${encodeURIComponent(userId)}/threads_publish`, { method: 'POST', token, params: { creation_id: container.id } });
  return { creationId: container.id, mediaId: published.id };
}

module.exports = { getProfile, publish };
