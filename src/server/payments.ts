import { createServerFn } from '@tanstack/react-start'
import { desc, eq } from 'drizzle-orm'
import { appSettings, paymentRequests, profiles } from '@/db/schema'
import { activateCode, clientState, isClientMode, issueCode } from '@/server/license'

const DAY_MS = 86400000
const MONTHLY_MSG_LIMIT = 500

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readSettings(db: any) {
  const rows = (await db.select().from(appSettings)) as { key: string; value: string }[]
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  return { price: m.price_egp || '700', payNumber: m.pay_number || '' }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function mustBeOwner(db: any, userId: string) {
  const p = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
  if (!p || !(p.isOwner || p.plan === 'owner')) throw new Error('owner only')
}

export const getPaymentInfo = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  if (await isClientMode()) {
    const st = await clientState(db)
    return { clientMode: true as const, price: '', payNumber: '', name: user.name || '', lastStatus: '', lastCode: '', installId: st.installId, ownerUrl: st.ownerUrl, licensed: st.licensed, licenseExp: st.licenseExp, trialHoursLeft: st.trialHoursLeft, locked: st.locked }
  }
  const s = await readSettings(db)
  const mine = await db.select().from(paymentRequests).where(eq(paymentRequests.userId, user.id)).orderBy(desc(paymentRequests.createdAt)).limit(1)
  return { clientMode: false as const, ...s, name: user.name || '', lastStatus: mine[0]?.status ?? '', lastCode: mine[0]?.licenseCode ?? '', installId: '', ownerUrl: '', licensed: false, licenseExp: 0, trialHoursLeft: 0, locked: false }
})

export const submitReceipt = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected form data')
    return data
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const { storage } = await import('@/lib/storage')
    const user = await requireUser()
    const db = await getDb()
    const file = data.get('file')
    if (!(file instanceof File)) throw new Error('ارفع صورة الإيصال')
    if (file.size > 5 * 1024 * 1024) throw new Error('الصورة كبيرة (الحد 5 ميجا)')
    if (!file.type.startsWith('image/')) throw new Error('صور فقط')
    const name = String(data.get('name') ?? '').trim().slice(0, 80) || user.name || ''
    const phone = String(data.get('phone') ?? '').trim().slice(0, 30)
    if (phone.length < 8) throw new Error('اكتب رقم الواتساب')
    const rawInstall = String(data.get('installId') ?? '').trim().toUpperCase()
    const installId = /^INS-[A-Z0-9]{10}$/.test(rawInstall) ? rawInstall : ''
    const pend = await db.select().from(paymentRequests).where(eq(paymentRequests.userId, user.id)).orderBy(desc(paymentRequests.createdAt)).limit(1)
    if (pend[0]?.status === 'pending') throw new Error('عندك طلب قيد المراجعة بالفعل')
    const ext = (file.name.split('.').pop() || 'jpg').slice(0, 5).replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
    const key = `receipts/${user.id}/${crypto.randomUUID()}.${ext}`
    const stored = await storage.put(key, await file.arrayBuffer(), { contentType: file.type })
    await db.insert(paymentRequests).values({ id: crypto.randomUUID(), userId: user.id, name, phone, receiptUrl: stored.url, status: 'pending', installId, createdAt: new Date().toISOString() })
    return { ok: true as const }
  })

export const ownerPayments = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  await mustBeOwner(db, user.id)
  const requests = await db.select().from(paymentRequests).orderBy(desc(paymentRequests.createdAt)).limit(30)
  return { requests, settings: await readSettings(db) }
})

export const decidePayment = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const action = String(d.action ?? '')
    if (action !== 'activate' && action !== 'reject') throw new Error('bad action')
    return { id: String(d.id ?? ''), action: action as 'activate' | 'reject' }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const user = await requireUser()
    const db = await getDb()
    await mustBeOwner(db, user.id)
    const r = await db.select().from(paymentRequests).where(eq(paymentRequests.id, data.id)).get()
    if (!r) throw new Error('not found')
    if (data.action === 'activate') {
      if (r.status === 'done') return { ok: true }
      const p = await db.select().from(profiles).where(eq(profiles.userId, r.userId)).get()
      const cur = p?.planExpiresAt ? Date.parse(p.planExpiresAt) : NaN
      const base = p?.plan === 'monthly' && !Number.isNaN(cur) && cur > Date.now() ? cur : Date.now()
      await db.update(profiles).set({ plan: 'monthly', planExpiresAt: new Date(base + 30 * DAY_MS).toISOString(), messagesCount: 0, trialStartedAt: '' }).where(eq(profiles.userId, r.userId))
      const code = r.installId ? await issueCode(r.installId, 30) : ''
      await db.update(paymentRequests).set({ status: 'done', licenseCode: code }).where(eq(paymentRequests.id, r.id))
    } else {
      await db.update(paymentRequests).set({ status: 'rejected' }).where(eq(paymentRequests.id, r.id))
    }
    return { ok: true }
  })

export const activateClientCode = createServerFn({ method: 'POST' })
  .validator((data: unknown) => ({ code: String(((data ?? {}) as Record<string, unknown>).code ?? '').trim().slice(0, 400) }))
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    await requireUser()
    if (!(await isClientMode())) throw new Error('not a client copy')
    const exp = await activateCode(await getDb(), data.code)
    return { ok: true as const, exp }
  })

export const saveSettings = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const price = String(d.price ?? '').replace(/[^0-9]/g, '').slice(0, 6)
    const payNumber = String(d.payNumber ?? '').trim().slice(0, 30)
    if (!price) throw new Error('اكتب السعر')
    return { price, payNumber }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const user = await requireUser()
    const db = await getDb()
    await mustBeOwner(db, user.id)
    for (const [key, value] of [['price_egp', data.price], ['pay_number', data.payNumber]] as const) {
      await db.insert(appSettings).values({ key, value }).onConflictDoUpdate({ target: appSettings.key, set: { value } })
    }
    return { ok: true }
  })

export { MONTHLY_MSG_LIMIT }
