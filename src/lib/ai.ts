// SERVER-ONLY. AI for this app through Cloudflare Workers AI (the `AI` binding in wrangler.jsonc): text, JSON answers,
// streaming for chat UIs, images and transcription. Runs on the Workers Free allocation (10,000 neurons/day, no billing).
// Optional variables pick the models: AI_TEXT_MODEL, AI_FALLBACK_MODEL, AI_IMAGE_MODEL, AI_TRANSCRIBE_MODEL.
// Web search and speech (TTS, no Arabic voice on the free models) are not available and fail cleanly.
// The exported interface is the one the app already uses; call these inside server handlers or server routes.
import { z, type ZodType } from 'zod'
import { getEnv, secret } from './env'

export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | ContentPart[]
}

export interface TextOptions {
  prompt?: string
  messages?: AiMessage[]
  system?: string
  temperature?: number
  maxTokens?: number
}

export interface TextResult {
  text: string
  model: string
  usage: { promptTokens: number; completionTokens: number }
  /** `length` means the model ran out of output tokens. */
  finishReason?: string
}

export interface SearchSource {
  title: string
  url: string
  snippet: string
}

export interface SearchResult {
  answer: string
  sources: SearchSource[]
  model: string
}

export interface ImageResult {
  /** A permanent URL served by this app (/api/files/public/ai/...) or a data: URL if storage failed. */
  url: string
  key: string | null
  model: string
}

export interface SpeechOptions {
  /** Plain text, 1–4000 characters. */
  text: string
  /** Two-letter code. Informational. */
  language?: string
  /** Kept for interface compatibility; unused. */
  model?: string
  /** unused */
  voice?: string
}

export interface TranscriptionOptions {
  /** Recorded audio, at most 10 MiB. */
  audio: Blob
  /** Two-letter language hint; omitted means auto-detect. */
  language?: string
  model?: string
}

export interface TranscriptionResult {
  text: string
  model: string
  usage: { seconds: number | null; costUsd: number; costEstimated: boolean }
}

const DEFAULT_TEXT_MODEL = '@cf/google/gemma-4-26b-a4b-it'
const DEFAULT_FALLBACK_MODEL = '@cf/zai-org/glm-4.7-flash'
const DEFAULT_IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell'
const DEFAULT_TRANSCRIBE_MODEL = '@cf/openai/whisper-large-v3-turbo'

interface AiBinding {
  run(model: string, input: Record<string, unknown>, options?: Record<string, unknown>): Promise<unknown>
}

class AiError extends Error {
  constructor(message: string, readonly status: number = 500) {
    super(message)
  }
}

async function binding(): Promise<AiBinding> {
  const env = await getEnv()
  const b = env.AI as AiBinding | undefined
  if (!b || typeof b.run !== 'function') throw new AiError('AI is not configured: add the AI binding in wrangler.jsonc.', 500)
  return b
}

function retryable(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error)
  return /\b(429|5\d\d)\b|capacity|overload|rate|temporar|timeout|neurons|quota|limit/i.test(msg)
}

async function run(model: string, input: Record<string, unknown>): Promise<unknown> {
  return (await binding()).run(model, input)
}

async function textModels(): Promise<string[]> {
  return [(await secret('AI_TEXT_MODEL')) || DEFAULT_TEXT_MODEL, (await secret('AI_FALLBACK_MODEL')) || DEFAULT_FALLBACK_MODEL]
}

async function runWithFallback(models: string[], input: Record<string, unknown>): Promise<{ result: unknown; model: string }> {
  let last: unknown
  for (const model of [...new Set(models.filter(Boolean))]) {
    try {
      return { result: await run(model, input), model }
    } catch (error) {
      last = error
      if (!retryable(error)) throw error
    }
  }
  throw last instanceof Error ? last : new Error('AI request failed')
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

/** Resolve an image reference to a data: URL the model can read; null if unreadable. */
async function imageDataUrl(url: string): Promise<string | null> {
  try {
    if (/^data:/.test(url)) return url
    const own = /(?:^|^https?:\/\/[^/]+)\/api\/files\/(.+)$/.exec(url)
    if (own) {
      const { storage } = await import('./storage')
      const file = await storage.get(decodeURIComponent(own[1]!))
      if (!file) return null
      const bytes = new Uint8Array(await new Response(file.body).arrayBuffer())
      return `data:${file.contentType};base64,${toBase64(bytes)}`
    }
    if (/^https?:\/\//.test(url)) {
      const res = await fetch(url)
      if (!res.ok) return null
      const bytes = new Uint8Array(await res.arrayBuffer())
      if (bytes.length > 10 * 1024 * 1024) return null
      return `data:${res.headers.get('content-type')?.split(';')[0] || 'image/jpeg'};base64,${toBase64(bytes)}`
    }
  } catch {
    // an unreadable image is dropped; the text part still goes through
  }
  return null
}

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | Array<Record<string, unknown>> }

async function buildRequest(options: TextOptions, extra: { json?: boolean; jsonSchema?: Record<string, unknown> } = {}): Promise<Record<string, unknown>> {
  const system: string[] = []
  if (options.system) system.push(options.system)
  const messages: ChatMessage[] = []
  for (const message of options.messages ?? []) {
    if (message.role === 'system') {
      system.push(typeof message.content === 'string' ? message.content : message.content.map((p) => (p.type === 'text' ? p.text : '')).join('\n'))
      continue
    }
    if (typeof message.content === 'string') {
      if (message.content) messages.push({ role: message.role, content: message.content })
      continue
    }
    const parts: Array<Record<string, unknown>> = []
    for (const part of message.content) {
      if (part.type === 'text') {
        if (part.text) parts.push({ type: 'text', text: part.text })
      } else {
        const dataUrl = await imageDataUrl(part.image_url.url)
        if (dataUrl) parts.push({ type: 'image_url', image_url: { url: dataUrl } })
      }
    }
    if (parts.length) messages.push({ role: message.role, content: parts })
  }
  if (options.prompt) messages.push({ role: 'user', content: options.prompt })
  if (extra.jsonSchema) system.push(`Return only a JSON object matching this JSON Schema:\n${JSON.stringify(extra.jsonSchema)}`)
  else if (extra.json) system.push('Return only a valid JSON object, no markdown.')
  if (!messages.length || messages[0]!.role !== 'user') messages.unshift({ role: 'user', content: '.' })
  const all: ChatMessage[] = system.length ? [{ role: 'system', content: system.join('\n\n') }, ...messages] : messages
  // Thinking off: reasoning tokens would eat the output budget and slow every chat turn.
  const input: Record<string, unknown> = { messages: all, chat_template_kwargs: { enable_thinking: false } }
  if (options.temperature !== undefined) input.temperature = options.temperature
  if (options.maxTokens) input.max_tokens = options.maxTokens
  return input
}

interface AiTextResponse {
  response?: string | null
  choices?: Array<{ message?: { content?: string | null }; delta?: { content?: string | null }; text?: string; finish_reason?: string | null }>
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

function textOf(data: unknown): string {
  if (typeof data === 'string') return data
  const d = (data ?? {}) as AiTextResponse
  if (typeof d.response === 'string') return d.response
  const c = d.choices?.[0]
  return c?.message?.content ?? c?.delta?.content ?? c?.text ?? ''
}

function toTextResult(data: unknown, model: string): TextResult {
  const d = (data ?? {}) as AiTextResponse
  const reason = d.choices?.[0]?.finish_reason
  return {
    text: textOf(data),
    model,
    usage: { promptTokens: d.usage?.prompt_tokens ?? 0, completionTokens: d.usage?.completion_tokens ?? 0 },
    finishReason: reason === 'length' ? 'length' : reason ?? undefined,
  }
}

const AUDIO_TYPES: Record<string, string> = { 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4' }

export const ai = {
  /** Speech is not available on the free Workers AI models (no Arabic voice); fails cleanly. */
  async generateSpeech(options: SpeechOptions, _signal?: AbortSignal): Promise<Response> {
    const text = options.text?.trim()
    if (!text || text.length > 4000) throw new Error('Provide 1–4000 characters of text.')
    throw new Error('Text-to-speech is not available.')
  },

  /** Short audio → text with Whisper (Workers AI). */
  async transcribe(options: TranscriptionOptions, _signal?: AbortSignal): Promise<TranscriptionResult> {
    if (!(options.audio instanceof Blob) || !options.audio.size || options.audio.size > 10 * 1024 * 1024) throw new Error('Provide an audio Blob/File between 1 byte and 10 MiB.')
    void AUDIO_TYPES
    const model = options.model || (await secret('AI_TRANSCRIBE_MODEL')) || DEFAULT_TRANSCRIBE_MODEL
    const bytes = new Uint8Array(await options.audio.arrayBuffer())
    const input: Record<string, unknown> = { audio: toBase64(bytes) }
    if (options.language) input.language = options.language
    const result = (await run(model, input)) as { text?: string; transcription_info?: { duration?: number } }
    return { text: (result.text ?? '').trim(), model, usage: { seconds: result.transcription_info?.duration ?? null, costUsd: 0, costEstimated: true } }
  },

  /** Generate text. */
  async generateText(options: TextOptions): Promise<TextResult> {
    const { result, model } = await runWithFallback(await textModels(), await buildRequest(options))
    return toTextResult(result, model)
  },

  /** Structured output with local validation and one repair attempt. */
  async generateJson<T = unknown>(options: TextOptions & { schema?: ZodType<T>; validate?: (value: unknown) => T; repair?: boolean }): Promise<T> {
    const { schema, validate, repair = true, ...request } = options
    let jsonSchema: Record<string, unknown> | undefined
    if (schema) {
      try {
        jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>
      } catch (error) {
        throw new Error('The AI response schema could not be converted to JSON Schema.', { cause: error })
      }
      if (jsonSchema.type !== 'object') throw new Error('AI response schemas must describe a JSON object. Wrap arrays in an object field.')
      delete jsonSchema.$schema
    }
    let correction = ''
    for (let attempt = 0; attempt < (repair ? 2 : 1); attempt++) {
      const body = await buildRequest({ ...request, ...(correction ? { system: `${request.system ?? ''}\n${correction}` } : {}) }, { json: true, jsonSchema })
      const { result: raw, model } = await runWithFallback(await textModels(), body)
      const result = toTextResult(raw, model)
      try {
        const text = result.text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1')
        const value: unknown = JSON.parse(text)
        const parsed = schema ? schema.parse(value) : value
        return validate ? validate(parsed) : (parsed as T)
      } catch (error) {
        if (attempt === 1 || !repair) {
          console.warn('[ai] structured response rejected', { model: result.model, finishReason: result.finishReason ?? 'unknown' })
          throw new Error(result.finishReason === 'length' ? 'The AI response was cut off before it finished. Try a smaller request.' : 'The AI returned data that did not match the requested format. Please try again.', { cause: error })
        }
        const reason = error instanceof Error ? error.message.slice(0, 1000) : 'Invalid JSON shape'
        correction = result.finishReason === 'length'
          ? 'The previous response was cut off. Return a shorter but complete JSON object with every required field.'
          : `The previous response could not be used: ${reason}. Generate the complete JSON again, matching the requested schema exactly. Return only JSON, no markdown.`
      }
    }
    throw new Error('The AI could not produce valid structured data')
  },

  /** Stream text as it is generated: a stream of text chunks. */
  async streamText(options: TextOptions): Promise<ReadableStream<string>> {
    const body = { ...(await buildRequest(options)), stream: true }
    const { result } = await runWithFallback(await textModels(), body)
    if (!(result instanceof ReadableStream)) {
      const text = textOf(result)
      return new ReadableStream<string>({ start(c) { if (text) c.enqueue(text); c.close() } })
    }
    const reader = (result as ReadableStream<Uint8Array>).getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    return new ReadableStream<string>({
      async pull(controller) {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) {
            controller.close()
            return
          }
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          let enqueued = false
          for (const line of lines) {
            if (!line.startsWith('data:')) continue
            const payload = line.slice(5).trim()
            if (!payload || payload === '[DONE]') continue
            try {
              const chunk = textOf(JSON.parse(payload))
              if (chunk) {
                controller.enqueue(chunk)
                enqueued = true
              }
            } catch {
              // ignore partial or non-JSON lines
            }
          }
          if (enqueued) return
        }
      },
      cancel() {
        void reader.cancel()
      },
    })
  },

  /** Web search: Tavily when TAVILY_API_KEY is set (free tier, no card), otherwise a keyless DuckDuckGo lookup. */
  async search(options: { query: string; maxResults?: number }): Promise<SearchResult> {
    const max = Math.min(options.maxResults ?? 5, 6)
    const key = await secret('TAVILY_API_KEY')
    if (key) {
      const r = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ query: options.query, max_results: max, include_answer: true, search_depth: 'basic' }),
      })
      if (!r.ok) throw new Error('search failed')
      const j = (await r.json()) as { answer?: string; results?: { title: string; url: string; content: string }[] }
      const results = j.results ?? []
      return {
        answer: [j.answer, ...results.map((x) => `${x.title}: ${x.content}`)].filter(Boolean).join('\n').slice(0, 3000),
        sources: results.map((x) => ({ title: x.title, url: x.url })),
      } as SearchResult
    }
    const r = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(options.query), {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; 3A-AI/1.0)', 'accept-language': 'ar,en;q=0.8' },
    })
    const html = r.ok ? await r.text() : ''
    const strip = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
    const out: { title: string; url: string; snippet: string }[] = []
    const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g
    let m: RegExpExecArray | null
    while ((m = re.exec(html)) && out.length < max) {
      let url = m[1]
      const u = url.match(/uddg=([^&]+)/)
      if (u) url = decodeURIComponent(u[1])
      if (!url.startsWith('http')) continue
      out.push({ title: strip(m[2]), url, snippet: strip(m[3]) })
    }
    if (!out.length) {
      // DuckDuckGo often blocks cloud IPs; Wikipedia is the keyless fallback (facts, not prices or news)
      const lang = /[\u0600-\u06FF]/.test(options.query) ? 'ar' : 'en'
      const w = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=${max}&srsearch=${encodeURIComponent(options.query)}`, { headers: { 'user-agent': '3A-AI/1.0' } })
      if (!w.ok) throw new Error('search failed')
      const wj = (await w.json()) as { query?: { search?: { title: string; snippet: string }[] } }
      for (const x of wj.query?.search ?? []) out.push({ title: x.title + ' (Wikipedia)', url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, '_'))}`, snippet: strip(x.snippet) })
    }
    if (!out.length) throw new Error('no results')
    return { answer: out.map((x) => `${x.title}: ${x.snippet}`).join('\n').slice(0, 3000), sources: out.map((x) => ({ title: x.title, url: x.url })) } as SearchResult
  },

  /** Generate an image (FLUX schnell on Workers AI); the result is stored with this app's files. */
  async generateImage(options: { prompt: string; size?: string }): Promise<ImageResult> {
    const model = (await secret('AI_IMAGE_MODEL')) || DEFAULT_IMAGE_MODEL
    const out = (await run(model, { prompt: options.prompt, steps: 4 })) as { image?: string }
    if (!out?.image) throw new Error('The AI returned no image')
    const mime = out.image.startsWith('iVBOR') ? 'image/png' : 'image/jpeg'
    const dataUrl = `data:${mime};base64,${out.image}`
    try {
      const { storage } = await import('./storage')
      const stored = await storage.put(`public/ai/${crypto.randomUUID()}.${mime === 'image/png' ? 'png' : 'jpg'}`, fromBase64(out.image), { contentType: mime })
      return { url: stored.url, key: stored.key, model }
    } catch {
      return { url: dataUrl, key: null, model }
    }
  },
}
