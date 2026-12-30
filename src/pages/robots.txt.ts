import type { APIRoute } from 'astro'
export const GET: APIRoute = ({ site }) =>
  new Response(
    'User-agent: *\n' +
      (import.meta.env.PUBLIC_INDEXABLE === 'true'
        ? 'Allow: /\nSitemap: ' + new URL('/sitemap.xml', site)
        : 'Disallow: /') +
      '\n',
  )
