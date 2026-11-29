ALTER TABLE chat_sessions ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
CREATE INDEX IF NOT EXISTS chat_sessions_status_idx ON chat_sessions(status);
