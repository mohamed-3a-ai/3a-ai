import { createServerFn } from '@tanstack/react-start'
import { gt } from 'drizzle-orm'
import { leads } from '@/db/schema'

export const saveLead = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 1000) : '')
    return {
      name: str(d.name),
      phone: str(d.phone),
      kind: str(d.kind),
      message: str(d.message),
      lang: d.lang === 'en' ? 'en' : 'ar',
    }
  })
  .handler(async ({ data }) => {
    if (!data.name.trim() || !data.phone.trim()) {
      throw new Error('name and phone are required')
    }
    const { getDb } = await import('@/lib/db')
    const db = await getDb()
    const recent = await db.select({ id: leads.id }).from(leads).where(gt(leads.createdAt, new Date(Date.now() - 3600000).toISOString())).limit(40)
    if (recent.length >= 40) throw new Error('too many requests, try again later')
    await db.insert(leads).values({
      id: crypto.randomUUID(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      kind: data.kind,
      message: data.message,
      lang: data.lang,
      createdAt: new Date().toISOString(),
    })
    const notifyTo = (process.env.OWNER_EMAIL ?? process.env.NOTIFY_EMAIL ?? '').trim()
    let emailSent = false
    if (notifyTo) {
      try {
        const { sendEmail } = await import('@/lib/email')
        await sendEmail({
          to: notifyTo,
          subject: `طلب مشروع جديد — ${data.name.trim()}`,
          text: `اسم العميل: ${data.name.trim()}\nالهاتف: ${data.phone.trim()}\nنوع المشروع: ${data.kind || '-'} \nاللغة: ${data.lang}\n\nالتفاصيل:\n${data.message || '-'}`,
        })
        emailSent = true
      } catch {
        emailSent = false
      }
    }
    return { ok: true as const, emailSent }
  })
