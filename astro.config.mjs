import { copyFileSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { middleware } from './api/market.mjs'
import { defineConfig } from 'astro/config'
const staging = process.env.ZENLOT_STAGING === 'true'
export default defineConfig({
  base: staging ? '/zenlot-staging/' : '/',
  integrations: [
    {
      name: 'zenlot-static-files',
      hooks: {
        'astro:build:done': ({ dir }) => {
          for (const file of [
            'ig/index.html',
            'x/index.html',
            'assets/install-links.js',
            'assets/link-page.css',
            'assets/brand/favicon-32.png',
            'assets/brand/apple-touch-icon.png',
            'assets/brand/zenlot-icon.png',
          ]) {
            mkdirSync(new URL('.', new URL(file, dir)), { recursive: true })
            copyFileSync(file, new URL(file, dir))
          }
          if (staging) {
            unlinkSync(new URL('CNAME', dir))
            unlinkSync(new URL('sitemap.xml', dir))
            writeFileSync(new URL('.nojekyll', dir), '')
          }
        },
      },
    },
  ],
  site: staging ? 'https://otiyalla.github.io' : 'https://info.zenlot.net',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  vite: {
    plugins: [
      {
        name: 'zenlot-local-market',
        configureServer(server) {
          server.middlewares.use(middleware())
        },
      },
    ],
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'] } },
  },
})
