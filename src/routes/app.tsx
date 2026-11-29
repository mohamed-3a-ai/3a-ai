import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  MessageSquare,
  Crown,
  LogOut,
  Menu,
  X,
  Plus,
  History,
  ChevronRight,
  Mic,
  Square,
  ImagePlus,
  Volume2,
  Download,
  Copy,
  Check,
  Globe,
  Sparkles,
  Search,
  Palette,
  Code2,
} from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { useAction } from '@/lib/actions'
import {
  getMyMembership,
  listMyMessages,
  listMySessions,
  sendChatMessage,
  startFreshChat,
  openArchivedSession,
  openNewSession,
  uploadChatImage,
} from '@/server/membership'

type Msg = { id: string; role: string; content: string; imageUrl?: string | null; sources?: { title: string; url: string }[] }
type HistItem = { id: string; title: string; updatedAt: string; status?: string; messageCount?: number }

const SUGGEST_AR = [
  'اكتبلي كود موقع مطعم كامل',
  'اكتبلي برومبت صورة إعلان فخمة لبرجر',
  'اكتب لي بوست تسويقي لمنتجي',
  'ترجم للانجليزية: النجاح يحتاج صبر',
  'جهّز لي مسودة دراسة جدوى لمشروعي',
  'نظم لي جدول مواعيد الأسبوع',
]
const SUGGEST_EN = [
  'Write the code for a full restaurant site',
  'Write me a prompt for a luxury burger ad image',
  'Write a marketing post for my product',
  'Draft a feasibility study for my project',
  'Plan my weekly appointments',
  'Build a landing page for my store',
]

export function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const out: React.ReactNode[] = []
  const isRow = (t: string) => t.startsWith('|') && t.split('|').length > 2
  const isSep = (t: string) => /^\|?[\s:|-]+\|?$/.test(t) && t.includes('-')
  const cells = (t: string) => t.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i]!
    const t = ln.trim()
    if (!t) continue
    // table -> one small card per row (tables break on phones)
    if (isRow(t)) {
      const rows: string[][] = []
      while (i < lines.length && isRow(lines[i]!.trim())) {
        const tt = lines[i]!.trim()
        if (!isSep(tt)) rows.push(cells(tt))
        i++
      }
      i--
      const head = rows[0] ?? []
      const body = rows.slice(1)
      if (body.length === 0) {
        out.push(<p key={i} className="min-w-0"><BoldSpan s={head.join(' · ')} /></p>)
      } else {
        out.push(
          <div key={i} className="space-y-1.5">
            {body.map((r, ri) => (
              <div key={ri} className="min-w-0 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                {r.map((c, ci) =>
                  ci === 0 ? (
                    <p key={ci} className="font-black text-[#F3DD9A]"><BoldSpan s={c} /></p>
                  ) : (
                    <p key={ci} className="text-[13px]"><span className="text-white/50">{head[ci] ? head[ci] + ': ' : ''}</span><BoldSpan s={c} /></p>
                  ),
                )}
              </div>
            ))}
          </div>,
        )
      }
      continue
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      out.push(<hr key={i} className="border-white/10" />)
      continue
    }
    if (/^#{1,6}\s/.test(t)) {
      out.push(<p key={i} className="pt-1 font-black text-[#F3DD9A]"><BoldSpan s={t.replace(/^#{1,6}\s/, '')} /></p>)
      continue
    }
    if (/^[-*•]\s+/.test(t)) {
      out.push(<p key={i} className="flex items-start gap-2"><span className="shrink-0 text-[#E8C86A]">•</span><span className="min-w-0 flex-1"><BoldSpan s={t.replace(/^[-*•]\s+/, '')} /></span></p>)
      continue
    }
    const num = /^(\d+)[).]\s+/.exec(t)
    if (num) {
      out.push(<p key={i} className="flex items-start gap-2"><span className="shrink-0 font-black text-[#E8C86A]">{num[1]}.</span><span className="min-w-0 flex-1"><BoldSpan s={t.replace(/^\d+[).]\s+/, '')} /></span></p>)
      continue
    }
    out.push(<p key={i} className="min-w-0"><BoldSpan s={t} /></p>)
  }
  return <div className="space-y-2 break-words">{out}</div>
}
function BoldSpan({ s }: { s: string }) {
  const parts = s.split(/\*\*(.+?)\*\*/g)
  if (parts.length === 1) return <>{s}</>
  return <>{parts.map((p, i) => (i % 2 === 1 ? <strong key={i} className="font-black text-white">{p}</strong> : <span key={i}>{p}</span>))}</>
}

export const Route = createFileRoute('/app')({
  loader: async () => {
    try {
      const [member, messages, history] = await Promise.all([
        getMyMembership(),
        listMyMessages().catch(() => [] as Msg[]),
        listMySessions().catch(() => [] as HistItem[]),
      ])
      return { signedIn: true as const, member, messages, history }
    } catch {
      return { signedIn: false as const }
    }
  },
  component: SubscriberApp,
})

function extractHtmlBlock(text: string): string | null {
  const m = text.match(/```html\s*([\s\S]*?)```/i)
  if (m && m[1] && m[1].trim().length > 50) return m[1].trim()
  // fallback: raw doctype without fence
  if (text.includes('<!DOCTYPE html') && text.length > 200) {
    const start = text.indexOf('<!DOCTYPE html')
    return text.slice(start).slice(0, 60000)
  }
  return null
}

function SubscriberApp() {
  const data = Route.useLoaderData()
  const [input, setInput] = useState('')
  const [lang, setLang] = useState<'ar' | 'en'>('ar')
  const { data: clientSession, isPending: clientPending } = authClient.useSession()
  const router = useRouter()

  const [msgs, setMsgs] = useState<Msg[]>(data.signedIn ? (data.messages ?? []) : [])
  const [history, setHistory] = useState<HistItem[]>(data.signedIn ? (data.history ?? []) : [])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [viewing, setViewing] = useState<HistItem | null>(null)
  const [archivedMsgs, setArchivedMsgs] = useState<Msg[]>([])
  const [drawer, setDrawer] = useState(false)
  const [freshReady, setFreshReady] = useState(false)
  const [loadingArchive, setLoadingArchive] = useState(false)
  const freshStarted = useRef(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // image + voice states
  const [pendingImage, setPendingImage] = useState<string>('')
  const [pendingFile, setPendingFile] = useState<{ name: string; text: string } | null>(null)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const dataRef = useRef<HTMLInputElement>(null)
  const [previewLocal, setPreviewLocal] = useState<string>('')
  const [uploading, setUploading] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [recSecs, setRecSecs] = useState(0)
  const [transcribing, setTranscribing] = useState(false)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [sendPending, setSendPending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [streaming, setStreaming] = useState(false)
  const send = {
    pending: sendPending,
    error: sendError,
    ready: mounted && freshReady,
    run: async ({ data: payload }: { data: { message: string; lang: string; sessionId?: string; imageUrl?: string; fileText?: string; fileName?: string } }) => {
      setSendPending(true)
      setSendError(null)
      const id = `a-${Date.now()}`
      let acc = ''
      let got = false
      let failed = false
      try {
        const res = await fetch('/api/chat-stream', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(payload) })
        if (!res.body) throw new Error('no stream')
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          const lines = buf.split('\n')
          buf = lines.pop() ?? ''
          for (const line of lines) {
            if (!line.trim()) continue
            let ev: any
            try { ev = JSON.parse(line) } catch { continue }
            if (ev.t === 'meta' && ev.sessionId) setCurrentSessionId(ev.sessionId)
            else if (ev.t === 'delta') {
              acc += ev.v
              if (!got) {
                got = true
                setStreaming(true)
                setMsgs((prev) => [...prev, { id, role: 'assistant', content: acc }])
              } else {
                const snap = acc
                setMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, content: snap } : m)))
              }
            } else if (ev.t === 'done') {
              if (ev.sessionId) setCurrentSessionId(ev.sessionId)
              if (ev.kind === 'image' || (!got && ev.reply)) {
                setMsgs((prev) => [...prev, { id, role: 'assistant', content: String(ev.reply ?? ''), imageUrl: ev.generatedImage ?? null, sources: ev.sources ?? [] }])
              } else if (got && ev.siteId) {
                setMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, content: `${m.content}\n\n[[SITE:${ev.siteId}]]`, sources: ev.sources ?? [] } : m)))
              } else if (got && ev.sources?.length) {
                setMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, sources: ev.sources } : m)))
              }
            } else if (ev.t === 'error') {
              failed = true
              setSendError(String(ev.v || 'error'))
            }
          }
        }
      } catch (e) {
        failed = true
        setSendError(e instanceof Error ? e.message : 'error')
      } finally {
        if (!failed) {
          setInput('')
          setPendingImage('')
          setPreviewLocal('')
        }
        setStreaming(false)
        setSendPending(false)
        router.invalidate()
      }
    },
  }
  const logout = useAction(authClient.signOut, {
    onSuccess: () => window.location.assign('/'),
  })
  const uploader = useAction(uploadChatImage, {
    onSuccess: (r: any) => {
      setUploading(false)
      if (r?.url) setPendingImage(String(r.url))
    },
    onError: () => setUploading(false),
  })
  const pendingArchive = useRef<HistItem | null>(null)
  const freshChat = useAction(startFreshChat, {
    onSuccess: (r: { sessionId: string; history: HistItem[] }) => {
      setCurrentSessionId(r.sessionId)
      setHistory(r.history ?? [])
      setMsgs([])
      setViewing(null)
      setArchivedMsgs([])
      setFreshReady(true)
    },
    onError: () => setFreshReady(true),
  })
  const newChat = useAction(openNewSession, {
    onSuccess: (r: { sessionId: string }) => {
      setCurrentSessionId(r.sessionId)
      setMsgs([])
      setViewing(null)
      setArchivedMsgs([])
      setDrawer(false)
    },
  })
  const archiveOpen = useAction(openArchivedSession, {
    onSuccess: (r: { messages: Msg[] }) => {
      if (pendingArchive.current) setViewing(pendingArchive.current)
      setArchivedMsgs(r.messages as Msg[])
      setDrawer(false)
      setLoadingArchive(false)
    },
    onError: () => setLoadingArchive(false),
  })
  const retried = useRef(false)
  useEffect(() => {
    if (!data.signedIn && !clientPending && clientSession?.user && !retried.current) {
      retried.current = true
      router.invalidate()
    }
  }, [data.signedIn, clientPending, clientSession, router])

  // fresh chat on every open — like Gemini: archive old, start clean
  useEffect(() => {
    if (!data.signedIn || freshStarted.current) return
    freshStarted.current = true
    freshChat.run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.signedIn])

  // refresh history list after invalidations (counts/titles)
  useEffect(() => {
    if (data.signedIn && data.history) setHistory(data.history)
  }, [data])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: send.pending ? 'auto' : 'smooth', block: 'end' })
  }, [msgs, archivedMsgs, send.pending, viewing])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
      streamRef.current?.getTracks().forEach((t) => t.stop())
      if (audioRef.current) audioRef.current.pause()
      if (previewLocal.startsWith('blob:')) URL.revokeObjectURL(previewLocal)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!data.signedIn) {
    if (clientPending) {
      return (
        <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex min-h-screen items-center justify-center bg-[#070A12] p-6 text-center text-white">
          <div>
            <div aria-label="3A AI" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-xl font-black text-[#070A12]">3A</div>
            <p className="mt-4 text-white/60">{lang === 'ar' ? 'جاري فتح الشات…' : 'Opening your chat…'}</p>
          </div>
        </div>
      )
    }
    if (clientSession?.user) {
      return (
        <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex min-h-screen items-center justify-center bg-[#070A12] p-6 text-center text-white">
          <div>
            <div aria-label="3A AI" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-xl font-black text-[#070A12]">3A</div>
            <p className="mt-4 text-white/60">{lang === 'ar' ? 'تم تسجيل الدخول — جاري فتح الشات تلقائيا…' : 'Signed in — opening your chat automatically…'}</p>
            <button type="button" onClick={() => window.location.reload()} className="gold-btn mt-4 rounded-full px-5 py-2.5 font-bold">
              {lang === 'ar' ? 'فتح الآن' : 'Open now'}
            </button>
          </div>
        </div>
      )
    }
    return (
      <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex min-h-screen items-center justify-center bg-[#070A12] p-6 text-center text-white">
        <div>
          <h1 className="text-2xl font-black">3A AI</h1>
          <p className="mt-2 text-white/60">{lang === 'ar' ? 'سجّل الدخول أولا لفتح الشات والتجربة اليومية.' : 'Please sign in to open your chat trial.'}</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/login" className="gold-btn rounded-full px-5 py-2.5 font-bold">
              {lang === 'ar' ? 'دخول' : 'Sign in'}
            </Link>
            <Link to="/signup" className="rounded-full border border-white/15 px-5 py-2.5 font-bold">
              {lang === 'ar' ? 'حساب جديد' : 'Sign up'}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const { member } = data
  const ar = lang === 'ar'
  const lifetime = member.plan === 'lifetime'
  const trialLabel = lifetime
    ? ar
      ? 'اشتراك دائم • بلا حدود'
      : 'Lifetime • unlimited'
    : member.isOwner
    ? ar
      ? 'حساب المالك — بلا حدود وبدون انتهاء'
      : 'Owner account — unlimited, never expires'
    : member.phase === 'trial'
      ? ar
        ? `تجربة مجانية — متبقٍ ${member.trialHoursLeft} ساعة • ${member.messagesLeft} رسالة`
        : `Free trial — ${member.trialHoursLeft}h left • ${member.messagesLeft} messages`
      : member.phase === 'subscribed'
        ? ar
          ? `اشتراك شهري • ${member.messagesLeft} رسالة`
          : `Monthly plan — ${member.messagesLeft} messages left this month`
        : ar
          ? 'انتهت التجربة — اطلب الاشتراك الشهري للمتابعة'
          : 'Trial ended — get the monthly plan to continue'

  const shownMsgs = viewing ? archivedMsgs : msgs
  const quickPrompts = ar ? SUGGEST_AR : SUGGEST_EN
  const handleQuick = (q: string) => {
    if (viewing || send.pending) return
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', content: q }
    setMsgs((prev) => [...prev, userMsg])
    setInput('')
    send.run({ data: { message: q, lang, sessionId: currentSessionId ?? undefined } })
  }

  const handleNewChat = () => {
    setMsgs([])
    setViewing(null)
    setArchivedMsgs([])
    setDrawer(false)
    newChat.run()
  }

  const handleOpenArchive = (item: HistItem) => {
    pendingArchive.current = item
    setLoadingArchive(true)
    setDrawer(false)
    archiveOpen.run({ data: { sessionId: item.id } })
  }

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (viewing) return
    const v = input.trim()
    if ((!v && !pendingImage && !pendingFile) || send.pending) return
    const fileMark = pendingFile ? `\n\n[[FILE:${pendingFile.name}]]` : ''
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', content: (v || (pendingFile ? (ar ? 'حلّل الملف' : 'Analyze the file') : ar ? 'صورة مرفقة' : 'Attached image')) + fileMark, imageUrl: pendingImage || undefined }
    setMsgs((prev) => [...prev, userMsg])
    send.run({ data: { message: v, lang, sessionId: currentSessionId ?? undefined, imageUrl: pendingImage || undefined, fileText: pendingFile?.text, fileName: pendingFile?.name } })
    setPendingFile(null)
  }

  const handleDataPick = async (f: File | undefined) => {
    if (!f || f.size > 400 * 1024) return
    const text = await f.text()
    setPendingFile({ name: f.name, text: text.slice(0, 20000) })
  }

  const speak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (speakingId === id) { window.speechSynthesis.cancel(); setSpeakingId(null); return }
    window.speechSynthesis.cancel()
    const clean = text.replace(/```[\s\S]*?```/g, '').replace(/\[\[[^\]]*\]\]/g, '').replace(/[*#_`>]/g, '').slice(0, 3000)
    const u = new SpeechSynthesisUtterance(clean)
    u.lang = /[\u0600-\u06FF]/.test(clean) ? 'ar-EG' : 'en-US'
    u.onend = () => setSpeakingId(null)
    u.onerror = () => setSpeakingId(null)
    setSpeakingId(id)
    window.speechSynthesis.speak(u)
  }

  const handleImagePick = async (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return
    if (f.size > 5 * 1024 * 1024) return
    const local = URL.createObjectURL(f)
    setPreviewLocal(local)
    setUploading(true)
    const fd = new FormData()
    fd.set('file', f)
    uploader.run({ data: fd })
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      let mime = ''
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mime = 'audio/webm;codecs=opus'
        else if (MediaRecorder.isTypeSupported('audio/mp4')) mime = 'audio/mp4'
      }
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      recRef.current = rec
      chunksRef.current = []
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      rec.onstop = async () => {
        const type = rec.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type })
        stream.getTracks().forEach((t) => t.stop())
        if (timerRef.current) window.clearInterval(timerRef.current)
        setRecording(false)
        if (blob.size < 1000) return
        setTranscribing(true)
        try {
          const fd = new FormData()
          fd.set('file', blob, type.includes('mp4') ? 'voice.m4a' : 'voice.webm')
          const res = await fetch('/api/voice/transcribe', { method: 'POST', body: fd })
          const j = (await res.json()) as { text?: string; error?: string }
          if (!res.ok) throw new Error(j.error || 'transcribe failed')
          const t = (j.text || '').trim()
          if (t) setInput((prev) => (prev ? `${prev} ${t}` : t))
        } catch {
          // keep input as is
        } finally {
          setTranscribing(false)
        }
      }
      rec.start(250)
      setRecording(true)
      setRecSecs(0)
      timerRef.current = window.setInterval(() => {
        setRecSecs((s) => {
          if (s >= 59) {
            try {
              rec.stop()
            } catch { /* noop */ }
            return s
          }
          return s + 1
        })
      }, 1000)
      setTimeout(() => {
        try {
          if (rec.state !== 'inactive') rec.stop()
        } catch { /* noop */ }
      }, 60000)
    } catch {
      fileRef.current?.click()
    }
  }

  const stopRecording = () => {
    try {
      recRef.current?.stop()
    } catch { /* noop */ }
  }

  const playSpeech = async (id: string, text: string) => {
    if (playingId === id) {
      audioRef.current?.pause()
      setPlayingId(null)
      return
    }
    try {
      setPlayingId(id)
      const clean = text.replace(/```[\s\S]*?```/g, ' ').slice(0, 900).trim() || text.slice(0, 900)
      const res = await fetch('/api/voice/speech', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: clean, language: ar ? 'ar' : 'en' }),
      })
      if (!res.ok) throw new Error('speech failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      if (audioRef.current) audioRef.current.pause()
      const a = new Audio(url)
      audioRef.current = a
      a.onended = () => {
        setPlayingId(null)
        URL.revokeObjectURL(url)
      }
      await a.play()
    } catch {
      setPlayingId(null)
    }
  }

  const downloadHtml = (html: string, idx: number) => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `3a-site-${idx + 1}.html`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  const copyHtml = async (id: string, html: string) => {
    try {
      await navigator.clipboard.writeText(html)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch { /* noop */ }
  }

  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="min-h-screen bg-[#070A12] text-[#F5F2E8]">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-[#070A12]/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-1.5 px-2 py-2.5 sm:gap-2 sm:px-4 sm:py-3">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="shrink-0 rounded-full border border-white/15 p-2 text-white/80"
            aria-label={ar ? 'السجل' : 'History'}
          >
            <Menu className="h-4 w-4" />
          </button>
          <div aria-label="3A AI" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8C86A]/60 bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-sm font-black text-[#070A12] shadow">3A</div>
          <div className="min-w-0 flex-1">
            <p className="whitespace-nowrap font-black leading-tight">3A AI</p>
            <Link to="/subscribe" className="line-clamp-2 text-[10px] leading-tight text-white/50 underline decoration-dotted">{trialLabel}{member.phase === 'expired' ? (ar ? ' — اشترك' : ' — subscribe') : ''}</Link>
          </div>
          {member.phase !== 'owner' && !lifetime ? (
            <Link to="/subscribe" className="gold-btn shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-black">{member.phase === 'subscribed' ? (ar ? 'جدّد' : 'Renew') : ar ? 'اشترك' : 'Subscribe'}</Link>
          ) : null}
          <button type="button" onClick={handleNewChat} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#E8C86A]/40 px-2.5 py-1.5 text-xs font-bold text-[#F3DD9A]" aria-label={ar ? 'محادثة جديدة' : 'New chat'} title={ar ? 'محادثة جديدة' : 'New chat'}>
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden min-[420px]:inline">{ar ? 'جديد' : 'New'}</span>
          </button>
          <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/15 px-2.5 py-1.5 text-xs font-bold">
            <Globe className="h-3.5 w-3.5" />
            {ar ? 'EN' : 'عربي'}
          </button>
          {member.isOwner ? (
            <Link to="/owner" className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#E8C86A]/15 px-2.5 py-1.5 text-xs font-bold text-[#F3DD9A]" aria-label={ar ? 'المالك' : 'Owner'}>
              <Crown className="h-3.5 w-3.5" />
              <span className="hidden min-[420px]:inline">{ar ? 'المالك' : 'Owner'}</span>
            </Link>
          ) : null}
          <button type="button" onClick={() => logout.run()} className="shrink-0 rounded-full border border-white/15 p-2" aria-label="logout">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* history drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-30" role="dialog" aria-label={ar ? 'سجل المحادثات' : 'Chat history'}>
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className={`absolute inset-y-0 ${ar ? 'right-0' : 'left-0'} flex w-[85%] max-w-xs flex-col bg-[#0B1120] shadow-2xl`}>
            <div className="flex items-center gap-2 border-b border-white/10 p-4">
              <History className="h-4 w-4 text-[#E8C86A]" />
              <p className="font-black">{ar ? 'سجل المحادثات' : 'History'}</p>
              <button type="button" onClick={() => setDrawer(false)} className="ms-auto rounded-full border border-white/15 p-1.5" aria-label="close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3">
              <button type="button" onClick={handleNewChat} className="gold-btn flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-black">
                <Plus className="h-4 w-4" />
                {ar ? 'محادثة جديدة' : 'New chat'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4">
              {history.length === 0 ? (
                <p className="p-4 text-center text-xs text-white/40">{ar ? 'لا توجد محادثات قديمة بعد — ابدأ أول محادثة.' : 'No past chats yet.'}</p>
              ) : (
                <ul className="space-y-2">
                  {history.map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => handleOpenArchive(h)}
                        className="flex w-full items-center gap-2 rounded-2xl border border-white/10 bg-white/[.03] px-3 py-2.5 text-start text-xs hover:border-[#E8C86A]/40"
                      >
                        <MessageSquare className="h-4 w-4 shrink-0 text-[#E8C86A]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold text-white/85">{h.title}</span>
                          <span className="block text-[11px] text-white/40">{h.updatedAt.slice(0, 16).replace('T', ' ')}</span>
                        </span>
                        <ChevronRight className={`h-4 w-4 shrink-0 text-white/30 ${ar ? 'rotate-180' : ''}`} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      <main className="mx-auto max-w-3xl px-4 pb-72 pt-4">
        <div className="mb-3 flex items-center gap-2 rounded-2xl border border-[#E8C86A]/30 bg-gradient-to-l from-[#E8C86A]/15 to-transparent px-4 py-2.5 text-xs font-bold text-[#F3DD9A]">
          <span aria-hidden>⚡</span>
          <span>{ar ? 'دراسة جدوى • تنظيم مواعيد • مساعدة في مشروعك • كود موقع • برومبت صور وفيديو • عربي وإنجليزي' : 'Feasibility study • scheduling • project help • site code • image and video prompts • AR & EN'}</span>
        </div>

        <div className="space-y-3">
          {false ? (
            <div className="rounded-3xl border border-dashed border-white/15 p-8 text-center text-sm text-white/50">
              <p className="mt-1">{ar ? 'جاري فتح محادثة جديدة…' : 'Opening a fresh chat…'}</p>
            </div>
          ) : shownMsgs.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-[#0B1120] p-6 text-center">
              <div aria-label="3A AI" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F3DD9A] via-[#E8C86A] to-[#9A7B2E] text-xl font-black text-[#070A12]">3A</div>
              <p className="mt-3 text-base font-black text-white">{ar ? 'اكتب طلبك وأنا أساعدك' : 'Write your request and I will help'}</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-white/55">{ar ? 'اطلب دراسة جدوى، نظّم مواعيدك، خد مساعدة في مشروعك، كود موقع أو برومبت لصورة وفيديو.' : 'Ask for a feasibility study, plan appointments, get project help, site code, or an image or video prompt.'}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {quickPrompts.map((q) => (
                  <button key={q} type="button" onClick={() => handleQuick(q)} className="rounded-full border border-[#E8C86A]/30 bg-[#E8C86A]/10 px-3 py-1.5 text-xs font-bold text-[#F3DD9A] hover:bg-[#E8C86A]/20">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {shownMsgs.map((m, idx) => {
            const siteId = m.role === 'assistant' ? m.content.match(/\[\[SITE:([a-z0-9]+)\]\]/)?.[1] ?? null : null
            const fileName = m.role === 'user' ? m.content.match(/\[\[FILE:([^\]]*)\]\]/)?.[1] ?? null : null
            const cleaned = m.content.replace(/\n*\[\[SITE:[a-z0-9]+\]\]/, '').replace(/\n*\[\[FILE:[\s\S]*$/, '')
            const html = m.role === 'assistant' ? extractHtmlBlock(cleaned) : null
            const building = m.role === 'assistant' && !html && cleaned.includes('```html')
            const siteUrl = siteId && typeof window !== 'undefined' ? `${window.location.origin}/s/${siteId}` : siteId ? `/s/${siteId}` : ''
            return (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={
                    m.role === 'user'
                      ? 'min-w-0 max-w-[88%] rounded-2xl bg-[#E8C86A] px-3.5 py-2.5 text-[14px] font-semibold leading-7 text-[#070A12]'
                      : 'min-w-0 max-w-[94%] rounded-2xl border border-white/10 bg-[#141B2E] px-3.5 py-2.5 text-[14px] leading-7 text-white/90'
                  }
                  style={{ overflowWrap: 'anywhere' }}
                >
                  {m.imageUrl ? (
                    <img src={m.imageUrl} alt={ar ? 'صورة مولدة' : 'generated image'} className="mb-2 max-h-80 w-full rounded-xl border border-[#E8C86A]/20 object-cover" loading="lazy" />
                  ) : null}
                  {fileName ? <p className="mb-1 text-xs font-black opacity-70">📎 {fileName}</p> : null}
                  <RichText text={html || building ? cleaned.split('```html')[0].trim() : cleaned} />
                  {building ? <p className="mt-2 text-xs text-[#F3DD9A]">{ar ? 'جاري بناء الموقع…' : 'Building the site…'}</p> : null}
                  {m.sources && m.sources.length > 0 ? (
                    <div className="mt-2 rounded-xl border border-white/10 bg-black/20 p-2 text-[11px]">
                      <p className="mb-1 flex items-center gap-1 font-black text-[#F3DD9A]"><Search className="h-3 w-3" />{ar ? 'المصادر الحية' : 'Live sources'}</p>
                      <ul className="space-y-1">
                        {m.sources.slice(0, 4).map((s) => (
                          <li key={s.url} className="truncate"><a href={s.url} target="_blank" rel="noreferrer" className="text-sky-300 underline">🔗 {s.title}</a></li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {m.role === 'assistant' && !viewing ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {!building && cleaned.trim() && typeof window !== 'undefined' && 'speechSynthesis' in window ? (
                        <button type="button" onClick={() => speak(m.id, cleaned)} className="flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-white/70">
                          {speakingId === m.id ? '⏹ ' : '🔊 '}{speakingId === m.id ? (ar ? 'إيقاف' : 'Stop') : ar ? 'اسمع' : 'Listen'}
                        </button>
                      ) : null}
                      {html ? (
                        <>
                          <button
                            type="button"
                            onClick={() => downloadHtml(html, idx)}
                            className="gold-btn flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {ar ? 'تحميل الموقع' : 'Download site'}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyHtml(m.id, html)}
                            className="flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-xs font-bold text-white/70"
                          >
                            {copiedId === m.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedId === m.id ? (ar ? 'اتنسخ' : 'Copied') : ar ? 'نسخ' : 'Copy'}
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {html && siteUrl ? (
                    <div className="mt-3 rounded-2xl border border-[#E8C86A]/30 bg-[#070A12] p-3 text-xs leading-relaxed">
                      <p className="font-black text-[#F3DD9A]">{ar ? 'موقعك اتنشر وده اللينك' : 'Your site is published, here is the link'}</p>
                      <p dir="ltr" className="mt-2 select-all break-all rounded-xl bg-black/30 p-2 text-sky-300">{siteUrl}</p>
                      <div className="mt-2 flex gap-2">
                        <a href={siteUrl} target="_blank" rel="noreferrer" className="gold-btn rounded-full px-4 py-1.5 font-black">{ar ? 'افتح الموقع' : 'Open site'}</a>
                        <button type="button" onClick={() => copyHtml(`link-${m.id}`, siteUrl)} className="rounded-full border border-white/15 px-4 py-1.5 font-bold text-white/70">{copiedId === `link-${m.id}` ? (ar ? 'اتنسخ' : 'Copied') : ar ? 'انسخ اللينك' : 'Copy link'}</button>
                      </div>
                      <p className="mt-2 text-white/50">{ar ? 'صفحة ثابتة: بتتعرض بس ومبتحفظش بيانات. عشان تعدل قول للشات يغيّر وهيطلعلك لينك جديد.' : 'A static page: display only, saves no data. To change it, ask the chat and you get a new link.'}</p>
                    </div>
                  ) : html ? (
                    <p className="mt-2 text-xs text-white/50">{ar ? 'تعذّر نشر الموقع، حمّل الملف بالزرار.' : 'Could not publish the site; download the file with the button.'}</p>
                  ) : null}
                </div>
              </div>
            )
          })}
          {loadingArchive ? (
            <p className="text-center text-xs text-white/40">{ar ? 'جاري فتح المحادثة القديمة…' : 'Opening archived chat…'}</p>
          ) : null}
        </div>

        {send.pending && !streaming ? (
          <div className="mt-3 flex justify-start" aria-live="polite">
            <div className="max-w-[85%] rounded-2xl border border-white/10 bg-[#141B2E] px-4 py-2.5 text-sm text-white/60">
              {ar ? 'يكتب الآن…' : 'Typing…'}
            </div>
          </div>
        ) : null}

        {send.error ? (
          <p role="alert" className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
            {send.error}
          </p>
        ) : null}
        <div ref={bottomRef} />
      </main>

      {/* composer */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#070A12] via-[#070A12] to-transparent px-3 pb-3 pt-8" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
        {pendingFile && !viewing ? (
          <p className="mx-auto mb-2 flex max-w-3xl items-center justify-center gap-2 text-xs text-[#F3DD9A]">📎 {pendingFile.name}<button type="button" onClick={() => setPendingFile(null)} className="text-white/60 underline">{ar ? 'إزالة' : 'Remove'}</button></p>
        ) : null}
        {(previewLocal || pendingImage) && !viewing ? (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-3 rounded-2xl border border-white/10 bg-[#0B1120] p-2">
            <img src={pendingImage || previewLocal} alt="preview" className="h-14 w-14 rounded-xl object-cover" />
            <div className="min-w-0 flex-1 text-xs text-white/60">
              {uploading ? (ar ? 'جاري رفع الصورة…' : 'Uploading image…') : pendingImage ? (ar ? 'الصورة جاهزة — اكتب رسالتك ودوس إرسال' : 'Image ready — type and send') : ar ? 'تجهيز…' : 'Preparing…'}
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingImage('')
                setPreviewLocal('')
              }}
              className="rounded-full border border-white/15 p-1.5"
              aria-label="remove image"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
        {recording ? (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2 text-xs font-bold text-red-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-400" />
            {ar ? `بسجّل… ${recSecs} ث` : `Recording… ${recSecs}s`}
            <button type="button" onClick={stopRecording} className="ms-auto rounded-full bg-red-500 px-3 py-1 text-white">
              {ar ? 'إيقاف' : 'Stop'}
            </button>
          </div>
        ) : null}
        {transcribing ? (
          <p className="mx-auto mb-2 max-w-3xl text-center text-xs text-white/50">{ar ? 'بحوّل الفويس لنص…' : 'Transcribing voice…'}</p>
        ) : null}
        <form onSubmit={handleSend} className="mx-auto max-w-3xl">
          <fieldset disabled={!send.ready || !!viewing || recording} className="flex w-full min-w-0 items-end gap-1.5 rounded-3xl border border-white/10 bg-[#0B1120]/95 px-2 py-2.5 shadow-2xl backdrop-blur sm:gap-2 sm:px-3 sm:py-3">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="shrink-0 rounded-full border border-white/15 p-2 text-white/70 hover:border-[#E8C86A]/50 hover:text-[#F3DD9A]"
              title={ar ? 'إرفاق صورة' : 'Attach image'}
              aria-label={ar ? 'إرفاق صورة' : 'Attach image'}
            >
              <ImagePlus className="h-4 w-4" />
            </button>
            <input ref={dataRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="hidden" onChange={(e) => { handleDataPick(e.target.files?.[0]); e.target.value = '' }} />
            <button
              type="button"
              onClick={() => dataRef.current?.click()}
              className={`shrink-0 rounded-full border p-2 ${pendingFile ? 'border-[#E8C86A] text-[#F3DD9A]' : 'border-white/15 text-white/70'}`}
              title={ar ? 'إرفاق ملف أرقام (CSV)' : 'Attach a data file (CSV)'}
              aria-label={ar ? 'إرفاق ملف أرقام' : 'Attach data file'}
            >
              <span className="text-sm leading-none">{pendingFile ? '📎' : '📊'}</span>
            </button>
            <button
              type="button"
              onClick={() => (recording ? stopRecording() : startRecording())}
              className={`shrink-0 rounded-full border p-2 ${recording ? 'border-red-400 bg-red-500 text-white' : 'border-white/15 text-white/70 hover:border-[#E8C86A]/50 hover:text-[#F3DD9A]'}`}
              title={ar ? 'تسجيل فويس' : 'Record voice'}
              aria-label={ar ? 'تسجيل فويس' : 'Record voice'}
            >
              {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={1}
              placeholder={viewing ? (ar ? 'هذه محادثة قديمة — ابدأ محادثة جديدة للكتابة' : 'Archived chat — start a new chat to write') : ar ? 'اكتب رسالتك…' : 'Type a message…'}
              className="max-h-28 w-0 min-w-0 flex-1 resize-none rounded-2xl border border-white/15 bg-white/[.04] px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#E8C86A]/60"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend(e as unknown as React.FormEvent)
                }
              }}
            />
            <button type="submit" disabled={send.pending || uploading} className="gold-btn shrink-0 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm font-black disabled:opacity-60">
              {send.pending ? '…' : ar ? 'إرسال' : 'Send'}
            </button>
          </fieldset>
        </form>
        <p className="mx-auto mt-1 max-w-3xl text-center text-[11px] text-white/30">
          {ar ? 'الفويس يتحول لنص قبل الإرسال — راجعه وعدّله. ملفات الموقع ثابتة بدون قاعدة بيانات ومنفصلة عن بيانات 3A.' : 'Voice becomes editable text before sending. Site files are static with no database, separate from 3A data.'}
        </p>
      </div>
    </div>
  )
}
