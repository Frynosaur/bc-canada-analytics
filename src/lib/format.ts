/** Locale-aware formatters (en-CA) used across dashboards. */

const LOCALE = 'en-CA'

const number0 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const number1 = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const number2 = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const compact = new Intl.NumberFormat(LOCALE, {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const cad0 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 0,
})
const cad2 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 2,
})

export const fmtInt = (n: number) => number0.format(n)
export const fmtNum1 = (n: number) => number1.format(n)
export const fmtNum2 = (n: number) => number2.format(n)
export const fmtCompact = (n: number) => compact.format(n)
export const fmtCAD = (n: number) => cad0.format(n)
export const fmtCAD2 = (n: number) => cad2.format(n)

export const fmtPercent = (n: number, digits = 1) =>
  `${n.toLocaleString(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`

export const fmtSignedPercent = (n: number, digits = 1) =>
  `${n > 0 ? '+' : ''}${fmtPercent(n, digits)}`

export const fmtSigned = (n: number, digits = 1) => {
  const v = digits === 0 ? number0.format(n) : number1.format(n)
  return `${n > 0 ? '+' : ''}${v}`
}

const monthYear = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  year: 'numeric',
})
const monthDay = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
})
const fullDate = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const asDate = (d: string | number | Date) => (d instanceof Date ? d : new Date(d))

export const fmtMonthYear = (d: string | number | Date) => monthYear.format(asDate(d))
export const fmtMonthDay = (d: string | number | Date) => monthDay.format(asDate(d))
export const fmtDate = (d: string | number | Date) => fullDate.format(asDate(d))
