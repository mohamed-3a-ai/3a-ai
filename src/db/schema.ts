import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  kind: text('kind').notNull().default(''),
  message: text('message').notNull().default(''),
  lang: text('lang').notNull().default('ar'),
  createdAt: text('created_at').notNull(),
})

export type Lead = typeof leads.$inferSelect

export const profiles = sqliteTable('profiles', {
  userId: text('user_id').primaryKey(),
  email: text('email').notNull().default(''),
  name: text('name').notNull().default(''),
  isOwner: integer('is_owner', { mode: 'boolean' }).notNull().default(false),
  plan: text('plan').notNull().default('trial'),
  trialStartedAt: text('trial_started_at').notNull().default(''),
  trialIp: text('trial_ip').notNull().default(''),
  messagesCount: integer('messages_count').notNull().default(0),
  monthKey: text('month_key').notNull().default(''),
  createdAt: text('created_at').notNull().default(''),
  planExpiresAt: text('plan_expires_at').notNull().default(''),
})

export type Profile = typeof profiles.$inferSelect

export const chatSessions = sqliteTable('chat_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default(''),
  title: text('title').notNull().default(''),
  status: text('status').notNull().default('active'),
  createdAt: text('created_at').notNull().default(''),
  updatedAt: text('updated_at').notNull().default(''),
})

export type ChatSession = typeof chatSessions.$inferSelect

export const chatMessages = sqliteTable('chat_messages', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default(''),
  sessionId: text('session_id').notNull().default(''),
  role: text('role').notNull().default('user'),
  content: text('content').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  createdAt: text('created_at').notNull().default(''),
})

export type ChatMessage = typeof chatMessages.$inferSelect

export const trialIps = sqliteTable('trial_ips', {
  ipHash: text('ip_hash').primaryKey(),
  firstUserId: text('first_user_id').notNull().default(''),
  firstSeenAt: text('first_seen_at').notNull().default(''),
})

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull().default(''),
})

export const paymentRequests = sqliteTable('payment_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default(''),
  name: text('name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  receiptUrl: text('receipt_url').notNull().default(''),
  status: text('status').notNull().default('pending'),
  installId: text('install_id').notNull().default(''),
  licenseCode: text('license_code').notNull().default(''),
  createdAt: text('created_at').notNull(),
})

export const publishedSites = sqliteTable('published_sites', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default(''),
  html: text('html').notNull().default(''),
  createdAt: text('created_at').notNull(),
})
