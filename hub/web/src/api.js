// Thin fetch wrapper. Hub errors come back as {error}, toolbox (FastAPI) errors as {detail}.

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

function errorText(data, res) {
  if (data && typeof data === 'object') {
    if (data.error) return data.error
    if (typeof data.detail === 'string') return data.detail
    if (Array.isArray(data.detail)) return data.detail.map((d) => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join('; ')
  }
  if (typeof data === 'string' && data.trim()) return data.trim().slice(0, 300)
  return `HTTP ${res.status}`
}

export async function api(path, { method = 'GET', body, raw = false, signal } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {}, signal }
  if (body instanceof FormData) opts.body = body
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(body)
  }
  const res = await fetch(path, opts)
  if (raw) return res
  const type = res.headers.get('content-type') || ''
  const data = type.includes('json') ? await res.json().catch(() => null) : await res.text()
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/')) onUnauthorized()
    throw new ApiError(errorText(data, res), res.status)
  }
  return data
}

export const get = (path, opts) => api(path, opts)
export const post = (path, body, opts) => api(path, { ...opts, method: 'POST', body: body ?? {} })
export const put = (path, body) => api(path, { method: 'PUT', body })
export const patch = (path, body) => api(path, { method: 'PATCH', body })
export const del = (path) => api(path, { method: 'DELETE' })

/** Call the toolbox through the hub proxy. */
export const tool = (path, body) => (body === undefined ? get(`/api/tools${path}`) : post(`/api/tools${path}`, body))

/** Upload files; returns the created file rows. */
export function uploadFiles(fileList, { challengeId = null, announce = true } = {}) {
  const fd = new FormData()
  if (challengeId) fd.append('challenge_id', String(challengeId))
  if (!announce) fd.append('announce', '0')
  for (const f of fileList) fd.append('files', f, f.name || 'pasted')
  return post('/api/files', fd)
}
