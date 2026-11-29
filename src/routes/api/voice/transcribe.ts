import { createFileRoute } from '@tanstack/react-router'
import { ai } from '@/lib/ai'
import { currentUser } from '@/lib/session.server'

export const Route = createFileRoute('/api/voice/transcribe')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await currentUser())) return Response.json({ error: 'سجّل الدخول أولا' }, { status: 401 })
        try {
          const form = await request.formData()
          const audio = form.get('file')
          if (!(audio instanceof Blob)) return Response.json({ error: 'اختر ملفا صوتيا' }, { status: 400 })
          const lang = form.get('lang')
          const language = typeof lang === 'string' && lang.length === 2 ? lang : undefined
          const result = await ai.transcribe({ audio, language }, request.signal)
          return Response.json({ text: result.text }, { headers: { 'cache-control': 'no-store' } })
        } catch {
          return Response.json({ error: 'تعذر تحويل الصوت — جرب مقطعا أقصر' }, { status: 502 })
        }
      },
    },
  },
})
