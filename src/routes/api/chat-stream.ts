import { createFileRoute } from '@tanstack/react-router'

/** POST /api/chat-stream — same rules as the chat server function, but the reply streams as it is generated (NDJSON lines). */
export const Route = createFileRoute('/api/chat-stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { validateChat, processChat } = await import('@/server/membership')
        const origin = request.headers.get('origin')
        if (origin && new URL(origin).host !== new URL(request.url).host) return new Response('forbidden', { status: 403 })
        const enc = new TextEncoder()
        let input
        try {
          input = validateChat(await request.json())
        } catch {
          return new Response(JSON.stringify({ t: 'error', v: 'bad request' }) + '\n', { status: 400 })
        }
        const out = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + '\n'))
            try {
              const r = await processChat(input, { stream: true })
              if (r.kind !== 'stream' || !('stream' in r)) {
                send({ t: 'done', ...r })
              } else {
                send({ t: 'meta', sessionId: r.sessionId })
                const reader = r.stream.getReader()
                let full = ''
                for (;;) {
                  const { value, done } = await reader.read()
                  if (done) break
                  full += value
                  send({ t: 'delta', v: value })
                }
                const siteId = await r.finalize(full)
                send({ t: 'done', ok: true, sessionId: r.sessionId, sources: r.sources, kind: 'text', siteId })
              }
            } catch (e) {
              send({ t: 'error', v: e instanceof Error ? e.message : 'error' })
            }
            controller.close()
          },
        })
        return new Response(out, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
      },
    },
  },
})
