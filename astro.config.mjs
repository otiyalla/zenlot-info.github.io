import { middleware } from './api/market.mjs'
import { defineConfig } from 'astro/config'
export default defineConfig({
  site: 'https://info.zenlot.net',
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
