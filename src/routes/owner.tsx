import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Crown, Users, FlaskConical, CreditCard, MessageSquare, Mail, LogOut } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { useAction } from '@/lib/actions'
import { ownerStats, setUserPlan } from '@/server/owner'
import { ownerPayments, decidePayment, saveSettings } from '@/server/payments'

function OwnerLogo() {
  return (
    <div aria-label="3A AI" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8C86A]/60 bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-sm font-black text-[#070A12]">3A</div>
  )
}

export const Route = createFileRoute('/owner')({
  loader: async () => {
    try {
      const stats = await ownerStats()
      const pay = await ownerPayments()
      return { ok: true as const, stats, pay }
    } catch {
      return { ok: false as const }
    }
  },
  component: OwnerPage,
})

function waLink(phone: string, code: string) {
  let d = phone.replace(/[^0-9]/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  else if (d.startsWith('0')) d = '20' + d.slice(1)
  const text = code ? `تم تفعيل اشتراكك 30 يوم. كود التفعيل لنسختك:\n${code}` : 'تم تفعيل اشتراكك 30 يوم. اتفضل ارجع للشات.'
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`
}

function OwnerPage() {
  const data = Route.useLoaderData()
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const setPlan = useAction((args: { userId: string; plan: 'trial' | 'monthly' | 'blocked' }) =>
    setUserPlan({ data: args }),
    {
      onSuccess: () => setPendingKey(null),
      onError: () => setPendingKey(null),
    },
  )

  const [price, setPrice] = useState(data.ok ? data.pay.settings.price : '700')
  const [payNumber, setPayNumber] = useState(data.ok ? data.pay.settings.payNumber : '')
  const [saved, setSaved] = useState(false)
  const saveSet = useAction(saveSettings, { onSuccess: () => setSaved(true) })
  const [decKey, setDecKey] = useState<string | null>(null)
  const decide = useAction((args: { id: string; action: 'activate' | 'reject' }) => decidePayment({ data: args }), { onSuccess: () => setDecKey(null), onError: () => setDecKey(null) })

  const logout = useAction(authClient.signOut, {
    onSuccess: () => window.location.assign('/'),
  })

  if (!data.ok) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-[#070A12] p-6 text-center text-white">
        <div>
          <Crown className="mx-auto h-10 w-10 text-[#E8C86A]" />
          <h1 className="mt-3 text-2xl font-black">جزء المالك الخاص</h1>
          <p className="mt-2 text-white/60">هذه الصفحة للمالك فقط. سجّل الدخول بحساب المالك — </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/login" className="gold-btn rounded-full px-5 py-2.5 font-bold">دخول المالك</Link>
            <Link to="/" className="rounded-full border border-white/15 px-5 py-2.5">الرئيسية</Link>
          </div>
        </div>
      </div>
    )
  }

  const s = data.stats
  const cards = [
    { icon: Users, label: 'إجمالي المشتركين', value: s.totalUsers },
    { icon: FlaskConical, label: 'تجارب مجانية الآن', value: s.trials },
    { icon: CreditCard, label: 'اشتراكات شهرية', value: s.monthly },
    { icon: Mail, label: 'طلبات اطلب مشروعك', value: s.leads },
    { icon: MessageSquare, label: 'رسائل الشات', value: s.messages },
  ]

  const pendingCount = data.pay.requests.filter((r) => r.status === 'pending').length
  return (
    <div dir="rtl" className="min-h-screen bg-[#070A12] text-[#F5F2E8]">
      <header className="sticky top-0 z-10 border-b border-[#E8C86A]/25 bg-[#070A12]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <OwnerLogo />
          <div>
            <p className="flex items-center gap-1.5 font-black"><Crown className="h-4 w-4 text-[#E8C86A]" /> لوحة المالك — 3A AI</p>
            <p className="text-[11px] text-white/50">صلاحية كاملة • شات بلا حدود • بدون انتهاء</p>
          </div>
          <div className="ms-auto flex gap-2 text-sm">
            <Link to="/app" className="rounded-full border border-white/15 px-4 py-2 font-bold">شاتي كمالك</Link>
            <Link to="/" className="gold-btn rounded-full px-4 py-2 font-bold">الموقع</Link>
            <button type="button" onClick={() => logout.run()} disabled={logout.pending} className="flex items-center gap-1 rounded-full border border-white/15 px-4 py-2 font-bold disabled:opacity-60"><LogOut className="h-4 w-4" />{logout.pending ? 'جاري الخروج...' : 'خروج'}</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        {pendingCount > 0 ? (
          <a href="#payments" className="block rounded-2xl border-2 border-[#E8C86A] bg-[#E8C86A]/15 p-4 text-center font-black text-[#F3DD9A]">
            🔔 عندك {pendingCount} {pendingCount === 1 ? 'طلب دفع جديد' : 'طلبات دفع جديدة'} مستنية المراجعة — دوس هنا
          </a>
        ) : null}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {cards.map((c) => (
            <div key={c.label} className="rounded-3xl border border-white/10 bg-white/[.03] p-4 text-center">
              <c.icon className="mx-auto h-6 w-6 text-[#E8C86A]" />
              <p className="mt-2 text-3xl font-black">{c.value}</p>
              <p className="mt-1 text-xs text-white/55">{c.label}</p>
            </div>
          ))}
        </section>

        <section className="rounded-3xl border border-[#E8C86A]/25 bg-white/[.02] p-5">
          <h2 className="text-lg font-black">إعدادات الدفع</h2>
          <p className="mt-1 text-xs text-white/50">السعر والرقم اللي بيظهروا للعميل في صفحة الاشتراك.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-white/60">السعر الشهري (ج)<input value={price} onChange={(e) => { setPrice(e.target.value); setSaved(false) }} inputMode="numeric" dir="ltr" className="mt-1 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-base text-white outline-none" /></label>
            <label className="text-xs text-white/60">رقم التحويل<input value={payNumber} onChange={(e) => { setPayNumber(e.target.value); setSaved(false) }} inputMode="tel" dir="ltr" className="mt-1 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-base text-white outline-none" /></label>
          </div>
          <button type="button" onClick={() => saveSet.run({ data: { price, payNumber } })} disabled={saveSet.pending} className="gold-btn mt-3 rounded-full px-5 py-2 text-sm font-bold disabled:opacity-60">{saveSet.pending ? '…' : saved ? 'تم الحفظ ✓' : 'حفظ'}</button>
          {saveSet.error ? <p role="alert" className="mt-2 text-sm text-red-300">{String(saveSet.error)}</p> : null}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[.02] p-5">
          <h2 id="payments" className="flex items-center gap-2 text-lg font-black">طلبات الدفع{pendingCount > 0 ? <span className="rounded-full bg-red-500 px-2.5 py-0.5 text-sm text-white">{pendingCount}</span> : null}</h2>
          <div className="mt-4 space-y-3">
            {data.pay.requests.map((r) => (
              <div key={r.id} className={r.status === 'pending' ? 'rounded-2xl border-2 border-[#E8C86A] bg-[#E8C86A]/10 p-3 text-sm' : 'rounded-2xl border border-white/10 p-3 text-sm'}>
                <div className="flex items-start gap-3">
                  <a href={r.receiptUrl} target="_blank" rel="noreferrer"><img src={r.receiptUrl} alt="إيصال" className="h-20 w-20 rounded-xl object-cover" /></a>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{r.name || '—'}</p>
                    <p className="text-xs text-white/60" dir="ltr">واتساب: {r.phone}</p>
                    <p className="text-xs text-white/40" dir="ltr">{r.createdAt.slice(0, 16).replace('T', ' ')}</p>
                    {r.status === 'done' && r.phone ? <a href={waLink(r.phone, r.licenseCode)} target="_blank" rel="noreferrer" className="mt-1 inline-block rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">ابعت الكود واتساب</a> : null}
                    {r.installId ? <p className="text-xs text-[#F3DD9A]" dir="ltr">نسخة عميل: {r.installId}{r.status === 'done' ? ' — الكود اتولّد وظاهر للعميل' : ''}</p> : null}
                    <p className="mt-1 text-xs">{r.status === 'pending' ? '🆕 جديد — قيد المراجعة' : r.status === 'done' ? 'تم التفعيل' : 'مرفوض'}</p>
                  </div>
                </div>
                {r.status === 'pending' ? (
                  <div className="mt-3 flex gap-2 text-xs font-bold">
                    <button type="button" disabled={decide.pending && decKey === r.id} onClick={() => { setDecKey(r.id); decide.run({ id: r.id, action: 'activate' }) }} className="flex-1 rounded-full bg-emerald-500/20 py-2 text-emerald-300 disabled:opacity-60">{decide.pending && decKey === r.id ? '…' : 'تفعيل شهر (30 يوم)'}</button>
                    <button type="button" disabled={decide.pending && decKey === r.id} onClick={() => { setDecKey(r.id); decide.run({ id: r.id, action: 'reject' }) }} className="rounded-full bg-red-500/15 px-4 py-2 text-red-300 disabled:opacity-60">رفض</button>
                  </div>
                ) : null}
              </div>
            ))}
            {data.pay.requests.length === 0 ? <p className="text-sm text-white/50">مفيش طلبات دفع لسه.</p> : null}
          </div>
          {decide.error ? <p role="alert" className="mt-2 text-sm text-red-300">{String(decide.error)}</p> : null}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[.02] p-5">
          <h2 className="text-lg font-black">كل الحسابات ({s.recentUsers.length}) — مجاني ومدفوع</h2>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو رقم الموبايل" className="mt-3 w-full rounded-2xl border border-white/15 bg-black/20 p-3 text-sm outline-none" />
          <p className="mt-1 text-xs text-white/50">ابحث عن العميل بالاسم أو الرقم واضغط الزرار الشهري لتفعيل 30 يوم (ولو عنده نسخة مربوطة بيتولّد كود التفعيل لها). المجانيين كمان ظاهرين — حسابك كمالك يبقى بلا حدود دائما.</p>
          <div className="mt-4 space-y-2">
            {s.recentUsers.filter((u) => !q.trim() || `${u.name} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 60).map((u) => (
              <div key={u.userId} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{u.name || u.email}</p>
                  <p className="truncate text-xs text-white/50" dir="ltr">{u.email} • {u.plan}{u.isOwner ? ' • مالك' : ''}{u.plan === 'monthly' && u.planExpiresAt ? ` • لحد ${u.planExpiresAt.slice(0, 10)}` : ''}{u.installId ? ` • نسخة ${u.installId}` : ''}{u.whatsapp ? ` • واتساب ${u.whatsapp}` : ''}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                  {u.whatsapp ? <a href={waLink(u.whatsapp, u.lastCode)} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-600 px-3 py-1.5 text-white">واتساب</a> : null}
                  <button type="button" disabled={setPlan.pending && pendingKey === `${u.userId}:monthly`} onClick={() => { setPendingKey(`${u.userId}:monthly`); setPlan.run({ userId: u.userId, plan: 'monthly' }) }} className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-emerald-300 disabled:opacity-60">{setPlan.pending && pendingKey === `${u.userId}:monthly` ? '…' : 'شهري'}</button>
                  <button type="button" disabled={setPlan.pending && pendingKey === `${u.userId}:trial`} onClick={() => { setPendingKey(`${u.userId}:trial`); setPlan.run({ userId: u.userId, plan: 'trial' }) }} className="rounded-full bg-white/10 px-3 py-1.5 disabled:opacity-60">{setPlan.pending && pendingKey === `${u.userId}:trial` ? '…' : 'تجربة'}</button>
                  <button type="button" disabled={setPlan.pending && pendingKey === `${u.userId}:blocked`} onClick={() => { setPendingKey(`${u.userId}:blocked`); setPlan.run({ userId: u.userId, plan: 'blocked' }) }} className="rounded-full bg-red-500/15 px-3 py-1.5 text-red-300 disabled:opacity-60">{setPlan.pending && pendingKey === `${u.userId}:blocked` ? '…' : 'حظر'}</button>
                </div>
              </div>
            ))}
            {s.recentUsers.length === 0 ? <p className="text-sm text-white/50">لا يوجد مشتركون بعد.</p> : null}
          </div>
          {setPlan.error ? <p role="alert" className="mt-2 text-sm text-red-300">{setPlan.error}</p> : null}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[.02] p-5">
          <h2 className="text-lg font-black">طلبات اطلب مشروعك (20 الأحدث)</h2>
          <div className="mt-4 space-y-2">
            {s.recentLeads.map((l) => (
              <div key={l.id} className="rounded-2xl border border-white/10 p-3 text-sm">
                <p className="font-bold">{l.name} <span className="font-normal text-white/50" dir="ltr">{l.phone}</span></p>
                <p className="mt-1 text-white/65" style={{ overflowWrap: 'anywhere' }}>{l.kind} — {l.message}</p>
              </div>
            ))}
            {s.recentLeads.length === 0 ? <p className="text-sm text-white/50">لا توجد طلبات بعد.</p> : null}
          </div>
        </section>
      </main>
    </div>
  )
}
