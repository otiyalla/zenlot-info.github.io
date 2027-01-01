import pages from './content/pages.json'
import words from './content/translations.json'
export const languages = ['en', 'fr', 'es', 'hi'] as const
export type Language = (typeof languages)[number]
export type Page = keyof typeof pages
export const keys = Object.keys(pages) as Page[]
export const pathFor = (page: Page, lang: Language) =>
  '/' + (lang === 'en' ? '' : lang + '/') + (page ? page + '/' : '')
export const routes = languages.flatMap((lang) =>
  keys.map((page) => ({ lang, page, path: pathFor(page, lang) })),
)
export function translate(key: string, lang: Language) {
  return (words as Record<string, string[]>)[key]?.[languages.indexOf(lang) - 1] ?? key
}
const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export function renderCopy(html: string, lang: Language) {
  const home = pathFor('', lang)
  const copy = (text: string) => {
    const key = text
      .trim()
      .replace(/\s+/g, ' ')
      .replaceAll('&amp;', '&')
      .replaceAll('&#39;', "'")
      .replaceAll('&quot;', '"')
    const value = translate(key, lang)
    return value === key ? text : text.replace(text.trim(), () => escape(value))
  }
  return html
    .replace(/>([^<>]+)</g, (_, text) => '>' + copy(text) + '<')
    .replace(
      /(aria-label|placeholder|alt)="([^"]+)"/g,
      (_, attr, text) => attr + '="' + copy(text) + '"',
    )
    .replace(
      /href="\/(?!\/|screens\/|brand\/)([^"]*)"/g,
      (_, tail) =>
        'href="' + (tail.startsWith('sample-') ? '/sample-' + lang + '.xlsx' : home + tail) + '"',
    )
    .replace(
      /https:\/\/privacy\.zenlot\.net\/(support|account-deletion|privacy-policy)\//g,
      (url) => (['fr', 'es'].includes(lang) ? url + lang : url),
    )
}
export { pages }
