// SERVER-ONLY. Reads Cloudflare bindings and secrets (from `cloudflare:workers`) with process.env as a fallback.
let cached: Promise<Record<string, unknown>> | null = null

export function getEnv(): Promise<Record<string, unknown>> {
  cached ??= (async () => {
    try {
      const specifier = 'cloudflare:workers'
      const mod = (await import(/* @vite-ignore */ specifier)) as { env?: Record<string, unknown> }
      return mod.env ?? {}
    } catch {
      return {}
    }
  })()
  return cached
}

/** A string secret or variable by name; empty string when unset. */
export async function secret(name: string): Promise<string> {
  const env = await getEnv()
  const value = env[name] ?? (typeof process !== 'undefined' ? process.env?.[name] : undefined)
  return typeof value === 'string' ? value.trim() : ''
}
