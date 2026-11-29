// SERVER-ONLY. Email for this app. No provider is required to run:
// - If RESEND_API_KEY and EMAIL_FROM are set (secret + variable), mail is sent through Resend's HTTP API.
// - Otherwise sendEmail() logs that an email was skipped (recipient and subject only) and returns success,
//   so signup, password reset requests and the contact form never break.
import { secret } from './env'

export interface EmailMessage {
  to: string | string[]
  subject: string
  text?: string
  html?: string
  /** Where replies should go (for example the signed-in user's address). */
  replyTo?: string
  /** Display name for the sender. */
  fromName?: string
}

export interface SentEmail {
  id: string
  from: string
  /** Recipients that were left out (internal phone-login addresses and test domains). */
  skipped?: string[]
}

const UNDELIVERABLE = /(@phone\.3a\.ai|@example\.(com|org|net)|\.(test|example|invalid|localhost))$/i

export async function sendEmail(message: EmailMessage): Promise<SentEmail> {
  const all = (Array.isArray(message.to) ? message.to : [message.to]).map((a) => a.trim()).filter(Boolean)
  const skipped = all.filter((a) => UNDELIVERABLE.test(a))
  const to = all.filter((a) => !UNDELIVERABLE.test(a))
  const apiKey = await secret('RESEND_API_KEY')
  const from = await secret('EMAIL_FROM')
  if (!to.length) return { id: '', from: from || '', ...(skipped.length ? { skipped } : {}) }
  if (!apiKey || !from) {
    console.warn('[email] no provider configured (set RESEND_API_KEY and EMAIL_FROM); email not sent', { recipients: to.length, subject: message.subject })
    return { id: 'noop', from: '', ...(skipped.length ? { skipped } : {}) }
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: message.fromName ? `${message.fromName.replace(/[<>"]/g, '')} <${from}>` : from,
      to,
      subject: message.subject,
      ...(message.text ? { text: message.text } : {}),
      ...(message.html ? { html: message.html } : {}),
      ...(message.replyTo ? { reply_to: message.replyTo } : {}),
    }),
  })
  const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
  if (!response.ok) throw new Error(data.message ?? `Email request failed (${response.status})`)
  return { id: data.id ?? '', from, ...(skipped.length ? { skipped } : {}) }
}
