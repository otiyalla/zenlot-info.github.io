# Zenlot website analytics · v1

The separate prototype uses a local event inspector. This Astro site uses the event contract below. Without PUBLIC_MIXPANEL_TOKEN, the site skips analytics. When configured, Mixpanel loads only after opt-in. The footer lets visitors change their choice. Do Not Track disables the integration. Verify consent behavior in the intended deployment before enabling a public token.

## Production event contract

The inspector labels map to the following stable event names. Each event carries a normalized page key, language (en, fr, es or hi) and schema version 1. Strip the locale prefix and trailing slash from the page key. Use home for the root. Only accept the eight page keys in the site map. Exclude preview, error and test traffic from growth reporting.

| Inspector label | Production event | Trigger and counting rule |
|---|---|---|
| Page view | website_page_viewed | Once on document load. A language switch has its own event. |
| Language changed | website_language_changed | Each explicit selection, using the new locale. |
| Page link | website_page_link_clicked | A product or guide link. Include its destination page key. |
| Trade selected | sample_trade_selected | Day button or previous/next activation. |
| Verdict changed | trade_verdict_interacted | Entry or outcome button activation. |
| Sample plan loaded | sample_plan_loaded | Load a plan from the homepage or verdict page. Exclude from personal calculations. |
| Calculator used | risk_calculator_started | First field edit, instrument selection, preset or manual refresh per document. Typing a search alone does not qualify. |
| Valid result | risk_calculation_completed | First visible valid result after an edit per document. Exclude defaults, sample loads, resets and restored state alone. |
| Copy requested | risk_copy_requested | Each copy button activation. Clipboard success is unknown. |
| MT4 guide used | mt4_guide_viewed | Expand mobile instructions or choose a phone or computer route. |
| Report preview used | report_preview_interacted | Choose a date preset, date, report or sample sheet. |
| Workbook requested | sample_workbook_requested | Click the workbook download. Measure file delivery separately from server responses. |
| Screenshot enlarged | app_screenshot_opened | Open the gallery from the journal or an app image. |
| Download prompt | download_prompt_clicked | Jump to the download section. Include placement. |
| QR opened | download_qr_opened | Open the chooser. Actual scans are unknown. Include placement. |
| Instagram | instagram_clicked | Activate the @zenlot_app footer link. This measures outbound clicks, not followers. |
| Store click | app_store_clicked | Activate a store link. Include placement and platform (iOS or Android). Count the QR dialog links too. |

Placements are header, hero, calculator, download, qr, footer or page. Production may add device category and approved campaign codes, plus referral domain and landing page key. Drop raw query strings, referrer paths, free text, account identifiers, balances, currency pairs, prices and calculated amounts. Disable automatic form and session capture. Apply the production consent settings before collection.

## Reporting

Report distinct eligible sessions with a store click divided by eligible sessions, segmented by landing page and language. For calculator conversion, require a completed calculation followed by a store click in the same session. Deduplicate repeated clicks per session for funnel rates. Keep raw event counts for diagnostics. Use store reporting for installs.

For the proposed 2027 activation metric, count each registered user once after their first successfully saved or imported trade. Emit first_trade_recorded in the app or backend after persistence, deduplicating retries and bulk imports. Website events cannot establish activation. Report the website and app funnels separately until attribution is verified.

## Release checks

Verify that recording off produces no log. Exercise the sample, an invalid edit, a valid correction and a reset. Expect one start and one completion. Test both stores from each placement and check the platform. Verify language changes, keyboard activation, denied consent and blocked analytics leave all product tools functional. Check that no sensitive values appear in event payloads.
