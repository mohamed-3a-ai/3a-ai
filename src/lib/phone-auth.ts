/**
 * تحويل رقم الهاتف المصري إلى بريد داخلي صالح لنظام الدخول.
 * الفكرة: Better Auth يحتاج بريدا بصيغة email، فنحوّل الرقم إلى
 * 01xxxxxxxxx@phone.3a.ai بشكل ثابت في التسجيل والدخول معا.
 */

export const PHONE_MAIL_DOMAIN = 'phone.3a.ai'

export function normalizeEgyptDigits(input: string): string {
  let d = (input || '').replace(/\D/g, '')
  if (!d) return ''
  // 0020xxxxxxxxxx -> 01xxxxxxxxx
  if (d.startsWith('0020')) d = '0' + d.slice(4)
  // 20xxxxxxxxxx (مثال +20) -> 01xxxxxxxxx
  else if (d.startsWith('20') && (d.length === 12 || d.length === 13)) d = '0' + d.slice(2)
  return d
}

export function looksLikeEmail(input: string): boolean {
  return input.includes('@')
}

export function loginToEmail(input: string): string {
  const v = (input || '').trim()
  if (!v) return ''
  if (looksLikeEmail(v)) return v.toLowerCase()
  const digits = normalizeEgyptDigits(v)
  if (!digits) return ''
  return `${digits}@${PHONE_MAIL_DOMAIN}`.toLowerCase()
}

export function loginLabel(input: string): { kind: 'email' | 'phone'; value: string } {
  const v = (input || '').trim()
  if (looksLikeEmail(v)) return { kind: 'email', value: v.toLowerCase() }
  return { kind: 'phone', value: normalizeEgyptDigits(v) }
}

/**
 * كشف الأرقام الوهمية: نفس الرقم مكرر، تسلسل صاعد/نازل، أو أنماط محفوظة.
 * مثال: 01234567890 تسلسل واضح — مرفوض حتى لو شكله 11 رقما.
 */
export function isFakeEgyptNumber(digits: string): boolean {
  const d = (digits || '').replace(/\D/g, '')
  if (!d) return true
  // كل الأرقام واحدة: 00000000000 / 11111111111 ...
  if (/^(\d)\1+$/.test(d)) return true
  // تسلسل صاعد أو نازل بطول 8+
  let asc = true
  let desc = true
  for (let i = 1; i < d.length; i++) {
    const prev = Number(d[i - 1])
    const cur = Number(d[i])
    if (cur !== (prev + 1) % 10) asc = false
    if (cur !== ((prev - 1 + 10) % 10)) desc = false
  }
  if ((asc || desc) && d.length >= 8) return true
  // أنماط وهمية شائعة
  const blocklist = new Set([
    '01234567890',
    '0123456789',
    '12345678901',
    '01000000000',
    '01111111111',
    '01211111111',
    '01555555555',
    '01012345678',
    '01123456789',
  ])
  if (blocklist.has(d)) return true
  // 6 أرقام متتالية واحدة داخل الرقم (مثال 000000 أو 777777)
  if (/(\d)\1{5,}/.test(d)) return true
  return false
}

export function isValidLoginInput(input: string): boolean {
  const v = (input || '').trim()
  if (!v) return false
  if (looksLikeEmail(v)) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
  const d = normalizeEgyptDigits(v)
  // رقم مصري حقيقي: 11 رقما يبدأ بـ 010 / 011 / 012 / 015 فقط
  if (!/^01[0125]\d{8}$/.test(d)) return false
  // ارفض الوهمي حتى لو طابق الشكل
  if (isFakeEgyptNumber(d)) return false
  return true
}
