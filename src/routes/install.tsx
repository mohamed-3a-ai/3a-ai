import { createFileRoute } from '@tanstack/react-router'

const DEPLOY_URL = 'https://deploy.workers.cloudflare.com/?url=https://github.com/mohamed-3a-ai/3a-ai'

export const Route = createFileRoute('/install')({
  head: () => ({ meta: [{ title: 'جرّب 3A AI مجانا يوم — 3A AI' }] }),
  component: InstallPage,
})

const STEPS = [
  { t: 'دوس على الزرار', d: 'هيفتحلك Cloudflare. سجّل دخول أو اعمل حساب مجاني (من غير كارت). هيطلب منك تربط حساب GitHub مجاني كمان، لأنه بينسخ التطبيق عندك.' },
  { t: 'دوس Deploy وانتظر', d: 'سيب الأسماء زي ما هي ودوس Deploy. استنى دقيقة لتلاتة لحد ما يخلص. هتلاقي لينك آخره workers.dev.' },
  { t: 'افتح اللينك وابدأ', d: 'افتح لينك تطبيقك وسجّل برقم تليفونك وابدأ الشات. التجربة يوم كامل وكل استخدامك على حسابك أنت. بعدها لو عجبك تشترك من صفحة الاشتراك جوه التطبيق.' },
]

function InstallPage() {
  return (
    <div dir="rtl" className="min-h-screen bg-[#070A12] px-4 py-8 text-[#F5F2E8]">
      <div className="mx-auto max-w-md">
        <a href="/" className="text-xs text-white/50">← الرئيسية</a>
        <h1 className="mt-4 text-2xl font-black text-[#F3DD9A]">جرّب 3A AI مجانا يوم كامل</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/70">بتتركّب نسخة 3A AI على حساب Cloudflare بتاعك المجاني، فالاستخدام والتجربة على حصتك أنت. من غير كارت ومن غير دفع.</p>
        <a href={DEPLOY_URL} className="mt-5 block rounded-full bg-[#F6821F] py-3.5 text-center text-base font-black text-white">
          Deploy to Cloudflare
        </a>
        <ol className="mt-6 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.03] p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8C86A] text-sm font-black text-[#070A12]">{i + 1}</span>
              <div>
                <p className="font-black">{s.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/65">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-xs leading-relaxed text-white/45">لو Cloudflare طلب منك خطة مدفوعة أو كارت، وقّف. الخطة المجانية (Workers Free) كفاية. لو وقفت معاك خطوة ابعتلنا.</p>
      </div>
    </div>
  )
}
