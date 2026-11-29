// SERVER-ONLY. Activation codes for client copies of the app (APP_MODE=client).
// The owner app signs "installId.expiryMs" with an Ed25519 private key; a client copy checks it with the public key.
import { eq } from 'drizzle-orm'
import { appSettings } from '@/db/schema'
import { secret } from '@/lib/env'
import { LICENSE_PUBLIC_KEY } from '@/lib/license-key'

const DAY_MS = 86400000

const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const b64u = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)

export async function isClientMode() {
  return (await secret('APP_MODE')) === 'client'
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getSetting(db: any, key: string) {
  const r = (await db.select().from(appSettings).where(eq(appSettings.key, key)).get()) as { value: string } | undefined
  return r?.value ?? ''
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function setSetting(db: any, key: string, value: string) {
  await db.insert(appSettings).values({ key, value }).onConflictDoUpdate({ target: appSettings.key, set: { value } })
}

/** Create a code for an install id (owner app only). */
export async function issueCode(installId: string, days: number): Promise<string> {
  const pk = await secret('LICENSE_PRIVATE_KEY')
  if (!pk) throw new Error('LICENSE_PRIVATE_KEY is not set')
  const key = await crypto.subtle.importKey('pkcs8', unb64(pk), { name: 'Ed25519' }, false, ['sign'])
  const payload = `${installId}.${Date.now() + days * DAY_MS}`
  const sig = await crypto.subtle.sign('Ed25519', key, new TextEncoder().encode(payload))
  return `${b64u(btoa(payload))}.${b64u(b64(sig))}`
}

async function verifyCode(code: string, installId: string): Promise<number> {
  const [p, s] = code.trim().split('.')
  if (!p || !s) throw new Error('bad code')
  const payload = atob(unb64u(p))
  const key = await crypto.subtle.importKey('spki', unb64(LICENSE_PUBLIC_KEY), { name: 'Ed25519' }, false, ['verify'])
  const ok = await crypto.subtle.verify('Ed25519', key, unb64(unb64u(s)), new TextEncoder().encode(payload))
  if (!ok) throw new Error('bad code')
  const [id, exp] = payload.split('.')
  if (id !== installId) throw new Error('code is for another install')
  return Number(exp)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function clientState(db: any) {
  let installId = await getSetting(db, 'install_id')
  if (!installId) {
    installId = 'INS-' + crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()
    await setSetting(db, 'install_id', installId)
  }
  let started = await getSetting(db, 'trial_started')
  if (!started) {
    started = String(Date.now())
    await setSetting(db, 'trial_started', started)
  }
  const exp = Number(await getSetting(db, 'license_exp')) || 0
  const now = Date.now()
  const trialLeftMs = Math.max(0, Number(started) + DAY_MS - now)
  const licensed = exp > now
  return { installId, licensed, licenseExp: exp, trialHoursLeft: Math.ceil(trialLeftMs / 3600000), locked: !licensed && trialLeftMs <= 0, ownerUrl: (await secret('OWNER_URL')) || '' }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function activateCode(db: any, code: string) {
  const st = await clientState(db)
  let exp: number
  try {
    exp = await verifyCode(code, st.installId)
  } catch (e) {
    throw new Error(e instanceof Error && e.message.includes('another') ? 'الكود ده لنسخة تانية' : 'الكود غلط')
  }
  if (exp <= Date.now()) throw new Error('الكود منتهي')
  if (exp > st.licenseExp) await setSetting(db, 'license_exp', String(exp))
  return exp
}
