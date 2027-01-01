# Zenlot website

The Astro site builds eight page types in English, French, Spanish and Hindi plus a localized 404. The original root HTML, assets, robots file and sitemap remain for comparison. Astro builds exclusively from src and public. Only dist is suitable for static hosting.

## Run locally

Use Node 22.19 or later in the Node 22 series and npm. The latest Node 22 is used by CI.

```sh
npm ci
npm run verify
npm run preview
```

Open http://127.0.0.1:4321/ for the local staging build. Use npm run dev for hot reload. The preview command reads dist and mounts the quote middleware. A basic static file server will omit those routes. For a second preview, set PORT to a free local port.

The standard build disables indexing and omits the Mixpanel SDK when a public token is absent. Local builds and tests require no API keys, temporary directories or adjacent repositories.

## Social campaigns

The build copies the original Instagram (/ig/) and X (/x/) link pages and their assets. Both pages use noindex. assets/install-links.js keeps a fixed campaign per channel and accepts ?p=<post-id> for Google Play attribution. APP_STORE_PT is the public Apple campaign token.

## Market data

For live prices, set MARKET_ENV_FILE in the preview or dev process to the path of a private environment file containing FMP_API_KEY and/or TWELVEDATA_API_KEY. Alternatively export those keys in the Node environment. Keep them outside public and never prefix provider keys with PUBLIC_. Only symbol or currency codes go to the quote service. When prices are unavailable the calculator offers manual entry and conversion.

The included Node adapter can run separately with npm run market. It binds to 127.0.0.1 on PORT (default 4322). Place it behind a TLS reverse proxy with per-client traffic limits, or implement the same public read-only interface in zenlot-server. Set SITE_ORIGIN to the exact site origin (scheme and host, no trailing slash). The service may live on another domain; only that origin is accepted cross-site. Set PUBLIC_QUOTES_URL at site build time to the externally reachable HTTPS base ending in /api/market. GitHub Pages serves only the static artifact.

| GET path under /api/market | Response |
| --- | --- |
| /catalog | catalog array of six-letter instruments and source label |
| /entry/EURUSD | rate, time in milliseconds, provider, path and now (the server clock in milliseconds) |
| /convert/USDCAD | Same shape, one unit of the first currency in the second |

The service coalesces simultaneous requests, caches positive and negative results for a minute, and rejects quotes older than five minutes. If a refresh fails or the budget is spent, it keeps serving the last price until that limit. The default upstream budget is eight symbol lookups per minute per process. Align MARKET_REQUESTS_PER_MINUTE with the provider plan and use shared limits and caching before scaling out. A 503 means no usable price. Never substitute a sample for a live response. The calculator uses a built-in conversion rate only with sample prices, labelled Sample rate.

## Implementation

- src/pages/[...slug].astro generates the routes. src/site.ts resolves localized links and content. Keep translations and metadata in src/content.
- src/components contains the approved views, gallery, store links and shared footer with @zenlot_app. Public screenshots use content hashes. Sample spreadsheets contain fictional data.
- src/engine contains the risk and evaluation TypeScript modules from zenlot-server revision 15cf4949c9f9e9062f16103c754c23e0a3abf94a. Keep the matching relative paths when syncing. The sample verdict and calculator UI are adapted from the approved prototype. Sync the examples, pip settings and tests when app logic changes. src/client/pricing.js scales the pip for very large or very small quotes, where the app's fixed pip gives unusable default stops.
- src/client contains the browser interactions, typed analytics and quote client. Feature-specific modules load on demand. The session handoff expires after one minute and excludes form values from the URL.
- See ANALYTICS.md for event definitions. Configure a separate test token for integration testing. Never use production analytics credentials in the staging workflow.

## Release boundaries

Branch and pull request CI verifies and archives a non-indexable staging build. It does not publish it. The Pages workflow is restricted to main and publishes dist after verification. Before a future release, configure the repository variable PUBLIC_QUOTES_URL and validate real quotes, the app release, store destinations, consent and mobile accessibility. PUBLIC_MIXPANEL_TOKEN is optional. The release workflow sets PUBLIC_INDEXABLE=true. No deployment is required for a local preview.

## Separate GitHub Pages preview

Run npm run verify and then npm run build:staging. The second command checks all 35 HTML files under the project path and writes dist-staging/ without CNAME, sitemap, Mixpanel or a quote endpoint. Use manual prices and conversion rates here. Store buttons still open real store listings.

Publish only the contents of dist-staging/ (including .nojekyll) to the gh-pages branch of otiyalla/zenlot-staging using a separate checkout. Replace old output files when refreshing the preview. The public URL is https://otiyalla.github.io/zenlot-staging/. Updates are manual and independent of the production Pages workflow.
