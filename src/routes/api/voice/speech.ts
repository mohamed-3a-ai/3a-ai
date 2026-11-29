import { createFileRoute } from '@tanstack/react-router'
import { ai } from '@/lib/ai'
import { currentUser } from '@/lib/session.server'

export const Route = createFileRoute('/api/voice/speech')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await currentUser())) return Response.json({ error: 'سجّل الدخول أولا' }, { status: 401 })
        try {
          const body = (await request.json()) as { text?: unknown; lang?: unknown; language?: unknown }
          const text = typeof body.text === 'string' ? body.text.slice(0, 1500) : ''
          if (!text.trim()) return Response.json({ error: 'لا يوجد نص' }, { status: 400 })
          const lang = (body.lang ?? body.language) === 'ar' ? 'ar' : 'en'
          return await ai.generateSpeech({ text, language: lang }, request.signal)
        } catch {
          return Response.json({ error: 'تعذر توليد الصوت — حاول مجددا' }, { status: 502 })
        }
      },
    },
  },
})
