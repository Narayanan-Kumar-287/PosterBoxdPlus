-- Poster images live in D1 instead of R2: one row per post, removed with it.
-- D1 caps a value at 2 MB, so the Worker accepts images up to 1.9 MB.
CREATE TABLE post_images (
  image_key    TEXT PRIMARY KEY,
  post_id      TEXT NOT NULL UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  bytes        BLOB NOT NULL
);
