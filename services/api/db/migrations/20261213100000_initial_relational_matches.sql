-- First Lighthouse API slice: normalized read model for matches and roster.
-- No application data is seeded by this migration.

CREATE TABLE members (
  id text PRIMARY KEY,
  name text NOT NULL,
  number text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  phone text,
  joined_at date,
  bio text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX members_phone_unique_idx
  ON members (phone)
  WHERE phone IS NOT NULL AND phone <> '';

CREATE TABLE media_assets (
  id text PRIMARY KEY,
  bucket text NOT NULL,
  object_key text NOT NULL UNIQUE,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  content_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE member_media (
  id text PRIMARY KEY,
  member_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  asset_id text NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('avatar', 'profile_video', 'gallery')),
  sort_order integer NOT NULL DEFAULT 0,
  title text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX member_media_one_avatar_idx
  ON member_media (member_id)
  WHERE role = 'avatar';

CREATE TABLE matches (
  id text PRIMARY KEY,
  title text NOT NULL,
  status text NOT NULL CHECK (status IN ('upcoming', 'live', 'completed')),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  signup_deadline timestamptz NOT NULL,
  location text NOT NULL,
  max_players integer NOT NULL CHECK (max_players BETWEEN 2 AND 500),
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at > start_at),
  CHECK (signup_deadline <= start_at)
);

CREATE INDEX matches_status_start_at_idx ON matches (status, start_at DESC);
CREATE INDEX matches_signup_deadline_idx ON matches (signup_deadline);

CREATE TABLE match_tags (
  match_id text NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  tag text NOT NULL CHECK (length(tag) BETWEEN 1 AND 40),
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, tag)
);

CREATE TABLE match_media (
  id text PRIMARY KEY,
  match_id text NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  asset_id text NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('cover', 'gallery', 'video')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX match_media_one_cover_idx
  ON match_media (match_id)
  WHERE role = 'cover';

CREATE TABLE match_signups (
  match_id text NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  member_id text NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('signed', 'cancelled')),
  signed_at timestamptz NOT NULL,
  cancelled_at timestamptz,
  PRIMARY KEY (match_id, member_id),
  CHECK ((status = 'signed' AND cancelled_at IS NULL) OR (status = 'cancelled' AND cancelled_at IS NOT NULL))
);

CREATE INDEX match_signups_member_status_idx
  ON match_signups (member_id, status, match_id);
