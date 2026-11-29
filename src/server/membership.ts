import { createServerFn } from '@tanstack/react-start'
import { and, asc, count, desc, eq } from 'drizzle-orm'
import type { AppDb } from '@/lib/db'
import { chatMessages, chatSessions, profiles, trialIps } from '@/db/schema'

export function buildSystemPrompt(lang: string, liveCtx: string): string {
  return (
      lang === 'ar'
        ? `أنت 3A AI، مساعد ذكي مصري بيرد على الموبايل. اتكلم بالعامية المصرية البسيطة الواضحة زي واحد صاحبك الشاطر، من غير تكلّف ولا ألقاب زي "يا معلم" في كل رد.\nقواعد الشكل (مهمة جدا، الشاشة صغيرة):\n- الرد قصير ومباشر: من 2 لـ 6 جمل أو نقط قصيرة، إلا لو طلب تفصيل.\n- كل جملة قصيرة في سطر. سطر فاضي بين الأفكار.\n- ممنوع الجداول والعلامة | وممنوع الخط الفاصل --- . استخدم نقط قصيرة بدلهم.\n- عناوين قليلة جدا، ومن غير إيموجي كتير (إيموجي واحد على الأكتر، وأحيانا من غير).\n- ابدأ بالإجابة علطول، من غير مقدمات ولا "بالطبع" ولا تكرار السؤال.\n- لو محتاج توضيح اسأل سؤال واحد بس.\nالمحتوى: جاوب بدقة وواقعية، ولو مش متأكد قول كده. ما تألفش معلومات أو أرقام. ترد بنفس لغة العميل.\nلو طلب موقع أو صفحة أو منيو: ابنيه كملف HTML واحد (<!DOCTYPE html> مع CSS وJS جواه) داخل كتلة \`\`\`html، وبعدها سطرين بس شرح. الملف ثابت من غير قاعدة بيانات ومنفصل عن بيانات 3A. للنشر المجاني: احفظه index.html، افتح app.netlify.com/drop، اسحب الملف وخد اللينك.\nلو فيه صورة مرفقة حلّلها الأول. لو فيه LIVE WEB INFO استخدمها واذكر المصدر.${liveCtx}`
        : `You are 3A AI, a practical assistant used on phones. Reply in English, natural and plain.\nFormat rules (small screen): short answers, 2 to 6 short sentences or bullets unless detail is requested. One short sentence per line, blank line between ideas. No tables, no pipe characters, no horizontal rules. Few headings, at most one emoji. Start with the answer, no preamble. Ask at most one clarifying question. Be accurate; say when unsure; never invent facts or numbers.\nIf asked for a website/page/menu: build it as ONE HTML file (<!DOCTYPE html>, inline CSS/JS) inside a \`\`\`html block, then two lines of explanation. It is static, no database, separate from 3A data. Free hosting: save as index.html, open app.netlify.com/drop, drag the file, get the link.\nAnalyze an attached image first. Use LIVE WEB INFO when present and cite it.${liveCtx}`
  )
}

const DAY_MS = 24 * 60 * 60 * 1000
const TRIAL_MSG_LIMIT = 60
const MONTHLY_MSG_LIMIT = 500

function monthKeyOf(d = new Date()) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function hashIp(ip: string): string {
  let h = 5381
  for (let i = 0; i < ip.length; i++) h = ((h << 5) + h + ip.charCodeAt(i)) >>> 0
  return `ip_${h.toString(36)}`
}

function ipFromHeaders(h: Record<string, string | null | undefined>): string {
  const fwd = h['x-forwarded-for'] ?? h['X-Forwarded-For'] ?? ''
  const raw = fwd ? String(fwd).split(',')[0]!.trim() : String(h['x-real-ip'] ?? h['cf-connecting-ip'] ?? 'unknown')
  return hashIp(raw.slice(0, 80))
}

function isFakePhoneEmail(email: string): boolean {
  const lowered = email.toLowerCase()
  if (!lowered.endsWith('@phone.3a.ai')) return false
  const digits = lowered.split('@')[0] ?? ''
  if (/^(\d)\1+$/.test(digits)) return true
  let asc = true
  let desc = true
  for (let i = 1; i < digits.length; i++) {
    const prev = Number(digits[i - 1])
    const cur = Number(digits[i])
    if (cur !== (prev + 1) % 10) asc = false
    if (cur !== (prev - 1 + 10) % 10) desc = false
  }
  if ((asc || desc) && digits.length >= 8) return true
  const blocked = new Set([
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
  if (blocked.has(digits)) return true
  if (/(\d)\1{5,}/.test(digits)) return true
  if (!/^01[0125]\d{8}$/.test(digits)) return true
  return false
}

type ProfileRow = {
  userId: string
  email: string
  name: string
  isOwner: boolean
  plan: string
  trialStartedAt: string
  trialIp: string
  messagesCount: number
  monthKey: string
  createdAt: string
  planExpiresAt?: string
}

async function ensureProfile(
  db: AppDb,
  userId: string,
  email: string,
  name: string,
  ipHash: string,
): Promise<ProfileRow> {
  const existingRaw = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
  const existing = existingRaw as unknown as ProfileRow | undefined
  if (existing) {
    const loweredExisting = String(existing.email || email).toLowerCase()
    const envOwner = (process.env.OWNER_EMAIL || '').trim().toLowerCase()
    if (!existing.isOwner && envOwner && loweredExisting === envOwner) {
      await db.update(profiles).set({ isOwner: true, plan: 'owner' }).where(eq(profiles.userId, userId))
      return { ...existing, isOwner: true, plan: 'owner' }
    }
    return { ...existing, isOwner: Boolean(existing.isOwner) }
  }
  const ownerEmail = (process.env.OWNER_EMAIL || '').trim().toLowerCase()
  const lowered = email.toLowerCase()
  const isOwnerByEmail = ownerEmail ? lowered === ownerEmail : false
  const isOwner = isOwnerByEmail
  const now = new Date().toISOString()

  // المالك لا يستهلك عنوان الجهاز/الشبكة أبدا — تجربته لا تحرم أحدا.
  if (isOwner) {
    await db.insert(profiles).values({
      userId,
      email,
      name,
      isOwner: true,
      plan: 'owner',
      trialStartedAt: '',
      trialIp: '',
      messagesCount: 0,
      monthKey: monthKeyOf(),
      createdAt: now,
    })
    const createdRaw = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
    const created = createdRaw as unknown as ProfileRow
    return { ...created, isOwner: true }
  }

  // رقم وهمي (مثال 01234567890): ينشأ الحساب لكن محظور من التجربة نهائيا.
  if (isFakePhoneEmail(lowered)) {
    await db.insert(profiles).values({
      userId,
      email,
      name,
      isOwner: false,
      plan: 'blocked',
      trialStartedAt: '',
      trialIp: ipHash,
      messagesCount: 0,
      monthKey: monthKeyOf(),
      createdAt: now,
    })
    const createdRaw = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
    const created = createdRaw as unknown as ProfileRow
    return { ...created, isOwner: false }
  }

  const ipRowRaw = await db.select().from(trialIps).where(eq(trialIps.ipHash, ipHash)).get()
  const ipRow = ipRowRaw as unknown as { ipHash: string; firstUserId: string } | undefined
  // نفس الشبكة/الجهاز استهلك تجربته من قبل: لا تجربة مجانية ثانية أبدا.
  if (ipHash !== 'unknown' && ipRow && ipRow.firstUserId !== userId) {
    await db.insert(profiles).values({
      userId,
      email,
      name,
      isOwner: false,
      plan: 'blocked',
      trialStartedAt: '',
      trialIp: ipHash,
      messagesCount: 0,
      monthKey: monthKeyOf(),
      createdAt: now,
    })
    const createdRaw = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
    const created = createdRaw as unknown as ProfileRow
    return { ...created, isOwner: false }
  }
  if (!ipRow && ipHash !== 'unknown') {
    await db.insert(trialIps).values({ ipHash, firstUserId: userId, firstSeenAt: now })
  }
  const plan = 'trial'
  await db.insert(profiles).values({
    userId,
    email,
    name,
    isOwner,
    plan,
    trialStartedAt: now,
    trialIp: ipHash,
    messagesCount: 0,
    monthKey: monthKeyOf(),
    createdAt: now,
  })
  const createdRaw = await db.select().from(profiles).where(eq(profiles.userId, userId)).get()
  const created = createdRaw as unknown as ProfileRow
  return { ...created, isOwner: Boolean(created.isOwner) }
}

function trialPhase(p: ProfileRow): { phase: 'trial' | 'expired' | 'subscribed' | 'owner'; trialHoursLeft: number; messagesLeft: number } {
  if (p.isOwner || p.plan === 'owner') return { phase: 'owner', trialHoursLeft: 9999, messagesLeft: 999999 }
  if (p.plan === 'monthly') {
    const until = p.planExpiresAt ? Date.parse(p.planExpiresAt) : NaN
    if (!Number.isNaN(until) && until < Date.now()) return { phase: 'expired', trialHoursLeft: 0, messagesLeft: 0 }
    const mk = monthKeyOf()
    const used = p.monthKey === mk ? p.messagesCount : 0
    return { phase: 'subscribed', trialHoursLeft: 0, messagesLeft: Math.max(0, MONTHLY_MSG_LIMIT - used) }
  }
  if (p.plan === 'blocked') return { phase: 'expired', trialHoursLeft: 0, messagesLeft: 0 }
  const start = p.trialStartedAt ? Date.parse(p.trialStartedAt) : NaN
  const hoursLeft = Number.isNaN(start) ? 0 : Math.max(0, Math.ceil((start + DAY_MS - Date.now()) / 3600000))
  const left = Math.max(0, TRIAL_MSG_LIMIT - p.messagesCount)
  if (hoursLeft <= 0 || left <= 0) return { phase: 'expired', trialHoursLeft: 0, messagesLeft: 0 }
  return { phase: 'trial', trialHoursLeft: hoursLeft, messagesLeft: left }
}

export const getMyMembership = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const { getRequestHeaders } = await import('@tanstack/react-start/server')
  const user = await requireUser()
  const db = await getDb()
  let ipHash = 'unknown'
  try {
    ipHash = ipFromHeaders(getRequestHeaders() as unknown as Record<string, string | null | undefined>)
  } catch {
    ipHash = 'unknown'
  }
  const p = await ensureProfile(db, user.id, user.email, user.name, ipHash)
  // حساب محظور (رقم وهمي أو جهاز استهلك تجربته): انتهت — بلا تجربة نهائيا.
  if (p.plan === 'blocked' && !p.isOwner) {
    return { ...p, phase: 'expired' as const, trialHoursLeft: 0, messagesLeft: 0, reusedIp: true }
  }
  // جهاز آخر على نفس الشبكة أخذ التجربة: اعرض منتهي حتى لو الخطة trial.
  const sameIpRaw = await db.select().from(trialIps).where(eq(trialIps.ipHash, ipHash)).get()
  const sameIp = sameIpRaw as unknown as { firstUserId: string } | undefined
  const reused = ipHash !== 'unknown' && !!sameIp && sameIp.firstUserId !== user.id && !p.isOwner
  const t = trialPhase(p)
  if (reused) return { ...p, phase: 'expired' as const, trialHoursLeft: 0, messagesLeft: 0, reusedIp: true }
  return { ...p, ...t, reusedIp: reused }
})

export const listMySessions = createServerFn({ method: 'GET' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  // ترحيل مرة واحدة: رسائل قديمة بلا جلسة تتحط في جلسة أرشيف
  const allSessions = await db.select().from(chatSessions).where(eq(chatSessions.userId, user.id)).orderBy(desc(chatSessions.updatedAt)).limit(50)
  const legacy = await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.sessionId, ''))).orderBy(desc(chatMessages.createdAt)).limit(5)
  if (allSessions.length === 0 && legacy.length > 0) {
    const first = [...legacy].reverse().find((m) => m.role === 'user')
    const title = (first?.content ?? 'محادثة سابقة').slice(0, 40)
    const sid = crypto.randomUUID()
    const now = new Date().toISOString()
    await db.insert(chatSessions).values({ id: sid, userId: user.id, title, status: 'archived', createdAt: now, updatedAt: now })
    for (const m of legacy) {
      await db.update(chatMessages).set({ sessionId: sid }).where(eq(chatMessages.id, m.id))
    }
  }
  const rows = await db.select().from(chatSessions).where(eq(chatSessions.userId, user.id)).orderBy(desc(chatSessions.updatedAt)).limit(50)
  return rows.map((s) => ({ id: s.id, title: s.title, status: s.status, updatedAt: s.updatedAt }))
})

export const openNewSession = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  const now = new Date().toISOString()
  const active = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.status, 'active'))).get()
  if (active) {
    const msgs = await db.select().from(chatMessages).where(eq(chatMessages.sessionId, active.id)).limit(2)
    // لو الجلسة الحالية فيها كلام فعلا تتحفظ في السجل، لو فاضية نعيد استخدامها
    if (msgs.length > 0) {
      await db.update(chatSessions).set({ status: 'archived', updatedAt: now }).where(eq(chatSessions.id, active.id))
    } else {
      await db.update(chatSessions).set({ updatedAt: now }).where(eq(chatSessions.id, active.id))
      return { ok: true as const, sessionId: active.id }
    }
  }
  const sid = crypto.randomUUID()
  await db.insert(chatSessions).values({ id: sid, userId: user.id, title: 'محادثة جديدة', status: 'active', createdAt: now, updatedAt: now })
  return { ok: true as const, sessionId: sid }
})

export const listMyMessages = createServerFn({ method: 'GET' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    return { sessionId: typeof d.sessionId === 'string' ? d.sessionId : '' }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const user = await requireUser()
    const db = await getDb()
    let sid = data.sessionId
    if (!sid) {
      const active = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.status, 'active'))).get()
      if (!active) return []
      sid = active.id
    }
    const rows = await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.sessionId, sid))).orderBy(desc(chatMessages.createdAt)).limit(80)
    return [...rows].reverse().map((r) => {
      const row = r as unknown as { id: string; role: string; content: string; imageUrl?: string | null; createdAt: string }
      return { id: row.id, role: row.role, content: row.content, imageUrl: row.imageUrl ?? null, createdAt: row.createdAt }
    })
  })

export const sendChatMessage = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const rawImg = typeof d.imageUrl === 'string' ? d.imageUrl.slice(0, 2000) : ''
    return {
      message: typeof d.message === 'string' ? d.message.slice(0, 2000) : '',
      lang: d.lang === 'en' ? 'en' : 'ar',
      sessionId: typeof d.sessionId === 'string' ? d.sessionId : '',
      imageUrl: rawImg.startsWith('http') || rawImg.startsWith('/api/files/') || rawImg.startsWith('/public/') ? rawImg : '',
    }
  })
  .handler(async ({ data }) => {
    const text = data.message.trim()
    const imageUrl = data.imageUrl.trim()
    if (!text && !imageUrl) throw new Error('empty message')
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const { getRequestHeaders } = await import('@tanstack/react-start/server')
    const { ai } = await import('@/lib/ai')
    const user = await requireUser()
    const db = await getDb()
    let ipHash = 'unknown'
    try {
      ipHash = ipFromHeaders(getRequestHeaders() as unknown as Record<string, string | null | undefined>)
    } catch {
      ipHash = 'unknown'
    }
    const p = await ensureProfile(db, user.id, user.email, user.name, ipHash)
    if (!p.isOwner) {
      // رقم وهمي أو جهاز محظور: لا إرسال مجاني أبدا.
      if (p.plan === 'blocked') {
        throw new Error(
          data.lang === 'ar'
            ? 'هذا الحساب غير مؤهل للتجربة المجانية — تواصل معنا لتفعيل الاشتراك الشهري.'
            : 'This account is not eligible for a free trial — contact us to activate the monthly plan.',
        )
      }
      const sameIpRaw = await db.select().from(trialIps).where(eq(trialIps.ipHash, ipHash)).get()
      const sameIp = sameIpRaw as unknown as { firstUserId: string } | undefined
      if (ipHash !== 'unknown' && sameIp && sameIp.firstUserId !== user.id) {
        throw new Error(data.lang === 'ar' ? 'التجربة المجانية مرة واحدة فقط — هذا الجهاز استخدم تجربته بالفعل.' : 'One free trial per device — already used.')
      }
      const t = trialPhase(p)
      if (t.phase === 'expired') throw new Error(data.lang === 'ar' ? 'انتهت تجربتك المجانية (يوم واحد). اطلب الاشتراك الشهري للمتابعة.' : 'Trial ended. Get the monthly plan to continue.')
      if (t.phase === 'subscribed' && t.messagesLeft <= 0) throw new Error(data.lang === 'ar' ? 'وصلت لحد رسائل هذا الشهر.' : 'Monthly message limit reached.')
      if (t.phase === 'trial' && t.messagesLeft <= 0) throw new Error(data.lang === 'ar' ? 'وصلت لحد رسائل التجربة.' : 'Trial message limit reached.')
    }
    const now = new Date().toISOString()
    let sid = data.sessionId
    if (sid) {
      const own = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.id, sid))).get()
      if (!own) throw new Error('unknown session')
      if (own.status !== 'active') {
        await db.update(chatSessions).set({ status: 'archived', updatedAt: now }).where(eq(chatSessions.id, sid))
        const nid = crypto.randomUUID()
        await db.insert(chatSessions).values({ id: nid, userId: user.id, title: 'محادثة جديدة', status: 'active', createdAt: now, updatedAt: now })
        sid = nid
      }
    } else {
      const active = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.status, 'active'))).get()
      if (active) {
        sid = active.id
      } else {
        sid = crypto.randomUUID()
        await db.insert(chatSessions).values({ id: sid, userId: user.id, title: text.slice(0, 40) || 'محادثة جديدة', status: 'active', createdAt: now, updatedAt: now })
      }
    }
    // عنوان تلقائي من أول رسالة
    try {
      const cur = await db.select().from(chatSessions).where(eq(chatSessions.id, sid)).get()
      const titleSeed = text || (imageUrl ? 'صورة مرفقة' : 'محادثة جديدة')
      if (cur && (cur.title === 'محادثة جديدة' || !cur.title)) {
        await db.update(chatSessions).set({ title: titleSeed.slice(0, 40), updatedAt: now }).where(eq(chatSessions.id, sid))
      } else if (cur) {
        await db.update(chatSessions).set({ updatedAt: now }).where(eq(chatSessions.id, sid))
      }
    } catch { /* keep chat working */ }
    await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sid, role: 'user', content: text || (imageUrl ? (data.lang === 'ar' ? 'صورة مرفقة:' : 'Attached image:') : ''), imageUrl: imageUrl || '', createdAt: now })
    const mk = monthKeyOf()
    const sameMonth = p.monthKey === mk
    await db
      .update(profiles)
      .set({ messagesCount: (sameMonth ? p.messagesCount : 0) + 1, monthKey: mk })
      .where(eq(profiles.userId, user.id))
    const history = await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.sessionId, sid))).orderBy(desc(chatMessages.createdAt)).limit(30)
    const ordered = [...history].reverse().map((m) => {
      const row = m as unknown as { role: string; content: string; imageUrl?: string | null }
      if (row.imageUrl) {
        return {
          role: row.role as 'user' | 'assistant',
          content: [
            { type: 'text' as const, text: (row.content || (data.lang === 'ar' ? 'حلّل هذه الصورة' : 'Analyze this image')).slice(0, 1500) },
            { type: 'image_url' as const, image_url: { url: row.imageUrl } },
          ],
        }
      }
      return { role: row.role as 'user' | 'assistant', content: row.content.slice(0, 2000) }
    })
    // ===== 3A ULTIMATE BRAIN — detect intent =====
    const lower = text.toLowerCase()
    const wantsImage = /(اعمل|ارسم|ولّد|انشئ|أنشئ|صمم).*(صورة|صوره|رسمة|لوجو|تصميم|خلفية)|(generate|create|draw|make).*(image|picture|photo|logo|poster|wallpaper)|صورة لـ|صوره لـ/i.test(text)
    // image generation — best version: Arabic prompt auto-enhanced
    if (wantsImage && !imageUrl) {
      const artPrompt = data.lang === 'ar'
        ? `Premium ultra-detailed professional artwork: ${text}. Cinematic light, sharp focus, rich colors, 4k quality, no watermark, no text errors.`
        : `Premium ultra-detailed professional artwork: ${text}. Cinematic light, sharp focus, rich colors, 4k quality, no watermark.`
      try {
        const { ai: aiImg } = await import('@/lib/ai')
        const img = await aiImg.generateImage({ prompt: artPrompt.slice(0, 900) })
        const caption = data.lang === 'ar'
          ? `اتفضل يا معلم 🎨 — صورتك جاهزة بجودة عالية.\n\nلو حابب تعديل: قولي غيّر الألوان / الخلفية / الستايل وأنا أولّد لك نسخة جديدة فورا.\n\nملحوظة: الصورة ثابتة للاستخدام والمشاركة، ومنفصلة عن قاعدة بيانات 3A.`
          : `Here you go 🎨 — your image is ready in high quality.\n\nWant edits? Tell me to change colors / background / style and I'll generate a new version instantly.`
        await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sid, role: 'assistant', content: caption, imageUrl: img.url, createdAt: new Date().toISOString() })
        return { ok: true, reply: caption, sessionId: sid, kind: 'image' as const, generatedImage: img.url, sources: [] as { title: string; url: string }[] }
      } catch {
        // fall through to text answer if image service is busy
      }
    }
    // live web search when the question needs fresh info
    let liveCtx = ''
    let webSources: { title: string; url: string }[] = []
    const needsSearch = /(سعر|أسعار|الدولار|الجنيه|الذهب|الطقس|الاخبار|الأخبار|اليوم|حاليا|حالياً|مباراة|موعد|نتيجة|وظايف|وظائف|ترند|البورصة|العملات|price|news|today|current|weather|latest|score|exchange|rate)/i.test(text)
    if (needsSearch && text.length > 3) {
      try {
        const searched = await ai.search({ query: text.slice(0, 200), maxResults: 5 })
        webSources = (searched.sources ?? []).slice(0, 4).map((s) => ({ title: s.title, url: s.url }))
        liveCtx = `\n\nLIVE WEB INFO (use it, mention dates): ${searched.answer.slice(0, 1500)}\nSources: ${webSources.map((s) => `${s.title} — ${s.url}`).join(' | ').slice(0, 800)}`
      } catch { /* search is bonus — continue without it */ }
    }
    const wantsBig = /(موقع|صفحة|صفحه|منيو|متجر|landing|html|website|web ?page|كود|برمج|code|script|سكريبت)/i.test(text)
    const sys = buildSystemPrompt(data.lang, liveCtx)
    let reply = ''
    try {
      const out = await ai.generateText({ system: sys, messages: ordered, temperature: 0.5, maxTokens: wantsBig ? 4000 : 600 })
      reply = out.text.slice(0, 30000) || (data.lang === 'ar' ? 'تم يا معلم — كيف أقدر أساعدك أكثر؟' : 'Done — how can I help further?')
    } catch {
      reply = data.lang === 'ar' ? 'الخدمة مشغولة الآن — جرب رسالة أخرى بعد قليل.' : 'Service is busy — try again shortly.'
    }
    await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sid, role: 'assistant', content: reply, createdAt: new Date().toISOString() })
    return { ok: true, reply, sessionId: sid, kind: 'text' as const, sources: webSources }
  })

export const uploadChatImage = createServerFn({ method: 'POST' })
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
    if (!(file instanceof File)) throw new Error('no file')
    if (file.size > 5 * 1024 * 1024) throw new Error('image too large (max 5MB)')
    if (!file.type.startsWith('image/')) throw new Error('only images allowed')
    const p = await ensureProfile(db, user.id, user.email, user.name, 'unknown')
    if (!p.isOwner && p.plan === 'blocked') throw new Error('not eligible')
    const ext = (file.name.split('.').pop() || 'jpg').slice(0, 5).replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
    const key = `public/chat/${user.id}/${crypto.randomUUID()}.${ext}`
    const stored = await storage.put(key, await file.arrayBuffer(), { contentType: file.type })
    return { ok: true as const, url: stored.url, key: stored.key }
  })

// Gemini-style: every app open archives any active chat and starts a fresh one.
export const startFreshChat = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  const now = new Date().toISOString()
  const active = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.status, 'active'))).get()
  // archive only if it actually has messages — avoids empty history entries
  if (active) {
    const count = await db.select({ id: chatMessages.id }).from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.sessionId, active.id))).limit(1)
    if (count.length > 0) {
      await db.update(chatSessions).set({ status: 'archived', updatedAt: now }).where(eq(chatSessions.id, active.id))
    } else {
      await db.delete(chatSessions).where(eq(chatSessions.id, active.id))
    }
  }
  const nid = crypto.randomUUID()
  await db.insert(chatSessions).values({ id: nid, userId: user.id, title: 'محادثة جديدة', status: 'active', createdAt: now, updatedAt: now })
  const history = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.status, 'archived'))).orderBy(desc(chatSessions.updatedAt)).limit(30)
  return {
    sessionId: nid,
    history: history.map((s) => ({ id: s.id, title: s.title || 'محادثة', updatedAt: s.updatedAt })),
  }
})

// Open an archived chat read-only from history.
export const openArchivedSession = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    return { sessionId: typeof d.sessionId === 'string' ? d.sessionId : '' }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('@/lib/session.server')
    const { getDb } = await import('@/lib/db')
    const user = await requireUser()
    const db = await getDb()
    if (!data.sessionId) throw new Error('missing session')
    const s = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, user.id), eq(chatSessions.id, data.sessionId))).get()
    if (!s) throw new Error('not found')
    const msgs = await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.sessionId, data.sessionId))).orderBy(asc(chatMessages.createdAt)).limit(200)
    return { session: { id: s.id, title: s.title, status: s.status }, messages: msgs.map((m) => {
      const row = m as unknown as { id: string; role: string; content: string; imageUrl?: string | null }
      return { id: row.id, role: row.role, content: row.content, imageUrl: row.imageUrl ?? null }
    }) }
  })

// Owner-only: wipe demo/seed accounts (used accounts table `user`).
export const ownerWipeSeedAccounts = createServerFn({ method: 'POST' }).handler(async () => {
  const { requireUser } = await import('@/lib/session.server')
  const { getDb } = await import('@/lib/db')
  const user = await requireUser()
  const db = await getDb()
  const me = (await db.select().from(profiles).where(eq(profiles.userId, user.id)).get()) as unknown as ProfileRow | undefined
  if (!me?.isOwner) throw new Error('owner only')
  const { user: authUser } = await import('@/db/auth-schema')
  const { like } = await import('drizzle-orm')
  const demoRows = (await db.select().from(authUser).where(like(authUser.email, 'demo+%@%'))) as unknown as {
    id: string
    email: string
  }[]
  let removed = 0
  for (const d of demoRows) {
    if (d.id === user.id) continue
    await db.delete(chatMessages).where(eq(chatMessages.userId, d.id))
    await db.delete(profiles).where(eq(profiles.userId, d.id))
    await db.delete(authUser).where(eq(authUser.id, d.id))
    removed++
  }
  return { ok: true, removed }
})
