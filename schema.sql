-- One Dish Party portal: database schema (PostgreSQL / Neon).
-- Run once on a new database, e.g. in the Neon SQL Editor.

CREATE TABLE IF NOT EXISTS events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  event_date  date,
  venue       text,
  is_open     boolean NOT NULL DEFAULT true,
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_email  text NOT NULL,
  name        text NOT NULL,
  item        text NOT NULL,
  wish        text,
  location    text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_email)
);
CREATE INDEX IF NOT EXISTS entries_event_idx ON entries (event_id);

CREATE TABLE IF NOT EXISTS wish_votes (
  event_id    uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  wish_key    text NOT NULL,
  user_email  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, wish_key, user_email)
);
