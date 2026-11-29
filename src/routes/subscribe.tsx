import { useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAction } from '@/lib/actions'
import { activateClientCode, getPaymentInfo, submitReceipt } from '@/server/payments'

export const Route = createFileRoute('/subscribe')({
  loader: async () => {
    try {
      return { ok: true as const, info: await getPaymentInfo() }
    } catch {
      return { ok: false as const }
    }
  },
  component: SubscribePage,
})

function SubscribePage() {
  const data = Route.useLoaderData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [sent, setSent] = useState(false)
  const [installId, setInstallId] = useState(() => (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('install') ?? '').toUpperCase().slice(0, 14) : ''))
  const [code, setCode] = useState('')
  const [activated, setActivated] = useState(false)
  const activate = useAction(activateClientCode, { onSuccess: () => setActivated(true) })
  const submit = useAction(submitReceipt, { onSuccess: () => setSent(true) })

  if (!data.ok) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#070A12] p-6 text-center text-white">
        <div>
          <p className="text-white/70">سجّل الدخول أولا عشان تشترك.</p>
          <a href="/login?next=/subscribe" className="gold-btn mt-4 inline-block rounded-full px-5 py-2.5 font-bold">دخول</a>
        </div>
      </div>
    )
  }
  const { price, payNumber, lastStatus } = data.info
  if (data.info.clientMode) {
    const i = data.info
    const link = i.ownerUrl ? `${i.ownerUrl}/subscribe?install=${i.installId}` : ''
    return (
      <div dir="rtl" className="min-h-screen bg-[#070A12] px-4 py-6 text-[#F5F2E8]">
        <div className="mx-auto max-w-md space-y-4">
          <Link to="/app" className="text-sm text-white/60">← رجوع للشات</Link>
          <div className="rounded-3xl border border-[#E8C86A]/30 bg-white/[.03] p-5 text-center">
            <p className="font-black">{i.licensed ? 'اشتراكك شغال' : i.locked ? 'التجربة خلصت — اشترك للمتابعة' : `باقي ${i.trialHoursLeft} ساعة من التجربة`}</p>
            {i.licensed ? <p className="mt-1 text-sm text-white/60">لحد {new Date(i.licenseExp).toLocaleDateString('ar-EG')}</p> : null}
            <p className="mt-3 text-xs text-white/50">رقم نسختك (Install ID)</p>
            <p dir="ltr" className="mt-1 select-all rounded-2xl bg-black/30 p-3 text-xl font-black tracking-wider text-[#F3DD9A]">{i.installId}</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[.03] p-5 text-sm leading-7">
            <p className="font-bold">1) ادفع وارفع الإيصال</p>
            <p className="text-white/70">افتح صفحة الاشتراك عند صاحب الخدمة، حوّل المبلغ، وارفع الإيصال، واكتب رقم نسختك أعلاه في الخانة المخصصة.</p>
            {link ? <a href={link} target="_blank" rel="noreferrer" className="gold-btn mt-3 block rounded-full py-2.5 text-center font-bold">افتح صفحة الدفع</a> : null}
            <p className="mt-5 font-bold">2) الصق كود التفعيل</p>
            <p className="text-white/70">بعد المراجعة هتلاقي الكود في صفحة الاشتراك عند صاحب الخدمة. الصقه هنا.</p>
            {activated ? (
              <p className="mt-3 rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">اتفعل اشتراكك. ارجع للشات.</p>
            ) : (
              <div className="mt-3 space-y-3">
                <textarea value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" rows={3} placeholder="activation code" className="w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-xs outline-none" />
                <button type="button" onClick={() => activate.run({ data: { code } })} disabled={code.trim().length < 20 || activate.pending} className="gold-btn w-full rounded-full py-3 font-bold disabled:opacity-50">{activate.pending ? '…' : 'فعّل'}</button>
                {activate.error ? <p role="alert" className="text-sm text-red-300">{String(activate.error)}</p> : null}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }
  const send = () => {
    if (!file) return
    const fd = new FormData()
    fd.set('file', file)
    fd.set('name', name || data.info.name)
    fd.set('phone', phone)
    fd.set('installId', installId)
    submit.run({ data: fd })
  }
  return (
    <div dir="rtl" className="min-h-screen bg-[#070A12] px-4 py-6 text-[#F5F2E8]">
      <div className="mx-auto max-w-md space-y-4">
        <Link to="/app" className="text-sm text-white/60">← رجوع للشات</Link>
        <div className="rounded-3xl border border-[#E8C86A]/30 bg-white/[.03] p-5 text-center">
          <p className="text-sm text-white/60">الاشتراك الشهري</p>
          <p className="mt-1 text-4xl font-black text-[#F3DD9A]">{price} ج</p>
          <p className="mt-1 text-sm text-white/60">لمدة 30 يوم من التفعيل</p>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[.03] p-5">
          <p className="font-bold">1) حوّل المبلغ</p>
          {payNumber ? (
            <>
              <p className="mt-2 text-sm text-white/70">حوّل {price} ج على الرقم:</p>
              <p dir="ltr" className="mt-2 select-all rounded-2xl bg-black/30 p-3 text-center text-2xl font-black tracking-wider text-[#F3DD9A]">{payNumber}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/60">رقم التحويل هيتحدد قريبا.</p>
          )}
          {data.info.lastCode ? (
            <div className="mt-4 rounded-2xl bg-emerald-500/15 p-3 text-xs text-emerald-200">
              <p className="font-bold">كود تفعيل نسختك (انسخه والصقه في نسختك):</p>
              <p dir="ltr" className="mt-1 select-all break-all rounded-xl bg-black/30 p-2 text-[11px]">{data.info.lastCode}</p>
            </div>
          ) : null}
          <p className="mt-5 font-bold">2) ارفع صورة إيصال التحويل</p>
          {sent || lastStatus === 'pending' ? (
            <p className="mt-3 rounded-2xl bg-emerald-500/15 p-3 text-sm text-emerald-300">وصلنا طلبك. هيتفعل اشتراكك بعد مراجعة الإيصال.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {lastStatus === 'rejected' ? <p className="text-sm text-red-300">الطلب السابق اترفض. ابعت إيصال صحيح.</p> : null}
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={data.info.name || 'اسمك'} className="w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-sm outline-none" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" dir="ltr" placeholder="رقم الواتساب (هنبعتلك عليه كود التفعيل) *" className="w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-sm outline-none" />
              <input value={installId} onChange={(e) => setInstallId(e.target.value)} dir="ltr" placeholder="رقم نسختك INS-… (لو بتفعّل نسخة على حسابك)" className="w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-sm outline-none" />
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setPreview(f ? URL.createObjectURL(f) : '') }} />
              <button type="button" onClick={() => fileRef.current?.click()} className="w-full rounded-2xl border border-dashed border-white/25 p-3 text-sm text-white/70">{file ? 'تغيير الصورة' : 'اختار صورة الإيصال'}</button>
              {preview ? <img src={preview} alt="الإيصال" className="mx-auto max-h-48 rounded-xl" /> : null}
              <button type="button" onClick={send} disabled={!file || phone.length < 8 || submit.pending} className="gold-btn w-full rounded-full py-3 font-bold disabled:opacity-50">{submit.pending ? 'جاري الإرسال…' : 'إرسال الإيصال'}</button>
              {submit.error ? <p role="alert" className="text-sm text-red-300">{String(submit.error)}</p> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
