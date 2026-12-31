// The app uses one pip size for most pairs. That unit is meaningless when a quote is very
// large (USD/VND) or very small (JPY/USD), so scale it to the price outside the usual range.
const basePip = (symbol) =>
  symbol.includes('JPY') || symbol.includes('XAG') ? -2 : symbol.includes('XAU') ? -1 : -4
function pipExponent(symbol, price) {
  let exponent = basePip(symbol)
  if (!(price > 0) || !Number.isFinite(price)) return exponent
  const pips = () => price / 10 ** exponent
  if (pips() > 200000) while (pips() > 40000) exponent++
  else if (pips() < 100) while (pips() < 4000) exponent--
  return exponent
}
export const pipFor = (symbol, price) => Number('1e' + pipExponent(symbol, price))
// One decimal beyond the pip, and at least five significant digits.
export function priceDigits(symbol, price) {
  const digits = 1 - pipExponent(symbol, price)
  const significant = price > 0 ? 4 - Math.floor(Math.log10(price)) : 0
  return Math.min(20, Math.max(0, digits, significant))
}
// Approximate USD values used only with the labelled sample prices.
const sampleUSD = {
  USD: 1,
  EUR: 1.085,
  GBP: 1.265,
  JPY: 1 / 150,
  CAD: 1 / 1.36,
  AUD: 0.658,
  CHF: 1 / 0.88,
  CNY: 1 / 7.2,
  INR: 1 / 85,
}
export const sampleRate = (from, to) => sampleUSD[from] / sampleUSD[to] || 0
// Contract sizes are in ounces of the base metal, so a pair quoted in metal (USD/XAU) cannot
// be sized with them.
export const canSize = (symbol) => !/X(AU|AG|CU|PD|PT)$/.test(symbol)
