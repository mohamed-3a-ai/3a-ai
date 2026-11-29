// SERVER-ONLY. Better Auth for this app's users, stored in the app's own D1 database.
// Email + password only (phone numbers are mapped to an internal address by ./phone-auth.ts). No Google sign-in.
// Secrets: BETTER_AUTH_SECRET (required). Optional variable: BETTER_AUTH_URL (the public https origin of the app).
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import * as authSchema from '../db/auth-schema'
import { getDb } from './db'
import { sendEmail } from './email'
import { secret } from './env'

async function create() {
  const db = await getDb()
  const authSecret = await secret('BETTER_AUTH_SECRET')
  if (!authSecret) throw new Error('BETTER_AUTH_SECRET is not set.')
  return betterAuth({
    appName: '3A AI',
    baseURL: (await secret('BETTER_AUTH_URL')) || undefined,
    secret: authSecret,
    database: drizzleAdapter(db, { provider: 'sqlite', schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      // Sent through ./email.ts: a no-op that logs until RESEND_API_KEY and EMAIL_FROM are set.
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: 'Reset your password',
          text: `Hi ${user.name || 'there'},\n\nReset your password with this link (valid for one hour):\n${url}\n\nIf you did not ask for this, you can ignore this email.`,
        })
      },
    },
    plugins: [admin(), tanstackStartCookies()],
  })
}

export type AppAuth = Awaited<ReturnType<typeof create>>

let instance: Promise<AppAuth> | null = null

export function getAuth(): Promise<AppAuth> {
  instance ??= create().catch((error: unknown) => {
    instance = null
    throw error
  })
  return instance
}
