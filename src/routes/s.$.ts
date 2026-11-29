import { createFileRoute } from '@tanstack/react-router'
import { eq } from 'drizzle-orm'
import { publishedSites } from '@/db/schema'

/**
 * GET /s/<id> — a site the chat built for a user. It is user-generated HTML, so it is served as an opaque origin:
 * the CSP sandbox gives its scripts no access to this app's cookies, storage or APIs.
 */
export const Route = createFileRoute('/s/$')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = (params._splat ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 64)
        if (!id) return new Response('Not found', { status: 404 })
        const { getDb } = await import('@/lib/db')
        const db = await getDb()
        const row = await db.select().from(publishedSites).where(eq(publishedSites.id, id)).get()
        if (!row) return new Response('Not found', { status: 404 })
        return new Response(row.html, {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'content-security-policy': "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src https: data: blob:; media-src https: data:; connect-src 'none'; form-action 'none'; base-uri 'none'",
            'x-content-type-options': 'nosniff',
            'x-robots-tag': 'noindex',
            'referrer-policy': 'no-referrer',
            'cache-control': 'public, max-age=300',
          },
        })
      },
    },
  },
})
