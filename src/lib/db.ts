// SERVER-ONLY. The app's database via Drizzle ORM. Call getDb() inside server function handlers.
// Cloudflare D1 (binding named DB), through Drizzle.
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core'
import * as schema from '../db/schema'

export type AppDb = BaseSQLiteDatabase<'async', unknown, typeof schema>

let cached: Promise<AppDb> | null = null

async function workersBinding(): Promise<unknown> {
  try {
    const specifier = 'cloudflare:workers'
    const mod = (await import(/* @vite-ignore */ specifier)) as { env?: Record<string, unknown> }
    return mod.env?.DB ?? null
  } catch {
    return null
  }
}

async function create(): Promise<AppDb> {
  const binding = await workersBinding()
  if (binding) {
    const { drizzle } = await import('drizzle-orm/d1')
    return drizzle(binding as never, { schema }) as unknown as AppDb
  }
  throw new Error('The database is not configured: add a D1 binding named DB in wrangler.jsonc.')
}

/** The app's database. Server functions only. */
export function getDb(): Promise<AppDb> {
  cached ??= create().catch((error: unknown) => {
    cached = null
    throw error
  })
  return cached
}
