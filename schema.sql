-- saas-d1 schema — playlists for the UnstuntedSFX SaaS remake
CREATE TABLE IF NOT EXISTS playlists (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  cover_image TEXT,                 -- uploaded album art (data URL) or NULL
  color       TEXT,                 -- JSON ["#c1","#c2"] gradient fallback
  covers      TEXT,                 -- JSON [i,i,i,i] mosaic indices fallback
  q           TEXT DEFAULT '',      -- search query the playlist maps to
  count       INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_playlists_updated ON playlists(updated_at DESC);

-- saved sounds inside a playlist (ready for the next step; not required yet)
CREATE TABLE IF NOT EXISTS playlist_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  playlist_id TEXT NOT NULL,
  sound_file  TEXT NOT NULL,
  sound_name  TEXT,
  category    TEXT,
  added_at    INTEGER NOT NULL,
  FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_items_playlist ON playlist_items(playlist_id);

-- default starter playlists (seed once; ignored if ids already exist)
INSERT OR IGNORE INTO playlists (id,name,cover_image,color,covers,q,count,created_at,updated_at) VALUES
 ('pl_cinematic','Cinematic Hits',NULL,'["#ef4444","#7f1d1d"]','[1,5,6,3]','cinematic impact',15, 1719446400000, 1719529200000),
 ('pl_ui','UI & Notifications',NULL,'["#10b981","#064e3b"]','[7,4,0,2]','notification',31, 1719446400000, 1719442800000),
 ('pl_cozy','Cozy Vlog',NULL,'["#f59e0b","#7c2d12"]','[3,4,5,1]','ambience',12, 1719446400000, 1719273600000),
 ('pl_horror','Horror Night',NULL,'["#7c3aed","#3b0764"]','[5,1,6,0]','horror',24, 1719446400000, 1719014400000);

-- Drive — per-user folder/file tree. Each row is either a folder (r2_key
-- NULL) or a file (r2_key points at the blob in the R2 "drives" bucket, at
-- key `${owner_uid}/${id}`). Hierarchy lives here, not in R2 — R2 has no
-- real directories, and this lets rename/move be a plain UPDATE instead of
-- a copy+delete of the underlying object. owner_uid is the Firebase uid;
-- every query is scoped to it, so a user only ever sees their own rows.
-- AI Edit projects: private per-account video edits. The video blob lives in
-- R2 (referenced by drive_items via video_item_id); `state` holds the full
-- edit JSON (segments, fx, cuts, captions, transcript/word timings, analysis).
CREATE TABLE IF NOT EXISTS aiedit_projects (
  id            TEXT PRIMARY KEY,
  owner_uid     TEXT NOT NULL,
  title         TEXT NOT NULL DEFAULT 'Untitled edit',
  video_item_id TEXT,                    -- drive_items.id of the source video (owner-private R2)
  thumb         TEXT,                    -- small data-URL poster frame
  state         TEXT,                    -- JSON edit state
  duration      REAL NOT NULL DEFAULT 0,
  counted       INTEGER NOT NULL DEFAULT 0,  -- 1 once this edit's minutes were billed to monthly usage
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_aiedit_owner ON aiedit_projects (owner_uid, updated_at DESC);
-- Existing databases created before `counted` existed: run once (ignore "duplicate column" if already applied):
--   ALTER TABLE aiedit_projects ADD COLUMN counted INTEGER NOT NULL DEFAULT 0;

-- Monthly AI-Edit usage meter — one row per (account, UTC month 'YYYY-MM').
-- Read/written by functions/_lib/plans.js (getUsage / addAiEditSeconds).
CREATE TABLE IF NOT EXISTS usage (
  owner_uid       TEXT NOT NULL,
  period          TEXT NOT NULL,             -- 'YYYY-MM' (UTC)
  ai_edit_seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_uid, period)
);

-- Cached Firebase profile (display name + photo) per account, so any page
-- that lists another account (team rosters, audit log, etc.) can show their
-- real name/avatar instead of an invite-time snapshot. Upserted on every
-- verified /api/me call — see functions/api/me.js.
CREATE TABLE IF NOT EXISTS user_profiles (
  uid         TEXT PRIMARY KEY,
  email       TEXT,
  name        TEXT,
  picture     TEXT,
  updated_at  INTEGER NOT NULL
);

-- Stripe subscription entitlements — one row per account (Firebase uid).
-- Written by /api/billing/webhook; read by /api/billing/status to unlock features.
CREATE TABLE IF NOT EXISTS subscriptions (
  owner_uid              TEXT PRIMARY KEY,
  plan                   TEXT NOT NULL DEFAULT 'free',
  status                 TEXT,
  stripe_customer_id     TEXT,
  stripe_subscription_id TEXT,
  price_id               TEXT,
  seats                  INTEGER DEFAULT 1,
  current_period_end     INTEGER,
  updated_at             INTEGER
);

CREATE TABLE IF NOT EXISTS drive_items (
  id          TEXT PRIMARY KEY,
  owner_uid   TEXT NOT NULL,
  parent_id   TEXT,                    -- NULL = item lives at "My Drive" root
  type        TEXT NOT NULL CHECK (type IN ('folder','file')),
  name        TEXT NOT NULL,
  mime        TEXT,
  size        INTEGER NOT NULL DEFAULT 0,
  r2_key      TEXT,
  starred     INTEGER NOT NULL DEFAULT 0,
  trashed     INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_drive_owner_parent  ON drive_items(owner_uid, parent_id);
CREATE INDEX IF NOT EXISTS idx_drive_owner_trashed ON drive_items(owner_uid, trashed);
CREATE INDEX IF NOT EXISTS idx_drive_owner_starred ON drive_items(owner_uid, starred);

-- =====================================================================
-- TEAM WORKSPACE  — everything below is team-owned and completely
-- separate from the per-user personal tables above. A user only ever
-- touches these rows through functions/_lib/teamAuth.js, which verifies
-- Firebase identity AND team membership AND role AND plan entitlement.
-- Team-owned data is never mixed with personal data.
-- =====================================================================

-- A workspace. Created when an account with a team plan starts a team.
CREATE TABLE IF NOT EXISTS teams (
  id                  TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  slug                TEXT,
  owner_uid           TEXT NOT NULL,
  plan                TEXT NOT NULL DEFAULT 'team_starter',
  status              TEXT NOT NULL DEFAULT 'active',   -- active | suspended | canceled
  storage_quota_bytes INTEGER,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teams_owner   ON teams(owner_uid);
CREATE INDEX IF NOT EXISTS idx_teams_updated ON teams(updated_at DESC);

-- Membership + role. `uid` is NULL for invited-but-not-yet-joined people
-- (accepted through a private invite link). The plan buyer is owner/admin;
-- invited roles are editor|reviewer|client|viewer. Legacy admin rows may exist.
CREATE TABLE IF NOT EXISTS team_members (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  uid         TEXT,
  email       TEXT NOT NULL,
  name        TEXT,
  role        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'invited',  -- invited | active | removed
  invite_token TEXT,                            -- private accept-link token
  invite_expires_at INTEGER,                    -- invite expiry, ms since epoch
  accepted_at INTEGER,
  invited_by  TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_team_email ON team_members(team_id, email);
CREATE INDEX IF NOT EXISTS idx_team_members_uid     ON team_members(uid);
CREATE INDEX IF NOT EXISTS idx_team_members_team    ON team_members(team_id, status);
CREATE INDEX IF NOT EXISTS idx_team_members_updated ON team_members(updated_at DESC);

-- Shared project spaces. statuses: active|in_review|changes_requested|approved|archived.
CREATE TABLE IF NOT EXISTS team_projects (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  name        TEXT NOT NULL,
  client      TEXT,
  status      TEXT NOT NULL DEFAULT 'active',
  lead_uid    TEXT,
  due_at      INTEGER,
  created_by  TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_team_projects_team    ON team_projects(team_id, status);
CREATE INDEX IF NOT EXISTS idx_team_projects_updated ON team_projects(team_id, updated_at DESC);

-- Optional per-project access grants (project-level roles).
CREATE TABLE IF NOT EXISTS team_project_members (
  team_id     TEXT NOT NULL,
  project_id  TEXT NOT NULL,
  uid         TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'editor',
  PRIMARY KEY (project_id, uid)
);
CREATE INDEX IF NOT EXISTS idx_tpm_team ON team_project_members(team_id);
CREATE INDEX IF NOT EXISTS idx_tpm_uid  ON team_project_members(uid);

-- Team-owned Drive (footage, sound bins, exports). R2 key: teams/${team_id}/${id}.
CREATE TABLE IF NOT EXISTS team_drive_items (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  project_id  TEXT,
  uploaded_by TEXT NOT NULL,
  parent_id   TEXT,
  type        TEXT NOT NULL CHECK (type IN ('folder','file')),
  name        TEXT NOT NULL,
  mime        TEXT,
  size        INTEGER NOT NULL DEFAULT 0,
  r2_key      TEXT,
  starred     INTEGER NOT NULL DEFAULT 0,
  trashed     INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tdrive_team_parent  ON team_drive_items(team_id, parent_id);
CREATE INDEX IF NOT EXISTS idx_tdrive_team_project ON team_drive_items(team_id, project_id);
CREATE INDEX IF NOT EXISTS idx_tdrive_team_trashed ON team_drive_items(team_id, trashed);
CREATE INDEX IF NOT EXISTS idx_tdrive_updated      ON team_drive_items(team_id, updated_at DESC);

-- Team sound bins / playlists.
CREATE TABLE IF NOT EXISTS team_playlists (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  project_id  TEXT,
  name        TEXT NOT NULL,
  description TEXT,
  created_by  TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tplaylists_team    ON team_playlists(team_id);
CREATE INDEX IF NOT EXISTS idx_tplaylists_project ON team_playlists(team_id, project_id);
CREATE INDEX IF NOT EXISTS idx_tplaylists_updated ON team_playlists(team_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS team_playlist_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  playlist_id TEXT NOT NULL,
  sound_url   TEXT NOT NULL,
  sound_name  TEXT,
  category    TEXT,
  added_by    TEXT,
  added_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tplaylist_items ON team_playlist_items(playlist_id);

-- Review/approval workflow — threads per project/version, timecoded comments.
CREATE TABLE IF NOT EXISTS review_threads (
  id            TEXT PRIMARY KEY,
  team_id       TEXT NOT NULL,
  project_id    TEXT NOT NULL,
  title         TEXT NOT NULL,
  version_label TEXT,
  status        TEXT NOT NULL DEFAULT 'open',  -- open | approved | changes_requested | resolved
  created_by    TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_threads_team    ON review_threads(team_id, status);
CREATE INDEX IF NOT EXISTS idx_review_threads_project ON review_threads(team_id, project_id);
CREATE INDEX IF NOT EXISTS idx_review_threads_updated ON review_threads(team_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS review_comments (
  id          TEXT PRIMARY KEY,
  thread_id   TEXT NOT NULL,
  team_id     TEXT NOT NULL,
  project_id  TEXT NOT NULL,
  author_uid  TEXT,
  author_name TEXT,
  timecode    REAL,
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',   -- open | resolved
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_comments_thread  ON review_comments(thread_id);
CREATE INDEX IF NOT EXISTS idx_review_comments_project ON review_comments(team_id, project_id);

-- Immutable-ish audit trail for manager visibility & compliance.
CREATE TABLE IF NOT EXISTS team_audit_log (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  actor_uid   TEXT,
  action      TEXT NOT NULL,
  entity_type TEXT,
  entity_id   TEXT,
  metadata    TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_team_audit_team    ON team_audit_log(team_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_audit_entity  ON team_audit_log(team_id, entity_type, entity_id);

-- License / export receipts — proof of what was used & downloaded, per team.
CREATE TABLE IF NOT EXISTS team_license_events (
  id           TEXT PRIMARY KEY,
  team_id      TEXT NOT NULL,
  project_id   TEXT,
  actor_uid    TEXT NOT NULL,
  asset_url    TEXT NOT NULL,
  asset_name   TEXT,
  license_type TEXT,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_team_license_team    ON team_license_events(team_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_license_project ON team_license_events(team_id, project_id);
