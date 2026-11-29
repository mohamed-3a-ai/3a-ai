import { createFileRoute } from '@tanstack/react-router'
import { currentUser } from '@/lib/session.server'
import { storage } from '@/lib/storage'

/**
 * GET /api/files/<key> — serves this app's stored files from R2 or D1. Keys under public/ are served to
 * anyone; every other key only to signed-in users.
 */
export const Route = createFileRoute('/api/files/$')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const key = decodeURIComponent(params._splat ?? '')
        if (!key) return new Response('Not found', { status: 404 })
        const isPublic = key.startsWith('public/')
        const me = isPublic ? null : await currentUser()
        if (!isPublic && !me) return new Response('Sign in to access this file', { status: 401 })
        if (key.startsWith('receipts/')) {
          // payment receipts: owner only
          const { getDb } = await import('@/lib/db')
          const { profiles } = await import('@/db/schema')
          const { eq } = await import('drizzle-orm')
          const db = await getDb()
          const prof = await db.select().from(profiles).where(eq(profiles.userId, (me as { id: string }).id)).get()
          if (!prof || !(prof.isOwner || prof.plan === 'owner')) return new Response('Not found', { status: 404 })
        }
        let file
        try {
          file = await storage.get(key)
        } catch {
          return new Response('Not found', { status: 404 })
        }
        if (!file) return new Response('Not found', { status: 404 })
        return new Response(file.body, {
          headers: {
            'content-type': file.contentType,
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
            'cache-control': isPublic ? 'public, max-age=31536000, immutable' : 'private, no-cache',
          },
        })
      },
    },
  },
})
