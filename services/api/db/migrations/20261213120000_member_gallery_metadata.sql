ALTER TABLE members
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0);

ALTER TABLE media_assets
  ADD COLUMN checksum text;

ALTER TABLE member_media
  ADD COLUMN thumbnail_asset_id text REFERENCES media_assets(id) ON DELETE RESTRICT;

CREATE INDEX members_active_sort_order_idx
  ON members (is_active, sort_order, number, id);

CREATE INDEX member_media_role_sort_order_idx
  ON member_media (member_id, role, sort_order, id);
