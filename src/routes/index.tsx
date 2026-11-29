import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Clock,
  Globe,
  Languages,
  MessageSquare,
  Mic,
  Puzzle,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { saveLead } from '@/server/contact'
import { useAction } from '@/lib/actions'

export const Route = createFileRoute('/')({
  component: ThreeAAI,
})

type Lang = 'ar' | 'en'

function LogoMark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box =
    size === 'lg'
      ? 'h-28 w-28 rounded-3xl text-4xl'
      : size === 'sm'
        ? 'h-8 w-8 rounded-xl text-sm'
        : 'h-11 w-11 min-w-11 rounded-2xl text-lg'
  return (
    <div aria-label="3A AI" role="img" className={`${box} flex shrink-0 items-center justify-center border border-[#E8C86A]/60 bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] font-black tracking-tight text-[#070A12] shadow-lg`}>
      3A
    </div>
  )
}

// رقم واتساب العمل اختياري: بصيغة دولية بدون + أو مسافات، مثال: 2010XXXXXXXX — يُفتح بعد حفظ الطلب، والطلب يُحفظ ويعمل حتى بدونه
// Optional business WhatsApp number in international format without + or spaces — opened after the request is saved; the form works even when empty
const WHATSAPP_NUMBER = '' // optional contact number (digits with country code); empty = leads are saved only

const T = {
  ar: {
    dir: 'rtl' as const,
    nav: { services: 'الخدمات', process: 'طريقة العمل', pricing: 'الباقات', faq: 'أسئلة شائعة', contact: 'اطلب مشروعك' },
    badge: '3A AI • شريك الذكاء الاصطناعي للعملاء العالميين',
    h1a: 'ذكاء اصطناعي',
    h1b: 'يفخّم شغلك',
    sub: 'نبني لك وكلاء AI وشات موقع سريع وأنيق يخدم عملاءك بالعربي والإنجليزي — تصميم عالمي، سرعة فائقة، وتسليم يليق ببراند كبير.',
    cta1: 'اطلب مشروعك الآن',
    cta2: 'شاهد الخدمات',
    fast: 'سريع • فخم • ثنائي اللغة',
    stats: [
      { n: '48h', l: 'تسليم أول نسخة' },
      { n: 'AR + EN', l: 'عربي وإنجليزي' },
      { n: '24/7', l: 'وكلاء لا تنام' },
      { n: '100%', l: 'تصميم يليق بعميل عالمي' },
    ],
    trusted: 'يثق بنا أصحاب الطموح العالمي في',
    niches: ['المتاجر', 'العقارات', 'العيادات', 'المطاعم', 'التعليم', 'اللوجستيات'],
    servicesTitle: 'ماذا نبني لك؟',
    servicesSub: 'ست خدمات جاهزة تتحول لمشروعك الخاص في أيام وليس شهور',
    services: [
      { t: 'وكلاء AI', d: 'موظف ذكي يرد على عملاءك، يحجز، يبيع، ويتابع — بالعربي والإنجليزي.', p: 'من الفكرة للتشغيل' },
      { t: 'أتمتة الأعمال', d: 'نربط أدواتك ونلغي الشغل اليدوي: فواتير، حجوزات، متابعة، تقارير.', p: 'توفير ساعات يوميا' },
      { t: 'شات موقع 3A AI', d: 'شات نصي داخل الموقع يرد بالعربي والإنجليزي مع تجربة يومية — بدون بوت واتساب.', p: 'شات الموقع فقط' },
      { t: 'تحليل البيانات', d: 'لوحات تقارير نظيفة تقولك مين بيشتري وليه — وتقترح الخطوة الجاية.', p: 'قرارات بالأرقام' },
      { t: 'الصوت الذكي', d: 'تحويل الكلام لنص والرد صوتيا — مثالي لخدمة العملاء والمحتوى.', p: 'عربي وإنجليزي' },
      { t: 'التكاملات', d: 'نركّب الـ AI داخل موقعك وسيستمك الحالي بدون ما توقف شغلك.', p: 'تركيب نظيف وسريع' },
    ],
    whyTitle: 'ليه 3A AI؟',
    why: [
      { t: 'فخامة عالمية', d: 'تصميم داكن راقٍ بلمسة ذهبية وخطوط واضحة — انطباع أول يبيع عنك.' },
      { t: 'سرعة حقيقية', d: 'صفحة خفيفة تفتح في ثانية على الموبايل — بدون صور تقيلة.' },
      { t: 'لغتان معا', d: 'كل كلمة عربي يقابلها إنجليزي بنفس الجودة والاتجاه الصحيح.' },
    ],
    processTitle: 'من أول رسالة للإطلاق في 4 خطوات',
    steps: [
      { t: 'رسالة واحدة', d: 'تحكيلنا فكرتك صوت أو كتابة — ونرد بخطة واضحة وسعر ثابت.' },
      { t: 'تصميم فخم', d: 'تشوف شكل مشروعك قبل التنفيذ وتعتمد الهوية واللغتين.' },
      { t: 'بناء سريع', d: 'نبني الوكيل أو الأتمتة ونربطها بأدواتك ونختبرها معك.' },
      { t: 'إطلاق ودعم', d: 'نطلق رسميا ونتابع الأداء ونطور باستمرار.' },
    ],
    pricingTitle: 'باقات واضحة',
    pricingSub: 'اختر ما يناسبك — ويمكنك البدء بأي باقة والتوسع لاحقا',
    plans: [
      { n: 'Launch', pr: 'ابدأ بقوة', f: ['صفحة فخمة AR + EN', 'شات بوت أساسي', 'ربط واتساب', 'تسليم سريع'] },
      { n: 'Scale', pr: 'الأكثر طلبا', f: ['وكيل AI مخصص', 'أتمتة كاملة', 'تقارير ذكية', 'دعم أولوية'], hot: true },
      { n: 'Global', pr: 'للبراندات الكبيرة', f: ['عدة لغات وفروع', 'صوت + تكاملات', 'فريق مخصص', 'SLA ودعم 24/7'] },
    ],
    faqTitle: 'أسئلة بتتسأل كثير',
    faqs: [
      { q: 'هل الموقع والوكيل بالعربي والإنجليزي فعلا؟', a: 'نعم. كل المحتوى مكتوب باللغتين، والعربي باتجاه RTL والخط العربي، والإنجليزي باتجاه LTR — والزائر يبدّل بضغطة واحدة.' },
      { q: 'كم يستغرق التنفيذ؟', a: 'أول نسخة خلال 48 ساعة في أغلب المشاريع، والإطلاق الكامل خلال أيام حسب حجم الأتمتة والتكاملات.' },
      { q: 'هل أحتاج خبرة تقنية؟', a: 'لا. نستلم منك الفكرة ونسلّمك مشروعا شغالا مع شرح بسيط وفيديو استخدام.' },
    ],
    contactTitle: 'احكي لنا فكرتك',
    contactSub: 'املأ النموذج وسنتواصل معك في أقرب وقت — بدون تسجيل',
    form: { name: 'اسمك', phone: 'رقم التواصل', type: 'نوع المشروع', msg: 'احكي لنا باختصار', send: 'إرسال الطلب', sent: 'وصلنا طلبك. هنتواصل معاك قريبا.' },
    types: ['وكيل AI', 'أتمتة أعمال', 'شات موقع', 'صفحة فخمة', 'شيء آخر'],
    footer: 'صُنع بفخامة ليليق بعملاء عالميين',
    rights: 'جميع الحقوق محفوظة',
  },
  en: {
    dir: 'ltr' as const,
    nav: { services: 'Services', process: 'Process', pricing: 'Plans', faq: 'FAQ', contact: 'Start your project' },
    badge: '3A AI • Premium AI partner for global clients',
    h1a: 'AI that makes',
    h1b: 'your business shine',
    sub: 'We build fast, elegant AI agents and website chat in Arabic & English — world-class design, blazing speed, and delivery worthy of a big brand.',
    cta1: 'Start your project',
    cta2: 'Explore services',
    fast: 'Fast • Premium • Bilingual',
    stats: [
      { n: '48h', l: 'First version' },
      { n: 'AR + EN', l: 'Arabic & English' },
      { n: '24/7', l: 'Agents that never sleep' },
      { n: '100%', l: 'Global-client look' },
    ],
    trusted: 'Built for ambitious brands in',
    niches: ['E-commerce', 'Real estate', 'Clinics', 'Restaurants', 'Education', 'Logistics'],
    servicesTitle: 'What do we build?',
    servicesSub: 'Six ready services tailored to your project in days, not months',
    services: [
      { t: 'AI Agents', d: 'A smart employee that answers, books, sells and follows up — in AR & EN.', p: 'From idea to live' },
      { t: 'Automation', d: 'We connect your tools and kill manual work: invoices, bookings, follow-ups.', p: 'Save hours daily' },
      { t: '3A AI website chat', d: 'Text chat inside the website in AR & EN with daily trial — no WhatsApp bot.', p: 'Website chat only' },
      { t: 'Analytics', d: 'Clean dashboards showing who buys and why — with next-step suggestions.', p: 'Decisions by numbers' },
      { t: 'Voice AI', d: 'Speech-to-text and voice replies — perfect for support and content.', p: 'AR & EN voice' },
      { t: 'Integrations', d: 'We plug AI into your current site and systems without stopping work.', p: 'Clean fast setup' },
    ],
    whyTitle: 'Why 3A AI?',
    why: [
      { t: 'Global luxury', d: 'Dark premium design with gold touches — a first impression that sells.' },
      { t: 'Real speed', d: 'Lightweight page opening in a second on mobile — no heavy images.' },
      { t: 'Two languages', d: 'Every Arabic line has an English twin with correct direction.' },
    ],
    processTitle: 'From first message to launch in 4 steps',
    steps: [
      { t: 'One message', d: 'Tell us your idea — get a clear plan and fixed price.' },
      { t: 'Premium design', d: 'See your project look before build and approve both languages.' },
      { t: 'Fast build', d: 'We build the agent or automation and test it with you.' },
      { t: 'Launch & care', d: 'We launch officially and keep improving.' },
    ],
    pricingTitle: 'Clear plans',
    pricingSub: 'Pick what fits — start anywhere and scale later',
    plans: [
      { n: 'Launch', pr: 'Start strong', f: ['Luxury page AR + EN', 'Starter chatbot', 'WhatsApp link', 'Fast delivery'] },
      { n: 'Scale', pr: 'Most popular', f: ['Custom AI agent', 'Full automation', 'Smart reports', 'Priority support'], hot: true },
      { n: 'Global', pr: 'For big brands', f: ['Multi-branch & languages', 'Voice + integrations', 'Dedicated team', '24/7 SLA'] },
    ],
    faqTitle: 'Frequently asked',
    faqs: [
      { q: 'Is it really Arabic + English?', a: 'Yes. Every line exists in both languages — Arabic in RTL with Arabic font, English in LTR — switchable in one tap.' },
      { q: 'How long does it take?', a: 'First version within 48 hours for most projects, full launch within days depending on scope.' },
      { q: 'Do I need technical skills?', a: 'No. Give us the idea, receive a working project with a simple guide.' },
    ],
    contactTitle: 'Tell us your idea',
    contactSub: 'Fill the form and we will contact you soon — no signup',
    form: { name: 'Your name', phone: 'Contact number', type: 'Project type', msg: 'Briefly describe', send: 'Send request', sent: 'Request received. We will contact you soon.' },
    types: ['AI Agent', 'Automation', 'Website chat', 'Luxury page', 'Something else'],
    footer: 'Crafted with luxury for global clients',
    rights: 'All rights reserved',
  },
}

const ICONS = [Bot, Zap, MessageSquare, BarChart3, Mic, Puzzle]

function ThreeAAI() {
  const [lang, setLang] = useState<Lang>('ar')
  const [ready, setReady] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [kind, setKind] = useState('')
  const [msg, setMsg] = useState('')
  const [sent, setSent] = useState(false)
  const [waError, setWaError] = useState(false)
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const logout = useAction(authClient.signOut, {
    refresh: false,
    onSuccess: () => window.location.assign('/'),
  })
  const signedIn = !sessionPending && Boolean(session?.user)

  useEffect(() => {
    try {
      const s = localStorage.getItem('lang3a')
      if (s === 'en' || s === 'ar') setLang(s)
    } catch {
      /* ignore */
    }
    setReady(true)
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('lang3a', lang)
    } catch {
      /* ignore */
    }
  }, [lang])

  const t = T[lang]
  const hasWa = WHATSAPP_NUMBER.replace(/\D/g, '').length > 0
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight

  const sendLead = useAction(saveLead, {
    refresh: false,
    onSuccess: () => {
      const digits = WHATSAPP_NUMBER.replace(/\D/g, '')
      const text =
        lang === 'ar'
          ? `مرحبا 3A AI — أنا ${name || 'عميل جديد'} (${phone || 'بدون رقم'}) — مشروع: ${kind || 'وكيل AI'} — التفاصيل: ${msg || 'أريد استشارة'}`
          : `Hello 3A AI — I'm ${name || 'a new client'} (${phone || 'no number'}) — Project: ${kind || 'AI Agent'} — Details: ${msg || 'I need a consultation'}`
      if (digits) {
        window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank')
      }
      setSent(true)
      setWaError(false)
    },
    onError: () => {
      setWaError(true)
      setSent(false)
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setWaError(false)
    sendLead.run({ data: { name, phone, kind, message: msg, lang } })
  }

  return (
    <div dir={t.dir} lang={lang} className="min-h-screen bg-[#070A12] text-[#F5F2E8]">
      {/* header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#070A12]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <LogoMark size="md" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-lg font-black tracking-wide">3A AI</p>
            <p className="truncate text-[11px] text-white/50">{t.fast}</p>
          </div>
          <nav className="ms-auto hidden items-center gap-5 text-sm font-semibold text-white/70 md:flex">
            <a href="#services" className="transition hover:text-white">{t.nav.services}</a>
            <a href="#process" className="transition hover:text-white">{t.nav.process}</a>
            <a href="#pricing" className="transition hover:text-white">{t.nav.pricing}</a>
            <a href="#faq" className="transition hover:text-white">{t.nav.faq}</a>
            <a href="/app" className="transition hover:text-white">الشات / Chat</a>
          </nav>
          <div className="ms-2 flex items-center gap-2 md:ms-4">
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141B2E] px-3 py-1.5 text-xs font-bold text-white transition hover:border-[#E8C86A]/60"
              aria-label="language"
            >
              <Languages className="h-3.5 w-3.5 text-[#E8C86A]" />
              {lang === 'ar' ? 'EN' : 'عربي'}
            </button>
            {sessionPending ? (
              <span className="rounded-full border border-white/10 px-4 py-2 text-sm text-white/40">…</span>
            ) : signedIn ? (
              <>
                <a href="/app" className="gold-btn rounded-full px-4 py-2 text-sm font-black">
                  {lang === 'ar' ? 'شاتي' : 'My chat'}
                </a>
                <button
                  type="button"
                  onClick={() => logout.run()}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-white/80 transition hover:border-white/40 hover:text-white"
                >
                  {logout.pending ? '…' : lang === 'ar' ? 'خروج' : 'Sign out'}
                </button>
              </>
            ) : (
              <>
                <a href="/signup" className="gold-btn rounded-full px-4 py-2 text-sm font-black">
                  {t.nav.contact}
                </a>
                <a href="/login" className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-white/80 transition hover:border-white/40 hover:text-white">
                  {lang === 'ar' ? 'دخول' : 'Sign in'}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(700px 320px at 50% -40px, rgba(232,200,106,.22), transparent 70%), radial-gradient(500px 300px at 85% 30%, rgba(120,90,255,.14), transparent 70%)' }}
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 md:grid-cols-[1.1fr_.9fr] md:pt-20">
          <div className="min-w-0">
            <p className="inline-flex max-w-full items-center gap-2 overflow-hidden rounded-full border border-[#E8C86A]/30 bg-[#E8C86A]/10 px-4 py-1.5 text-xs font-bold text-[#F3DD9A]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.badge}</span>
            </p>
            <h1 className="mt-5 text-4xl font-black leading-[1.15] md:text-6xl" style={{ overflowWrap: 'anywhere' }}>
              {t.h1a}
              <br />
              <span className="gold-text">{t.h1b}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 md:text-lg" style={{ overflowWrap: 'anywhere' }}>
              {t.sub}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="/signup" className="gold-btn inline-flex items-center gap-2 rounded-full px-6 py-3 font-black shadow-xl">
                {t.cta1}
                <Arrow className="h-4 w-4" />
              </a>
              <a href="/app" className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#141B2E] px-6 py-3 font-bold text-white transition hover:border-white/30">
                {lang === 'ar' ? 'جرّب الشات مجانا ليوم كامل' : 'Try chat free for a full day'}
              </a>
            </div>
            <p className="mt-3 text-xs text-white/55">
              {lang === 'ar' ? 'بدون بطاقة — سجّل برقمك في دقيقة وافتح الشات فورا. الدخول من زر دخول أعلى الصفحة.' : 'No card — register with your number in a minute and open chat instantly. Sign in from the top button.'}
            </p>
            <dl className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {t.stats.map((s) => (
                <div key={s.l} className="glass min-w-0 rounded-2xl p-3 text-center">
                  <dt className="order-2 mt-1 block text-[11px] text-white/55" style={{ overflowWrap: 'anywhere' }}>{s.l}</dt>
                  <dd className="text-xl font-black text-[#F3DD9A]">{s.n}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-[#E8C86A]/25 via-transparent to-violet-500/20 blur-2xl" />
            <div className="glass relative overflow-hidden rounded-[2rem] p-6 text-center">
              <div className="mx-auto w-fit"><LogoMark size="lg" /></div>
              <p className="mt-4 text-3xl font-black tracking-widest">3A AI</p>
              <p className="mt-1 text-sm text-[#F3DD9A]">{t.fast}</p>
              <div className="mt-5 grid grid-cols-3 gap-2 text-[11px] font-bold text-white/70">
                {[Clock, ShieldCheck, Globe].map((Icon, i) => (
                  <div key={i} className="rounded-xl bg-white/5 p-3">
                    <Icon className="mx-auto h-5 w-5 text-[#E8C86A]" />
                    <p className="mt-1 leading-tight" style={{ overflowWrap: 'anywhere' }}>{t.stats[i]?.l}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-center gap-1 text-xs text-white/50">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                {ready ? (lang === 'ar' ? 'متاح لمشاريع جديدة الآن' : 'Available for new projects') : '…'}
              </div>
            </div>
          </div>
        </div>
        <div className="relative border-y border-white/10 bg-white/[.02]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 text-sm text-white/55">
            <span className="font-bold text-white/80">{t.trusted}:</span>
            {t.niches.map((n) => (
              <span key={n} className="whitespace-nowrap">{n}</span>
            ))}
          </div>
        </div>
      </section>

      {/* services */}
      <section id="services" className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-black md:text-4xl">{t.servicesTitle}</h2>
        <p className="mt-2 text-white/60">{t.servicesSub}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.services.map((s, i) => {
            const Icon = ICONS[i % ICONS.length]
            return (
              <article key={s.t} className="glass group min-w-0 rounded-3xl p-6 transition hover:border-[#E8C86A]/40">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F3DD9A] to-[#D4AF37] text-[#070A12]">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-black">{s.t}</h3>
                <p className="mt-2 min-w-0 text-sm leading-relaxed text-white/65" style={{ overflowWrap: 'anywhere' }}>{s.d}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#E8C86A]/10 px-3 py-1 text-xs font-bold text-[#F3DD9A]">
                  <Check className="h-3.5 w-3.5" />
                  {s.p}
                </p>
              </article>
            )
          })}
        </div>
      </section>

      {/* why + process */}
      <section id="process" className="border-y border-white/10 bg-white/[.02]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2">
          <div className="min-w-0">
            <h2 className="text-2xl font-black md:text-3xl">{t.whyTitle}</h2>
            <div className="mt-6 space-y-4">
              {t.why.map((w, i) => (
                <div key={w.t} className="glass min-w-0 rounded-2xl p-5">
                  <p className="flex items-center gap-2 font-black text-[#F3DD9A]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8C86A]/15 text-sm">{i + 1}</span>
                    {w.t}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-white/65" style={{ overflowWrap: 'anywhere' }}>{w.d}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl font-black md:text-3xl">{t.processTitle}</h2>
            <ol className="mt-6 space-y-4">
              {t.steps.map((s, i) => (
                <li key={s.t} className="flex min-w-0 gap-4 rounded-2xl border border-white/10 bg-[#0C1120] p-5">
                  <span className="gold-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-black">{i + 1}</span>
                  <span className="min-w-0">
                    <p className="font-black">{s.t}</p>
                    <p className="mt-1 text-sm leading-relaxed text-white/65" style={{ overflowWrap: 'anywhere' }}>{s.d}</p>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-black md:text-4xl">{t.pricingTitle}</h2>
        <p className="mt-2 text-white/60">{t.pricingSub}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {t.plans.map((p) => (
            <article
              key={p.n}
              className={`min-w-0 rounded-3xl p-6 ${'hot' in p && p.hot ? 'border-2 border-[#E8C86A]/70 bg-gradient-to-b from-[#E8C86A]/15 to-transparent' : 'glass'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-black">{p.n}</h3>
                {'hot' in p && p.hot && (
                  <span className="gold-btn rounded-full px-3 py-1 text-xs font-black">
                    <Rocket className="me-1 inline h-3.5 w-3.5" />
                    {p.pr}
                  </span>
                )}
              </div>
              {!('hot' in p && p.hot) && <p className="mt-1 text-sm text-white/55">{p.pr}</p>}
              <ul className="mt-5 space-y-2.5 text-sm">
                {p.f.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-white/80">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8C86A]" />
                    <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>{f}</span>
                  </li>
                ))}
              </ul>
              <a href="/signup" className={`mt-6 block rounded-full py-3 text-center font-black ${'hot' in p && p.hot ? 'gold-btn' : 'border border-white/15 bg-[#141B2E] text-white hover:border-[#E8C86A]/50'}`}>
                {t.cta1}
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="mx-auto max-w-4xl px-4 pb-14">
        <h2 className="text-center text-2xl font-black md:text-3xl">{t.faqTitle}</h2>
        <div className="mt-6 space-y-3">
          {t.faqs.map((f, i) => {
            const open = openFaq === i
            return (
              <div key={f.q} className="glass min-w-0 overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : i)}
                  className="flex w-full items-center justify-between gap-3 p-5 text-start font-bold"
                >
                  <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>{f.q}</span>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open ? 'gold-btn' : 'bg-white/10'}`}>
                    {open ? '−' : '+'}
                  </span>
                </button>
                {open && <p className="px-5 pb-5 text-sm leading-relaxed text-white/65" style={{ overflowWrap: 'anywhere' }}>{f.a}</p>}
              </div>
            )
          })}
        </div>
      </section>

      {/* contact */}
      <section id="contact" className="border-t border-white/10 bg-gradient-to-b from-[#E8C86A]/10 to-transparent">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0">
            <h2 className="text-2xl font-black md:text-4xl">{t.contactTitle}</h2>
            <p className="mt-2 text-white/60">{t.contactSub}</p>
            <div className="mt-6 space-y-3 text-sm">
              <p className="glass flex items-center gap-2 rounded-2xl p-4">
                <Zap className="h-5 w-5 shrink-0 text-[#E8C86A]" />
                {lang === 'ar' ? 'رد خلال ساعات — وليس أيام' : 'Reply within hours — not days'}
              </p>
              <p className="glass flex items-center gap-2 rounded-2xl p-4">
                <Globe className="h-5 w-5 shrink-0 text-[#E8C86A]" />
                {lang === 'ar' ? 'نتعامل مع عملاء من أي دولة وبأي عملة' : 'We work with clients from any country, any currency'}
              </p>
            </div>
          </div>
          <form onSubmit={submit} className="glass min-w-0 rounded-3xl p-6">
            <fieldset disabled={!ready} className="min-w-0">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-bold">
                {t.form.name}
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#070A12] px-4 py-3 font-normal text-white outline-none placeholder:text-white/30 focus:border-[#E8C86A]/60" placeholder={lang === 'ar' ? 'مثال: أحمد' : 'e.g. Ahmed'} />
              </label>
              <label className="min-w-0 text-sm font-bold">
                {t.form.phone}
                <input value={phone} onChange={(e) => setPhone(e.target.value)} required minLength={6} dir="ltr" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#070A12] px-4 py-3 text-left font-normal text-white outline-none placeholder:text-white/30 focus:border-[#E8C86A]/60" placeholder="01xxxxxxxxx" />
              </label>
            </div>
            <label className="mt-3 block text-sm font-bold">
              {t.form.type}
              <select value={kind} onChange={(e) => setKind(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#070A12] px-4 py-3 font-normal text-white outline-none focus:border-[#E8C86A]/60">
                <option value="">{lang === 'ar' ? 'اختر…' : 'Choose…'}</option>
                {t.types.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-bold">
              {t.form.msg}
              <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#070A12] px-4 py-3 font-normal text-white outline-none placeholder:text-white/30 focus:border-[#E8C86A]/60" placeholder={lang === 'ar' ? 'عندي متجر وأريد وكيل AI يرد على العملاء…' : 'I have a store and need an AI agent…'} />
            </label>
            <button type="submit" disabled={!ready} className="gold-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3.5 font-black disabled:opacity-60">
              <Send className="h-4 w-4" />
              {sendLead.pending ? (lang === 'ar' ? 'جارٍ الإرسال…' : 'Sending…') : hasWa ? t.form.send : lang === 'ar' ? 'إرسال الطلب' : 'Send request'}
            </button>
            {sent && <p role="status" className="mt-3 rounded-xl bg-emerald-400/10 p-3 text-center text-sm font-bold text-emerald-300">{hasWa ? t.form.sent : lang === 'ar' ? 'تم حفظ طلبك بنجاح — سنتواصل معك قريبا.' : 'Your request was saved — we will contact you soon.'}</p>}
            {waError && <p role="alert" className="mt-3 rounded-xl bg-red-400/10 p-3 text-center text-sm font-bold text-red-200">{lang === 'ar' ? 'تعذر حفظ طلبك — تحقق من الاتصال وحاول مرة أخرى.' : 'Could not save your request — check your connection and try again.'}</p>}
            </fieldset>
          </form>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-sm text-white/50">
          <LogoMark size="sm" />
          <span className="font-black text-white">3A AI</span>
          <span>•</span>
          <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>{t.footer}</span>
          <span className="ms-auto">© 2026 3A AI — {t.rights}</span>
        </div>
      </footer>
    </div>
  )
}
