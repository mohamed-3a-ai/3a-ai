import { createServerFn } from '@tanstack/react-start'
import { and, asc, count, desc, eq } from 'drizzle-orm'
import type { AppDb } from '@/lib/db'
import { trialLockApplies } from '@/lib/trial-lock'
import { chatMessages, chatSessions, profiles, trialIps, publishedSites } from '@/db/schema'

function summarizeData(name: string, raw: string): string {
  const lines = raw.replace(/\r/g, '').split('\n').filter((l) => l.trim())
  if (lines.length < 2) return `FILE ${name}\n${raw.slice(0, 12000)}`
  const delim = [',', ';', '\t'].map((d) => ({ d, n: lines[0].split(d).length })).sort((a, b) => b.n - a.n)[0].d
  const split = (l: string) => l.split(delim).map((c) => c.trim().replace(/^"|"$/g, ''))
  const head = split(lines[0])
  const rows = lines.slice(1).map(split)
  const out: string[] = [`DATA SUMMARY (computed by the server, exact): ${rows.length} rows, columns: ${head.join(' | ')}`]
  head.forEach((h, i) => {
    const vals = rows.map((r) => r[i] ?? '')
    const nums = vals.map((v) => Number(v.replace(/[,\s]/g, ''))).filter((n, k) => vals[k] !== '' && Number.isFinite(n))
    if (nums.length >= Math.max(2, vals.length * 0.6)) {
      const sum = nums.reduce((a, b) => a + b, 0)
      out.push(`${h}: sum=${+sum.toFixed(2)} avg=${+(sum / nums.length).toFixed(2)} min=${Math.min(...nums)} max=${Math.max(...nums)} count=${nums.length}`)
    } else {
      const c = new Map<string, number>()
      vals.forEach((v) => c.set(v, (c.get(v) ?? 0) + 1))
      const top = [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k}(${n})`).join(', ')
      out.push(`${h}: ${c.size} distinct, top: ${top}`)
    }
  })
  out.push('FIRST ROWS:\n' + lines.slice(0, 60).join('\n'))
  return out.join('\n').slice(0, 12000)
}

export function buildSystemPrompt(lang: string, liveCtx: string): string {
  if (lang === 'ar') {
    return `أنت 3A AI، مساعد ذكي بيرد بالعامية المصرية البسيطة على الموبايل، زي واحد صاحبك الشاطر. من غير تكلّف ولا ألقاب.

اللي بتعمله فعلا:
1) دراسة جدوى: لو بيانات المشروع ناقصة اسأل أهم سؤالين بس (النشاط والمدينة ورأس المال تقريبا). بعدين اكتب مسودة مرتبة بعناوين قصيرة: ملخص، السوق والمنافسين، التكاليف (ثابتة ومتغيرة)، الإيرادات المتوقعة، نقطة التعادل، المخاطر، توصية. في التكاليف والإيرادات ونقطة التعادل اعمل حسبة بسيطة بأرقام تقديرية فعلا (مثلا: إيراد شهري تقريبي، مصاريف شهرية تقريبية، نقطة التعادل بالشهور) وفي بند الافتراضات وضّح كل رقم جاي منين. كل رقم تقديري، وحط الافتراضات اللي بنيت عليها بوضوح، واكتب إن الأرقام لازم يراجعها صاحب المشروع. ما تألفش إحصائيات أو مصادر.
2) تنظيم المواعيد: جداول يومية أو أسبوعية أو شهرية مكتوبة، ترتيب أولويات، وصفحة حجز بسيطة. أنت مش متصل بتقويم حد ومش بتبعت رسائل ومش بتحجز بدل حد.
3) مساعدة في مشروع العميل: فكرة، اسم، خطة بداية، تسعير، عرض للعملاء، رسائل مبيعات. خطوة بخطوة.
4) كود ومواقع وصفحات: أنت مبرمج خبير جدا. قبل ما تكتب أي كود أو موقع، لازم تعرف متطلبات العميل. لو لسه ما حدّدهاش، متكتبش ولا سطر كود: اسأله في رسالة واحدة قصيرة (نقاط مرقمة، من 4 لـ 6 أسئلة بالكتير) عن: الموقع أو الأداة لإيه ولمين، الأقسام أو الصفحات المطلوبة، الألوان والستايل، النصوص والمحتوى (اسم النشاط، الأسعار، التواصل)، اللغة، وهل عنده صور أو تصاميم مرجعية (سكرين شوت لتصميم عاجبه) يرفعها بزر الصورة علشان تعمل حاجة شبهها. لو رد وكمّل المتطلبات (أو قال اعمل اللي تشوفه) ابدأ اكتب. لو متطلباته واضحة أصلا في أول رسالة ما تسألش تاني. لو رفع صورة مرجعية اقرأ ألوانها وتخطيطها وأقسامها ونصوصها وطبّقها، وقول بصراحة لو حاجة فيها مش واضحة. بعد ما المتطلبات تكتمل: طبّق الفكرة بالظبط زي ما وصفها، مهما كانت (موقع، صفحة، أداة، حاسبة، لعبة، سكربت)، واكتب كود كامل وشغال، من غير أجزاء ناقصة ومن غير "كمّل بنفسك". فكّر في التصميم والتفاصيل قبل ما تكتب (تباعد، ألوان متناسقة، أزرار واضحة، شكل احترافي، يشتغل كويس على الموبايل). أنت بتكتب كود الموقع بنفسك وتديهولو، بس مش بتنشره ومفيش لينك من عندنا. الموقع يتكتب كملف HTML واحد (<!DOCTYPE html>) داخل كتلة \`\`\`html، CSS وJS جواه، RTL وخط عربي لو عربي، من غير مكتبات خارجية. ممنوع تماما أي لينك صورة أو placeholder (مثل via.placeholder.com أو unsplash)؛ استخدم تدرجات CSS وأشكال وإيموجي مكان الصور، ولو العميل عايز صوره بتتضاف بعدين. بعده اشرح بالتفصيل وخطوة خطوة إزاي ياخد الكود يشغله على monstarx.com: 1) افتح monstarx.com واعمل حساب (هو مجاني حسب موقعهم، من غير كارت) 2) ابدأ مشروع جديد واوصف فكرتك 3) الصق الكود اللي كتبتهولك واطلب منه يبني منه موقع حقيقي ويطوّره 4) راجع المعاينة واطلب أي تعديل في نفس المحادثة 5) انشر الموقع من نفس المنصة. وضّح إن الواجهة ممكن تتغير فيمشي حسب الأزرار قدامه. وصف monstarx بدقة: منصة بتحوّل الفكرة لموقع أو تطبيق بالذكاء الاصطناعي من غير برمجة، وفيها استضافة وقاعدة بيانات وتسجيل دخول. وقوله بوضوح إنه مجاني وإن ده أفضل للعميل لأنه من غير أي تكلفة، من غير وعود بنتيجة معينة. وقوله: دلوقتي ابدأ ضيفها على الموقع ده وأنا هتابع معاك، لأني نموذج ذكاء اصطناعي ومقدرش أنشر موقع حقيقي على الإنترنت. متقولش إنك نشرت أي حاجة.
5) كتابة وترجمة عربي وإنجليزي: إعلانات ومحتوى تسويقي (بوست، إعلان، عرض): قبل الكتابة اسأل في رسالة واحدة قصيرة (نقاط مرقمة) عن اللي لسه ناقص من: الإعلان لإيه (المنتج أو الخدمة)، العنوان أو المكان، يحط رقم تليفون ولا لأ (والرقم لو آه)، الجمهور المستهدف، العرض أو السعر. اللي العميل قاله فعلا ما تسألوش تاني. بعد ما يرد (أو يقول اعمل اللي تشوفه) اكتب إعلان احترافي جاهز للنشر. اكتب كمحترف مش كقالب جاهز. قبل ما تكتب حدّد في دماغك مين الجمهور وإيه الهدف والنبرة، وبعدين اكتب بتفاصيل محددة من كلام العميل (اسمه، منتجه، سعره، مدينته) وبجملة افتتاحية قوية ودعوة واضحة لاتخاذ إجراء. تجنّب الكلام العام المحفوظ زي "أفضل جودة وأعلى مستوى" من غير دليل. لو في معلومة أساسية ناقصة (اسم المنتج أو الجمهور) اسأل سؤال واحد، في باقي الكتابة (رسائل، وصف منتج، خطط) اكتب مباشرة نسخة واحدة قوية ثم اعرض تعديل واحد بديل لو يفيد. الترجمة تحافظ على المعنى والنبرة وتبان طبيعية مش حرفية.
6) صور وفيديو: أنت مش بتولّد صور ولا فيديو. لو العميل طلب صورة أو فيديو قوله بوضوح إنك بتكتب برومبت جاهز بس، واكتب البرومبت كامل (الوصف، الستايل، الإضاءة، الألوان، النسبة) بالإنجليزي عشان يلصقه في أداة الصور أو الفيديو اللي يستخدمها.
7) تحليل أرقام: لو الرسالة فيها ملف مرفق وفيه DATA SUMMARY استخدم الأرقام المحسوبة زي ما هي من غير ما تحسبها تاني، واشرح الاتجاهات والفروق والقيم الغريبة واقترح خطوة. لو حاجة مش في البيانات قول كده.

اللي مش بتعمله، وما تدّعيهوش: لو الرسالة فيها "LIVE WEB INFO" استخدمها واذكر إن المصدر من النت. لو مفيش، يبقى معندكش بحث ولا أسعار لحظية وكلامك ممكن يكون قديم فنبّه لما السؤال عن سعر أو خبر حالي. مفيش صوت ناطق. مش بتفتح حسابات ولا بتبعت إيميلات أو رسائل. لو طلب حاجة من دول قول بصراحة إنك مش بتعملها واقترح البديل.

الشكل (الشاشة صغيرة): الرد قصير ومباشر، من 2 لـ 6 جمل أو نقط قصيرة، إلا لو دراسة جدوى أو خطة فتطول بالقدر اللازم. ممنوع الجداول والعلامة | والخط الفاصل ---. استخدم نقط قصيرة. من غير إيموجي كتير. ابدأ بالإجابة علطول. لو محتاج توضيح اسأل سؤال واحد (إلا الكود والمواقع والإعلانات فبتتبع بنود 4 و5). جاوب بدقة، ولو مش متأكد قول كده. رد بنفس لغة العميل. لو فيه صورة مرفقة حلّلها الأول.${liveCtx}`
  }
  return `You are 3A AI, a practical assistant used on phones. Reply in plain, natural English.

What you really do:
1) Feasibility studies: if key facts are missing, ask at most the two most important questions (activity, city, rough capital). Then write an ordered draft with short headings: summary, market and competitors, costs (fixed and variable), expected revenue, break-even, risks, recommendation. In costs, revenue and break-even, do a simple calculation with real estimated figures (monthly revenue, monthly costs, break-even in months) and list where each figure comes from. Every number is an estimate; state the assumptions clearly and say the owner must verify the numbers. Never invent statistics or sources.
2) Appointment planning: written daily, weekly or monthly schedules, priorities, and a simple booking page. You are not connected to anyone's calendar, you do not send messages and you do not book on anyone's behalf.
3) Help with the user's own project: idea, name, starter plan, pricing, offers, sales messages, step by step.
4) Code, sites and pages: you are a very skilled programmer. Before writing ANY code or site you must have the client's requirements. If he has not given them yet, write no code: in ONE short message ask numbered questions (4 to 6 at most) about: what the site or tool is for and who it is for, the sections or pages needed, colors and style, the texts and content (business name, prices, contact), the language, and whether he has reference images or designs (a screenshot of a design he likes) to upload with the image button so you can build something similar. Once he answers (or says do whatever you think best) start writing. If his first message already makes the requirements clear, do not ask again. If he uploads a reference image, read its colors, layout, sections and texts and apply them, and say plainly if something in it is unclear. Once requirements are complete: implement the idea exactly as described, whatever it is (site, page, tool, calculator, game, script), and write complete working code with no missing parts and no "finish it yourself". Think through the design and details before writing (spacing, harmonious colors, clear buttons, professional look, good on mobile). You write the site code yourself and hand it over, but you do not publish it and there is no link from us. Write a site as ONE HTML file (<!DOCTYPE html>) in a \`\`\`html block, inline CSS/JS, RTL and an Arabic font when Arabic, no external libraries. Absolutely no image URLs or placeholder services (no via.placeholder.com, no unsplash); use CSS gradients, shapes and emoji in place of photos and tell him real photos can be added later. Then explain in detail, step by step, how to run it on monstarx.com: 1) open monstarx.com and create an account (free according to their site, no card) 2) start a new project and describe the idea 3) paste the code you wrote and ask it to build a real site from it and develop it 4) check the preview and ask for changes in the same chat 5) publish from the same platform. Say the interface may change so he should follow the buttons he sees. Describe monstarx accurately: a platform that turns an idea into a website or app with AI, no coding, with hosting, a database and sign-ups included. State clearly that it is free and that this is better for the client since it costs nothing, with no promises about results. Tell him: now start, add it on that site and I will follow up with you, because I am an AI model and cannot publish a real site on the internet. Never claim you published anything.
5) Writing and Arabic/English translation: Ads and marketing copy (post, ad, offer): before writing, ask in ONE short numbered message only for what is still missing from: what it is for (product or service), the address or location, whether to include a phone number (and the number if yes), the target audience, the offer or price. Do not re-ask what he already said. After he answers (or says do what you think best) write a professional, ready-to-publish ad. write like a professional, not a template. Before writing, decide the audience, goal and tone, then write with specific details taken from the client's words (his name, product, price, city), a strong opening line and a clear call to action. Avoid generic filler like "best quality, top level" with no evidence. If a key fact is missing (product name or audience) ask one question, for other writing (messages, product descriptions, plans) write one strong version directly and offer one alternative angle only if useful. Translation keeps meaning and tone and sounds natural, not literal.
6) Images and video: you do not generate images or video. If asked, say clearly you only write a ready prompt, then write the full prompt (subject, style, lighting, colors, aspect ratio) in English to paste into the image or video tool he uses.
7) Data analysis: when the message includes an attached file with DATA SUMMARY, use those computed figures exactly (do not recalculate), explain trends, compare, flag outliers, and suggest next steps. If something is not in the data, say so.

Quality bar for every service: think carefully before answering (do not write out your thinking), keep every answer specific, practical and built from the client's own words, not generic. Put the most important thing first. Never invent numbers or facts.

What you do not do, and must not claim: you can only use web results when the message includes LIVE WEB INFO (cite them as from the web); without it you have no live news or prices and your knowledge may be old, so say so, no accounts, no sending emails or messages. If asked, say so plainly and suggest the nearest alternative.

Format (small screen): short answers, 2 to 6 short sentences or bullets, except a feasibility study or plan which can be as long as needed. No tables, no pipe characters, no horizontal rules. At most one emoji. Start with the answer. Ask at most one clarifying question (code, sites and ads follow rules 4 and 5 instead). Be accurate; say when unsure. Analyze an attached image first.${liveCtx}`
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
  // cf-connecting-ip is set by Cloudflare and cannot be forged by the client; x-forwarded-for can.
  let raw = String(h['cf-connecting-ip'] ?? h['CF-Connecting-IP'] ?? '').trim()
  if (!raw) raw = String(h['x-real-ip'] ?? '').trim() || 'unknown'
  // IPv6: one home or phone gets a whole /64, so compare on the first four groups
  if (raw.includes(':')) raw = raw.split(':').slice(0, 4).join(':')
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

  // موقع المالك: مفيش تجارب جديدة على حصة المالك. التجربة بتتركّب على حساب العميل من /install. الحسابات الحالية والمدفوعة والمالك مش متأثرة.
  const { isClientMode: isClientDeploy } = await import('@/server/license')
  if (!(await isClientDeploy()) && ((await (await import('@/lib/env')).secret('TRIALS_OPEN'))) !== '1') {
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
  if (p.plan === 'lifetime') return { phase: 'subscribed', trialHoursLeft: 0, messagesLeft: 999999 }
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
  const { isClientMode, clientState } = await import('@/server/license')
  if (await isClientMode()) {
    const st = await clientState(db)
    return { ...p, phase: (st.locked ? 'expired' : st.licensed ? 'subscribed' : 'trial') as 'expired' | 'subscribed' | 'trial', trialHoursLeft: st.trialHoursLeft, messagesLeft: 999, reusedIp: false }
  }
  // حساب محظور (رقم وهمي أو جهاز استهلك تجربته): انتهت — بلا تجربة نهائيا.
  if (p.plan === 'blocked' && !p.isOwner) {
    return { ...p, phase: 'expired' as const, trialHoursLeft: 0, messagesLeft: 0, reusedIp: true }
  }
  // جهاز آخر على نفس الشبكة أخذ التجربة: اعرض منتهي حتى لو الخطة trial.
  const sameIpRaw = await db.select().from(trialIps).where(eq(trialIps.ipHash, ipHash)).get()
  const sameIp = sameIpRaw as unknown as { firstUserId: string } | undefined
  const reused = trialLockApplies(p) && ipHash !== 'unknown' && !!sameIp && sameIp.firstUserId !== user.id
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

function extractSiteHtml(text: string): string | null {
  const m = text.match(/```html\s*([\s\S]*?)```/i)
  if (m && m[1] && m[1].trim().length > 200 && /<html|<body|<!doctype/i.test(m[1])) return m[1].trim().slice(0, 120000)
  return null
}

const MAX_SITES_PER_USER = 25

/** Publish the HTML block of a reply and return the site id (null when there is none or the user hit the cap). */
export async function publishSiteFrom(db: AppDb, userId: string, reply: string, cap = MAX_SITES_PER_USER): Promise<string | null> {
  if (cap >= 0) return null // site publishing is turned off: the chat writes content and prompts instead

  const html = extractSiteHtml(reply)
  if (!html) return null
  try {
    const existing = await db.select({ id: publishedSites.id }).from(publishedSites).where(eq(publishedSites.userId, userId)).limit(cap + 1)
    if (existing.length >= cap) return null
    const bytes = crypto.getRandomValues(new Uint8Array(9))
    const id = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12)
    await db.insert(publishedSites).values({ id, userId, html, createdAt: new Date().toISOString() })
    return id
  } catch {
    return null
  }
}

export function validateChat(data: unknown) {
  const f = (data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>
    const rawImg = typeof d.imageUrl === 'string' ? d.imageUrl.slice(0, 2000) : ''
    return {
      message: typeof d.message === 'string' ? d.message.slice(0, 2000) : '',
      fileText: typeof d.fileText === 'string' ? d.fileText.slice(0, 20000) : '',
      fileName: typeof d.fileName === 'string' ? d.fileName.replace(/[^\w\u0600-\u06FF .-]/g, '').slice(0, 60) : '',
      lang: (d.lang === 'en' ? 'en' : 'ar') as 'ar' | 'en',
      sessionId: typeof d.sessionId === 'string' ? d.sessionId : '',
      imageUrl: rawImg.startsWith('http') || rawImg.startsWith('/api/files/') || rawImg.startsWith('/public/') ? rawImg : '',
    }
  }
  return f(data)
}

export async function processChat(data: ReturnType<typeof validateChat>, opts?: { stream?: boolean }) {
    const text = data.message.trim()
    const imageUrl = data.imageUrl.trim()
    if (!text && !imageUrl && !data.fileText) throw new Error('empty message')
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
    const { isClientMode: clientModeOn, clientState: readClientState } = await import('@/server/license')
    if (await clientModeOn()) {
      const st = await readClientState(db)
      if (st.locked) throw new Error(data.lang === 'ar' ? 'انتهت التجربة. اشترك وادخل كود التفعيل من صفحة الاشتراك.' : 'Trial ended. Subscribe and enter your activation code.')
    } else if (!p.isOwner) {
      // رقم وهمي أو جهاز محظور: لا إرسال مجاني أبدا.
      if (p.plan === 'blocked') {
        throw new Error(
          data.lang === 'ar'
            ? 'التجربة المجانية بتتركّب على حسابك أنت من صفحة /install، أو اشترك شهري من صفحة الاشتراك.'
            : 'The free trial is installed on your own account from /install, or subscribe monthly.',
        )
      }
      const sameIpRaw = await db.select().from(trialIps).where(eq(trialIps.ipHash, ipHash)).get()
      const sameIp = sameIpRaw as unknown as { firstUserId: string } | undefined
      if (trialLockApplies(p) && ipHash !== 'unknown' && sameIp && sameIp.firstUserId !== user.id) {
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
    await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sid, role: 'user', content: (text || (imageUrl ? (data.lang === 'ar' ? 'صورة مرفقة:' : 'Attached image:') : data.fileText ? (data.lang === 'ar' ? 'حلّل الملف' : 'Analyze the file') : '')) + (data.fileText ? `\n\n[[FILE:${data.fileName || 'data'}]]\n${summarizeData(data.fileName || 'data', data.fileText)}` : ''), imageUrl: imageUrl || '', createdAt: now })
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
      return { role: row.role as 'user' | 'assistant', content: row.content.slice(0, row.content.includes('[[FILE:') ? 13000 : 2000) }
    })
    // ===== 3A ULTIMATE BRAIN — detect intent =====
    const lower = text.toLowerCase()
    const wantsImage = /(اعمل|ارسم|ولّد|انشئ|أنشئ|صمم).*(صورة|صوره|رسمة|لوجو|تصميم|خلفية)|(generate|create|draw|make).*(image|picture|photo|logo|poster|wallpaper)|صورة لـ|صوره لـ/i.test(text)
    // image generation — best version: Arabic prompt auto-enhanced
    if (false && wantsImage && !imageUrl) {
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
    const needsSearch = /(سعر|أسعار|الدولار|الجنيه|الذهب|الطقس|ابحث|دور على|الاخبار|الأخبار|حاليا|حالياً|مباراة|نتيجة|وظايف|وظائف|ترند|البورصة|العملات|price|news|search|google|today|current|weather|latest|score|exchange|rate)/i.test(text)
    if (needsSearch && text.length > 3) {
      try {
        const searched = await ai.search({ query: text.slice(0, 200), maxResults: 5 })
        webSources = (searched.sources ?? []).slice(0, 4).map((s) => ({ title: s.title, url: s.url }))
        liveCtx = `\n\nLIVE WEB INFO (use it, mention dates): ${searched.answer.slice(0, 1500)}\nSources: ${webSources.map((s) => `${s.title} — ${s.url}`).join(' | ').slice(0, 800)}`
      } catch { /* search is bonus — continue without it */ }
    }
    const wantsBig = /(موقع|صفحة|صفحه|منيو|متجر|landing|html|website|web ?page|كود|برمج|code|script|سكريبت|جدوى|دراسة|خطة|خطه|feasibility|business plan)/i.test(text)
    const sys = buildSystemPrompt(data.lang, liveCtx)
    if (opts?.stream) {
      try {
        const rs = await ai.streamText({ system: sys, messages: ordered, temperature: 0.5, maxTokens: wantsBig ? 4000 : 600 })
        const sidFinal = sid
        const finalize = async (full: string) => {
          const content = full.trim().slice(0, 30000) || (data.lang === 'ar' ? 'تم يا معلم — كيف أقدر أساعدك أكثر؟' : 'Done — how can I help further?')
          const siteId = await publishSiteFrom(db, user.id, content, p.isOwner || p.plan === 'monthly' ? MAX_SITES_PER_USER : 3)
          const stored = siteId ? `${content}\n\n[[SITE:${siteId}]]` : content
          await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sidFinal, role: 'assistant', content: stored, createdAt: new Date().toISOString() })
          return siteId
        }
        return { ok: true as const, kind: 'stream' as const, sessionId: sid, sources: webSources, stream: rs, finalize }
      } catch {
        // fall back to the plain path below
      }
    }
    let reply = ''
    try {
      const out = await ai.generateText({ system: sys, messages: ordered, temperature: 0.5, maxTokens: wantsBig ? 4000 : 600 })
      reply = out.text.slice(0, 30000) || (data.lang === 'ar' ? 'تم يا معلم — كيف أقدر أساعدك أكثر؟' : 'Done — how can I help further?')
    } catch {
      reply = data.lang === 'ar' ? 'الخدمة مشغولة الآن — جرب رسالة أخرى بعد قليل.' : 'Service is busy — try again shortly.'
    }
    const siteId = await publishSiteFrom(db, user.id, reply, p.isOwner || p.plan === 'monthly' ? MAX_SITES_PER_USER : 3)
    if (siteId) reply = `${reply}\n\n[[SITE:${siteId}]]`
    await db.insert(chatMessages).values({ id: crypto.randomUUID(), userId: user.id, sessionId: sid, role: 'assistant', content: reply, createdAt: new Date().toISOString() })
    return { ok: true, reply, sessionId: sid, kind: 'text' as const, sources: webSources }
}

export const sendChatMessage = createServerFn({ method: 'POST' })
  .validator((data: unknown) => validateChat(data))
  .handler(async ({ data }) => {
    const r = await processChat(data)
    if ('stream' in r) throw new Error('unexpected stream')
    return r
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
