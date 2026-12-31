// The static site never receives provider credentials or sends form values.
const endpoint = (
  import.meta.env.PUBLIC_QUOTES_URL ||
  (document.documentElement.dataset.base === '/' ? '/api/market' : '')
)?.replace(/\/$/, '')
export async function api(path: string) {
  if (!endpoint || !/^(catalog|(entry|convert)\/[A-Z]{6})$/.test(path)) return null
  try {
    const url = new URL(endpoint + '/' + path, location.origin)
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return null
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(22000),
    })
    if (!response.ok) return null
    const result = await response.json()
    if (path === 'catalog') return result
    if (!Number.isFinite(result?.rate) || !Number.isFinite(result?.time)) return null
    // Device clocks drift. Restate the quote time on this device's clock using the server's.
    if (Number.isFinite(result.now)) result.time += Date.now() - result.now
    return result
  } catch {
    return null
  }
}
