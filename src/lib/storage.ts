// SERVER-ONLY. File storage for this app.
// - If an R2 bucket is bound as FILES (wrangler.jsonc), files live in R2.
// - Otherwise they are kept in D1 (tables stored_files / stored_file_parts, migration 0007), in base64 chunks.
// Files are served by GET /api/files/<key>: keys under `public/` to anyone, every other key to signed-in users.
import { getEnv } from './env'

export interface StoredFile {
  key: string
  size: number
  contentType: string
  /** Permanent URL: /api/files/<key>. */
  url: string
}

export type FileBody = ArrayBuffer | ArrayBufferView | Blob | string

/** Largest file accepted when D1 is the backend (the chat upload route already caps images at 5 MB). */
const MAX_D1_BYTES = 6 * 1024 * 1024
const CHUNK_BYTES = 600 * 1024

interface R2Like {
  put(key: string, value: ArrayBuffer | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>; size: number; httpMetadata?: { contentType?: string } } | null>
  delete(key: string): Promise<void>
  list(options?: { prefix?: string; limit?: number }): Promise<{ objects: Array<{ key: string; size: number; httpMetadata?: { contentType?: string } }> }>
}
interface D1Like {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T = unknown>(): Promise<T | null>; all<T = unknown>(): Promise<{ results: T[] }> } }
  batch(statements: unknown[]): Promise<unknown>
}

async function backend(): Promise<{ r2: R2Like | null; d1: D1Like | null }> {
  const env = await getEnv()
  return { r2: (env.FILES as R2Like | undefined) ?? null, d1: (env.DB as D1Like | undefined) ?? null }
}

function encodeKey(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/')
}

function urlFor(key: string): string {
  return `/api/files/${encodeKey(key)}`
}

function cleanKey(key: string): string {
  const k = key.replace(/^\/+/, '')
  if (!k || k.includes('..') || k.length > 300) throw new Error('Invalid file key.')
  return k
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

function fromBase64(data: string): Uint8Array {
  const binary = atob(data)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function toBytes(body: FileBody): Promise<Uint8Array> {
  if (typeof body === 'string') return new TextEncoder().encode(body)
  if (body instanceof Blob) return new Uint8Array(await body.arrayBuffer())
  if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
  return new Uint8Array(body)
}

export const storage = {
  /** Store a file. Use `public/...` keys for anything that may be linked from pages (images, downloads). */
  async put(rawKey: string, body: FileBody, options: { contentType?: string } = {}): Promise<StoredFile> {
    const key = cleanKey(rawKey)
    const bytes = await toBytes(body)
    const contentType = options.contentType ?? (body instanceof Blob && body.type ? body.type : 'application/octet-stream')
    const { r2, d1 } = await backend()
    if (r2) {
      await r2.put(key, bytes.slice().buffer, { httpMetadata: { contentType } })
      return { key, size: bytes.length, contentType, url: urlFor(key) }
    }
    if (!d1) throw new Error('File storage is not configured: bind an R2 bucket as FILES or a D1 database as DB.')
    if (bytes.length > MAX_D1_BYTES) throw new Error('File is too large for database storage; bind an R2 bucket as FILES.')
    const parts = Math.max(1, Math.ceil(bytes.length / CHUNK_BYTES))
    const statements = [
      d1.prepare('DELETE FROM stored_file_parts WHERE key = ?').bind(key),
      d1.prepare('DELETE FROM stored_files WHERE key = ?').bind(key),
      d1.prepare('INSERT INTO stored_files (key, content_type, size, parts, created_at) VALUES (?, ?, ?, ?, ?)').bind(key, contentType, bytes.length, parts, new Date().toISOString()),
    ]
    for (let i = 0; i < parts; i++) {
      statements.push(d1.prepare('INSERT INTO stored_file_parts (key, idx, data) VALUES (?, ?, ?)').bind(key, i, toBase64(bytes.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES))))
    }
    await d1.batch(statements)
    return { key, size: bytes.length, contentType, url: urlFor(key) }
  },

  /** Read a file (null when it does not exist). */
  async get(rawKey: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string; size: number } | null> {
    const key = cleanKey(rawKey)
    const { r2, d1 } = await backend()
    if (r2) {
      const object = await r2.get(key)
      return object ? { body: object.body, contentType: object.httpMetadata?.contentType ?? 'application/octet-stream', size: object.size } : null
    }
    if (!d1) return null
    const meta = await d1.prepare('SELECT content_type, size, parts FROM stored_files WHERE key = ?').bind(key).first<{ content_type: string; size: number; parts: number }>()
    if (!meta) return null
    const rows = await d1.prepare('SELECT data FROM stored_file_parts WHERE key = ? ORDER BY idx').bind(key).all<{ data: string }>()
    const bytes = new Uint8Array(meta.size)
    let offset = 0
    for (const row of rows.results) {
      const chunk = fromBase64(row.data)
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    return { body: new Response(bytes).body!, contentType: meta.content_type, size: meta.size }
  },

  async delete(rawKey: string): Promise<void> {
    const key = cleanKey(rawKey)
    const { r2, d1 } = await backend()
    if (r2) return r2.delete(key)
    if (!d1) return
    await d1.batch([d1.prepare('DELETE FROM stored_file_parts WHERE key = ?').bind(key), d1.prepare('DELETE FROM stored_files WHERE key = ?').bind(key)])
  },

  /** Files whose key starts with `prefix` (up to 1000). */
  async list(prefix = ''): Promise<StoredFile[]> {
    const { r2, d1 } = await backend()
    if (r2) {
      const out = await r2.list({ prefix, limit: 1000 })
      return out.objects.map((o) => ({ key: o.key, size: o.size, contentType: o.httpMetadata?.contentType ?? 'application/octet-stream', url: urlFor(o.key) }))
    }
    if (!d1) return []
    const rows = await d1.prepare("SELECT key, size, content_type FROM stored_files WHERE key LIKE ? ESCAPE '\\' LIMIT 1000").bind(`${prefix.replace(/[\\%_]/g, '\\$&')}%`).all<{ key: string; size: number; content_type: string }>()
    return rows.results.map((r) => ({ key: r.key, size: r.size, contentType: r.content_type, url: urlFor(r.key) }))
  },

  /** The URL a stored key is served from. */
  publicUrl(key: string): string {
    return urlFor(key)
  },
}
