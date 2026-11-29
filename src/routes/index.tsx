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
    nav: { services: 'الخدمات', process: 'طريقة العمل', pricing: 'العرض', faq: 'أسئلة شائعة', contact: 'اطلب مشروعك' },
    badge: '3A AI • مساعدك الذكي لمشروعك',
    h1a: 'ذكاء اصطناعي',
    h1b: 'يفخّم شغلك',
    sub: 'شات ذكي بالعربي والإنجليزي يساعدك في دراسة الجدوى وتنظيم المواعيد وكتابة كود موقع مشروعك، وبرومبتات جاهزة للصور والفيديو.',
    cta1: 'ابدأ التجربة المجانية',
    cta2: 'شاهد الخدمات',
    fast: 'عربي • إنجليزي • من الموبايل',
    stats: [
      { n: 'يوم', l: 'تجربة مجانية' },
      { n: '700 ج', l: 'اشتراك شهري' },
      { n: 'AR + EN', l: 'عربي وإنجليزي' },
      { n: 'برومبت', l: 'جاهز للصور والفيديو' },
    ],
    trusted: 'مناسب لأصحاب',
    niches: ['المتاجر', 'العقارات', 'العيادات', 'المطاعم', 'التعليم', 'اللوجستيات'],
    servicesTitle: 'الشات يساعدك في إيه؟',
    servicesSub: 'ست حاجات بيعملها فعلا. اطلبها بالكلام وخد النتيجة.',
    services: [
      { t: 'دراسة جدوى', d: 'مسودة دراسة جدوى مرتبة: السوق والتكاليف والإيرادات ونقطة التعادل والمخاطر، بأرقام تقديرية توضّح افتراضاتها.', p: 'مسودة تراجعها بنفسك' },
      { t: 'تنظيم المواعيد', d: 'جدول أسبوعي أو شهري، ترتيب المواعيد والأولويات، وصفحة حجز بسيطة تبعتها لعملائك.', p: 'جداول وصفحات حجز' },
      { t: 'مساعدة في مشروعك', d: 'فكرة، اسم، خطة بداية، تسعير، ورسائل للعملاء. تسأل ويرد خطوة خطوة.', p: 'من الفكرة للتنفيذ' },
      { t: 'موقعك الجاهز بإيدك', d: 'بنساعدك تطلّع موقعك الجاهز بنفسك: يكتبلك الكود ويشرحلك خطوة خطوة تشغله على monstarx.com، وهو مجاني ومن غير كارت (حسب موقعه). مبننشرش موقع ومفيش لينك من عندنا.', p: 'كود + شرح' },
      { t: 'كتابة وترجمة', d: 'منشورات، وصف منتجات، رسائل رسمية، وترجمة عربي وإنجليزي.', p: 'عربي وإنجليزي' },
      { t: 'برومبت للصور والفيديو', d: 'يكتبلك برومبت جاهز تلصقه في أداة الصور أو الفيديو (الشات مبيولّدش صور ولا فيديو).', p: 'برومبت فقط' },
    ],
    whyTitle: 'ليه 3A AI؟',
    why: [
      { t: 'فخامة وجودة', d: 'تصميم داكن راقٍ بلمسة ذهبية وخطوط واضحة — انطباع أول يبيع عنك.' },
      { t: 'سرعة حقيقية', d: 'صفحة خفيفة تفتح في ثانية على الموبايل — بدون صور تقيلة.' },
      { t: 'لغتان معا', d: 'كل كلمة عربي يقابلها إنجليزي بنفس الجودة والاتجاه الصحيح.' },
    ],
    processTitle: 'ازاي تستخدمه في 4 خطوات',
    steps: [
      { t: 'سجّل وجرّب', d: 'تجربة مجانية يوم كامل بدون دفع.' },
      { t: 'اكتب طلبك', d: 'بالعربي أو بالصوت: دراسة جدوى، مواعيد، كود موقع، برومبت، أي حاجة من الست.' },
      { t: 'عدّل', d: 'قوله يغيّر أي حاجة لحد ما ترضى.' },
      { t: 'خد النتيجة', d: 'نص أو برومبت تنسخه وتكمل بيه.' },
    ],
    pricingTitle: 'عرض واحد واضح',
    pricingSub: 'جرّب مجانا يوم كامل، وبعدها اشتراك شهري واحد.',
    offer: { trial: 'تجربة مجانية', trialSub: 'يوم كامل بدون دفع', then: 'بعدها', price: '700', cur: 'جنيه / شهر', days: 'لمدة 30 يوم من التفعيل', f: ['شات ذكي بالعربي والإنجليزي', 'دراسة جدوى ومواعيد وكود موقع وكتابة وبرومبتات صور وفيديو', 'بعد التجربة: حوّل 700 ج على الرقم اللي هيظهرلك جوه التطبيق', 'ارفع صورة التحويل، ويتفعل اشتراكك 30 يوم بعد المراجعة'], cta: 'اشترك الآن — حوّل وارفع الإيصال', trialLink: 'جرّب مجانا يوم (بدون دفع)' },
    contactTitle: 'احكي لنا فكرتك',
    contactSub: 'املأ النموذج وسنتواصل معك في أقرب وقت — بدون تسجيل',
    form: { name: 'اسمك', phone: 'رقم التواصل', type: 'نوع المشروع', msg: 'احكي لنا باختصار', send: 'إرسال الطلب', sent: 'وصلنا طلبك. هنتواصل معاك قريبا.' },
    types: ['دراسة جدوى', 'كود موقع', 'تنظيم مواعيد', 'كتابة وترجمة', 'برومبت صور وفيديو', 'شيء آخر'],
    footer: 'صُنع بفخامة بالعربي والإنجليزي',
    rights: 'جميع الحقوق محفوظة',
  },
  en: {
    dir: 'ltr' as const,
    nav: { services: 'Services', process: 'Process', pricing: 'Offer', faq: 'FAQ', contact: 'Start your project' },
    badge: '3A AI • Your smart assistant for your project',
    h1a: 'AI that makes',
    h1b: 'your business shine',
    sub: 'A smart chat in Arabic and English that helps with feasibility studies, appointment planning and the code for your project site, plus ready prompts for images and video.',
    cta1: 'Start free trial',
    cta2: 'Explore services',
    fast: 'Arabic • English • From your phone',
    stats: [
      { n: '1 day', l: 'Free trial' },
      { n: '700 EGP', l: 'Monthly plan' },
      { n: 'AR + EN', l: 'Arabic & English' },
      { n: 'Prompt', l: 'Ready for images and video' },
    ],
    trusted: 'Made for owners of',
    niches: ['E-commerce', 'Real estate', 'Clinics', 'Restaurants', 'Education', 'Logistics'],
    servicesTitle: 'What does the chat help with?',
    servicesSub: 'Six things it really does. Ask in plain words and get the result.',
    services: [
      { t: 'Feasibility study', d: 'A structured draft: market, costs, revenue, break-even and risks, with estimates that state their assumptions.', p: 'A draft you review' },
      { t: 'Appointment planning', d: 'Weekly or monthly schedules, ordered priorities, and a simple booking page to send to clients.', p: 'Schedules and booking pages' },
      { t: 'Help with your project', d: 'Idea, name, starter plan, pricing and client messages, step by step.', p: 'From idea to action' },
      { t: 'Your own ready website', d: 'We help you build your own ready website: we write the code and explain step by step how to run it on monstarx.com, which is free with no card (per its site). We do not publish a site and there is no link from us.', p: 'Code + guide' },
      { t: 'Writing and translation', d: 'Posts, product descriptions, formal messages, Arabic and English translation.', p: 'Arabic and English' },
      { t: 'Image and video prompts', d: 'Writes a ready prompt to paste into your image or video tool (the chat does not generate images or video).', p: 'Prompt only' },
    ],
    whyTitle: 'Why 3A AI?',
    why: [
      { t: 'Global luxury', d: 'Dark premium design with gold touches — a first impression that sells.' },
      { t: 'Real speed', d: 'Lightweight page opening in a second on mobile — no heavy images.' },
      { t: 'Two languages', d: 'Every Arabic line has an English twin with correct direction.' },
    ],
    processTitle: 'How to use it in 4 steps',
    steps: [
      { t: 'Sign up and try', d: 'A free full-day trial, no payment.' },
      { t: 'Write your request', d: 'In Arabic or by voice: study, schedule, site code, a prompt, any of the six.' },
      { t: 'Adjust', d: 'Ask it to change anything until you are happy.' },
      { t: 'Take the result', d: 'Text or a prompt to copy and continue with.' },
    ],
    pricingTitle: 'One clear offer',
    pricingSub: 'Try it free for a full day, then one monthly plan.',
    offer: { trial: 'Free trial', trialSub: 'A full day, no payment', then: 'Then', price: '700', cur: 'EGP / month', days: '30 days from activation', f: ['Smart chat in Arabic and English', 'Feasibility studies, scheduling, site code, writing and image prompts', 'After the trial: transfer 700 EGP to the number shown inside the app', 'Upload the transfer receipt; your 30 days start after review'], cta: 'Subscribe now — transfer and upload receipt', trialLink: 'Try free for a day (no payment)' },
    contactTitle: 'Tell us your idea',
    contactSub: 'Fill the form and we will contact you soon — no signup',
    form: { name: 'Your name', phone: 'Contact number', type: 'Project type', msg: 'Briefly describe', send: 'Send request', sent: 'Request received. We will contact you soon.' },
    types: ['Feasibility study', 'Site code', 'Scheduling', 'Writing and translation', 'Image and video prompts', 'Something else'],
    footer: 'Crafted with luxury in Arabic and English',
    rights: 'All rights reserved',
  },
}

const ICONS = [Bot, Zap, MessageSquare, BarChart3, Mic, Puzzle]

function ThreeAAI() {
  const [lang, setLang] = useState<Lang>('ar')
  const [ready, setReady] = useState(false)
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
          ? `مرحبا 3A AI — أنا ${name || 'عميل جديد'} (${phone || 'بدون رقم'}) — مشروع: ${kind || 'استفسار'} — التفاصيل: ${msg || 'أريد استشارة'}`
          : `Hello 3A AI — I'm ${name || 'a new client'} (${phone || 'no number'}) — Project: ${kind || 'Inquiry'} — Details: ${msg || 'I need a consultation'}`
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
                <a href="/login" className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-white/80 transition hover:border-white/40 hover:text-white">
                  {lang === 'ar' ? 'دخول' : 'Sign in'}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* offer */}
      <section id="pricing" className="mx-auto max-w-md px-4 py-8">
        <h2 className="text-center text-2xl font-black md:text-3xl">{t.pricingTitle}</h2>
        <p className="mt-2 text-center text-white/60">{t.pricingSub}</p>
        <article className="mt-8 min-w-0 rounded-3xl border-2 border-[#E8C86A]/70 bg-gradient-to-b from-[#E8C86A]/15 to-transparent p-6 text-center">
          <p className="text-lg font-black">{t.offer.trial}</p>
          <p className="text-sm text-white/60">{t.offer.trialSub}</p>
          <p className="mt-5 text-sm text-white/60">{t.offer.then}</p>
          <p className="text-5xl font-black text-[#F3DD9A]">{t.offer.price}</p>
          <p className="font-bold">{t.offer.cur}</p>
          <p className="text-xs text-white/55">{t.offer.days}</p>
          <ul className="mt-5 space-y-2.5 text-start text-sm">
            {t.offer.f.map((f) => (
              <li key={f} className="flex items-start gap-2 text-white/80">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8C86A]" />
                <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>{f}</span>
              </li>
            ))}
          </ul>
          <a href={signedIn ? '/subscribe' : '/signup?next=/subscribe'} className="gold-btn mt-6 block rounded-full py-3 text-center font-black">{t.offer.cta}</a>
          <a href={signedIn ? '/app' : '/signup'} className="mt-3 block rounded-full border border-white/20 py-2.5 text-center text-sm font-bold text-white/85">{t.offer.trialLink}</a>
        </article>
      </section>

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


      {/* contact */}
      <section id="contact" className="border-t border-white/10 bg-gradient-to-b from-[#E8C86A]/10 to-transparent">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0">
            <h2 className="text-2xl font-black md:text-4xl">{t.contactTitle}</h2>
            <p className="mt-2 text-white/60">{t.contactSub}</p>
            <div className="mt-6 space-y-3 text-sm">
              <p className="glass flex items-center gap-2 rounded-2xl p-4">
                <Zap className="h-5 w-5 shrink-0 text-[#E8C86A]" />
                {lang === 'ar' ? 'هنرد عليك على رقمك' : 'We reply on the number you give'}
              </p>
              <p className="glass flex items-center gap-2 rounded-2xl p-4">
                <Globe className="h-5 w-5 shrink-0 text-[#E8C86A]" />
                {lang === 'ar' ? 'الاشتراك بالجنيه المصري' : 'Subscription is in Egyptian pounds'}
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
