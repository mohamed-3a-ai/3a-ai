import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { authClient } from '@/lib/auth-client'
import { useAction } from '@/lib/actions'
import { isValidLoginInput, loginToEmail } from '@/lib/phone-auth'

export const Route = createFileRoute('/signup')({
  component: Signup,
})

function Signup() {
  const [lang, setLang] = useState<'ar' | 'en'>('ar')
  const [name, setName] = useState('')
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [localError, setLocalError] = useState('')
  const { data: session, isPending: sessionPending } = authClient.useSession()
  useEffect(() => {
    setLang(document.documentElement.lang === 'en' ? 'en' : 'ar')
  }, [])

  const signup = useAction(
    () => {
      const email = loginToEmail(loginId)
      return authClient.signUp.email({ name: name.trim(), email, password })
    },
    {
      refresh: false,
      onSuccess: () => window.location.assign((new URLSearchParams(window.location.search).get('next') || '/app').replace(/^(?!\/[^/])/, '/app')),
    },
  )

  const switchAccount = useAction(authClient.signOut, {
    onSuccess: () => window.location.reload(),
  })

  const ar = lang === 'ar'
  const currentUser = session?.user as { email?: string; name?: string } | undefined
  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="min-h-screen bg-[#070A12] text-[#F5F2E8]">
      <header className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
        <div aria-label="3A AI" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8C86A]/60 bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-base font-black text-[#070A12] shadow-lg">3A</div>
        <p className="text-lg font-black">3A AI</p>
        <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} className="ms-auto rounded-full border border-white/15 px-3 py-1.5 text-xs font-bold">
          {ar ? 'EN' : 'عربي'}
        </button>
      </header>
      <main className="mx-auto max-w-md px-4 pb-16 pt-6">
        {!sessionPending && currentUser ? (
          <div className="mb-5 rounded-3xl border border-[#E8C86A]/30 bg-[#E8C86A]/5 p-5">
            <p className="text-sm font-bold text-[#F3DD9A]">{ar ? 'لديك حساب مسجل دخول بالفعل' : 'You are already signed in'}</p>
            <p className="mt-1 truncate text-sm text-white/70" dir="ltr">{currentUser.email ?? ''}</p>
            <div className="mt-3 flex gap-2">
              <Link to="/app" className="gold-btn flex-1 rounded-full px-4 py-2.5 text-center text-sm font-black">
                {ar ? 'متابعة إلى الشات' : 'Continue to chat'}
              </Link>
              <button type="button" onClick={() => switchAccount.run()} className="flex-1 rounded-full border border-white/15 px-4 py-2.5 text-sm font-bold disabled:opacity-60">
                {switchAccount.pending ? (ar ? 'جارٍ الخروج…' : 'Signing out…') : ar ? 'تبديل الحساب' : 'Switch account'}
              </button>
            </div>
          </div>
        ) : null}
        <h1 className="text-3xl font-black">{ar ? 'أنشئ حسابك المجاني' : 'Create your free account'}</h1>
        <p className="mt-2 text-sm text-white/60">
          {ar ? 'سجّل برقم هاتفك واحصل على يوم تجربة كاملة للشات — أول حساب مسجل يصبح حساب المالك تلقائيا.' : 'Register with your phone and get one full free trial day — the first registered account becomes the owner automatically.'}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setLocalError('')
            if (name.trim().length < 2) {
              setLocalError(ar ? 'اكتب اسمك (حرفان على الأقل).' : 'Enter your name (2+ characters).')
              return
            }
            if (!isValidLoginInput(loginId)) {
              setLocalError(ar ? 'اكتب رقم هاتف مصري صحيح (مثال: 01xxxxxxxxx) أو بريدا صحيحا.' : 'Enter a valid Egyptian phone (e.g. 01xxxxxxxxx) or a valid email.')
              return
            }
            if (password.length < 8) {
              setLocalError(ar ? 'كلمة المرور 8 أحرف على الأقل.' : 'Password must be 8+ characters.')
              return
            }
            signup.run()
          }}
          className="mt-6 rounded-3xl border border-white/10 bg-white/[.03] p-6"
        >
          <fieldset disabled={!signup.ready} className="space-y-4 disabled:opacity-70">
            <label className="block text-sm font-bold">
              {ar ? 'الاسم' : 'Name'}
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#141B2E] px-3 py-2.5 text-white" autoComplete="name" />
            </label>
            <label className="block text-sm font-bold">
              {ar ? 'رقم الهاتف أو البريد الإلكتروني' : 'Phone number or email'}
              <input
                type="text"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#141B2E] px-3 py-2.5 text-white"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                autoComplete="username"
              />
            </label>
            <p className="-mt-2 text-xs text-white/45">
              {ar ? 'لو كتبت رقم هاتف نحوله تلقائيا لحساب خاص بك بنفس الرقم.' : 'If you enter a phone, we convert it automatically to your private account.'}
            </p>
            <label className="block text-sm font-bold">
              {ar ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (8+ characters)'}
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-[#141B2E] px-3 py-2.5 text-white" dir="ltr" autoComplete="new-password" />
            </label>
            {localError ? (
              <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">
                {localError}
              </p>
            ) : null}
            {signup.error ? (
              <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
                {signup.error}
              </p>
            ) : null}
            <button type="submit" className="gold-btn w-full rounded-full px-6 py-3 font-black disabled:opacity-60">
              {signup.pending ? (ar ? 'جارٍ إنشاء الحساب…' : 'Creating…') : ar ? 'إنشاء الحساب وبدء التجربة' : 'Create account & start trial'}
            </button>
          </fieldset>
        </form>
        <p className="mt-4 text-center text-sm text-white/60">
          {ar ? 'لديك حساب؟' : 'Have an account?'}{' '}
          <Link to="/login" className="font-bold text-[#F3DD9A] underline">
            {ar ? 'دخول' : 'Sign in'}
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-white/60">
          <Link to="/" className="underline">
            {ar ? 'عودة للرئيسية' : 'Back home'}
          </Link>
        </p>
      </main>
    </div>
  )
}
