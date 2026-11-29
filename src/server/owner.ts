import { createServerFn } from '@tanstack/react-start'
import { count, desc, eq } from 'drizzle-orm'
import { chatMessages, leads, profiles } from '@/db/schema'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function mustBeOwner(db: any, userId: string) {
  const p = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
  if (!p) {
    const ownersRaw = await db.select({ c: count() }).from(profiles).where(eq(profiles.isOwner, true))
    const owners = ownersRaw as unknown as { c: number }[]
    const n = Number(owners[0]?.c ?? 0)
    throw new Error('owner only')
  }
  if (!p.isOwner) {
    const ownerEmail = (process.env.OWNER_EMAIL || '').trim().toLowerCase()
    const lowered = String(p.email).toLowerCase()
    if (ownerEmail && lowered === ownerEmail) {
      await db.update(profiles).set({ isOwner: true, plan: 'owner' }).where(eq(profiles.userId, userId))
      return true
    }
    throw new Error('owner only')
  }
  return true
}

export const ownerStats = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  const me = await db.select().from(profiles).where(eq(profiles.userId, user.id)).get()
  if (!me) {
    const ownersRaw = await db.select({ c: count() }).from(profiles).where(eq(profiles.isOwner, true))
    const owners = ownersRaw as unknown as { c: number }[]
    const n = Number(owners[0]?.c ?? 0)
    const now = new Date().toISOString()
    await db.insert(profiles).values({
      userId: user.id,
      email: user.email,
      name: user.name,
      isOwner: n === 0,
      plan: n === 0 ? 'owner' : 'trial',
      trialStartedAt: n === 0 ? '' : now,
      trialIp: '',
      messagesCount: 0,
      monthKey: '',
      createdAt: now,
    })
    if (n !== 0) throw new Error('owner only')
  } else {
    await mustBeOwner(db, user.id)
  }
  const num = (r: unknown) => Number((r as { c: number }[])[0]?.c ?? 0)
  const users = await db.select({ c: count() }).from(profiles)
  const trials = await db.select({ c: count() }).from(profiles).where(eq(profiles.plan, 'trial'))
  const monthly = await db.select({ c: count() }).from(profiles).where(eq(profiles.plan, 'monthly'))
  const leadsCount = await db.select({ c: count() }).from(leads)
  const msgs = await db.select({ c: count() }).from(chatMessages)
  const recentUsers = await db.select().from(profiles).orderBy(desc(profiles.createdAt)).limit(20)
  const recentLeads = await db.select().from(leads).orderBy(desc(leads.createdAt)).limit(20)
  return {
    totalUsers: num(users),
    trials: num(trials),
    monthly: num(monthly),
    leads: num(leadsCount),
    messages: num(msgs),
    recentUsers,
    recentLeads,
  }
})

export const setUserPlan = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const plan = String(d.plan ?? '')
    if (plan !== 'trial' && plan !== 'monthly' && plan !== 'blocked') throw new Error('bad plan')
    return { userId: String(d.userId ?? ''), plan: plan as 'trial' | 'monthly' | 'blocked' }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const user = await requireUser()
    const db = await getDb()
    await mustBeOwner(db, user.id)
    const now = new Date().toISOString()
    await db
      .update(profiles)
      .set({ plan: data.plan, trialStartedAt: data.plan === 'trial' ? now : '', messagesCount: 0, planExpiresAt: data.plan === 'monthly' ? new Date(Date.now() + 30 * 86400000).toISOString() : '' })
      .where(eq(profiles.userId, data.userId))
    return { ok: true }
  })
