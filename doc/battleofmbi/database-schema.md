## Table `survey_applications`

Roots & Reels Season 2 content creator application form submissions.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `full_name` | `text` |  |
| `contact_number` | `text` |  |
| `email` | `text` |  |
| `primary_niche` | `text` |  |
| `primary_niche_other` | `text` |  Nullable |
| `primary_platform` | `text` |  |
| `instagram_handle` | `text` |  Nullable |
| `instagram_followers` | `int4` |  Nullable |
| `youtube_channel` | `text` |  Nullable |
| `youtube_subscribers` | `int4` |  Nullable |
| `facebook_page` | `text` |  Nullable |
| `content_unique` | `text` |  |
| `brand_benefit` | `text` |  |
| `brand_integration_style` | `text` |  |
| `has_sponsored_work` | `bool` |  |
| `sample_promo_links` | `text` |  Nullable |
| `why_participate` | `text` |  |
| `status` | `text` |  |
| `source` | `text` |  |

## Table `event_registrations`

Roots & Reels Season 2 paid event registrations and ticket codes.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `full_name` | `text` |  |
| `contact_number` | `text` |  |
| `email` | `text` |  |
| `age_group` | `text` |  |
| `city` | `text` |  |
| `district` | `text` |  |
| `state` | `text` |  |
| `attendee_type` | `text` |  |
| `attendee_type_other` | `text` |  Nullable |
| `coming_with` | `text` |  |
| `interests` | `_text` |  |
| `heard_from` | `text` |  |
| `heard_from_other` | `text` |  Nullable |
| `amount_paise` | `int4` |  |
| `currency` | `text` |  |
| `passes_count` | `int4` |  |
| `promo` | `text` |  |
| `bogo_slot` | `int4` |  Nullable |
| `status` | `text` |  |
| `razorpay_order_id` | `text` |  Nullable |
| `razorpay_payment_id` | `text` |  Nullable |
| `razorpay_signature` | `text` |  Nullable |
| `paid_at` | `timestamptz` |  Nullable |
| `registration_code` | `text` |  Nullable |
| `ticket_token` | `text` |  |
| `source` | `text` |  |
| `registration_code_guest` | `text` |  Nullable |

## Table `sama_creator_applications`

Let's Play Sama creator form. Event 21 Nov 2026, Madhubani Sadar. Organised by Jhashree Productions Pvt. Ltd.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `full_name` | `text` |  |
| `contact_number` | `text` |  |
| `email` | `text` |  |
| `address` | `text` |  |
| `content_type` | `text` |  |
| `instagram_username` | `text` |  |
| `instagram_followers` | `int4` |  |
| `facebook_link` | `text` |  Nullable |
| `facebook_followers` | `int4` |  Nullable |
| `youtube_link` | `text` |  Nullable |
| `youtube_subscribers` | `int4` |  Nullable |
| `wants_to_promote_culture` | `bool` |  |
| `promote_culture_how` | `text` |  Nullable |
| `promote_culture_why` | `text` |  Nullable |
| `knows_sama_chakewa` | `bool` |  |
| `wants_to_join_event` | `bool` |  |
| `interested_in_campaign` | `bool` |  |
| `status` | `text` |  |
| `source` | `text` |  |

## Table `profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `role` | `text` |  |
| `team_name` | `text` |  Nullable |
| `captain_name` | `text` |  Nullable |
| `whatsapp_number` | `text` |  Nullable |
| `avatar_url` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `team_stats`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `profile_id` | `uuid` | Primary |
| `custom_matches_played` | `int4` |  |
| `custom_place_1` | `int4` |  |
| `custom_place_2` | `int4` |  |
| `custom_place_3` | `int4` |  |
| `tournament_matches_played` | `int4` |  |
| `tournament_place_1` | `int4` |  |
| `tournament_place_2` | `int4` |  |
| `tournament_place_3` | `int4` |  |
| `tournaments_played` | `int4` |  |
| `tournament_titles` | `int4` |  |
| `updated_at` | `timestamptz` |  |
| `custom_points` | `int4` |  |

## Table `team_members`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `profile_id` | `uuid` |  |
| `ingame_name` | `text` |  |
| `ingame_id` | `text` |  |
| `real_name` | `text` |  Nullable |
| `is_captain` | `bool` |  |
| `sort_order` | `int4` |  |

## Table `maps`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `slug` | `text` |  Unique |
| `name` | `text` |  Unique |
| `size_label` | `text` |  |
| `description` | `text` |  |
| `image_asset` | `text` |  |

## Table `announcements`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `body` | `text` |  |
| `is_active` | `bool` |  |
| `created_by` | `uuid` |  |
| `created_at` | `timestamptz` |  |

## Table `customs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `title` | `text` |  |
| `map_id` | `uuid` |  |
| `entry_fee_inr` | `int4` |  |
| `scheduled_at` | `timestamptz` |  |
| `room_id` | `text` |  Nullable |
| `room_password` | `text` |  Nullable |
| `room_published_at` | `timestamptz` |  Nullable |
| `max_teams` | `int4` |  |
| `status` | `text` |  |
| `created_by` | `uuid` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `registration_closes_minutes` | `int4` |  |
| `team_size` | `text` |  |
| `perspective` | `text` |  |
| `advanced_room` | `bool` |  |
| `description` | `text` |  Nullable |

## Table `custom_payments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `custom_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `amount_inr` | `int4` |  |
| `razorpay_order_id` | `text` |  Unique |
| `razorpay_payment_id` | `text` |  Nullable |
| `status` | `text` |  |
| `created_at` | `timestamptz` |  |
| `paid_at` | `timestamptz` |  Nullable |

## Table `custom_entries`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `custom_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `payment_id` | `uuid` |  Nullable Unique |
| `joined_at` | `timestamptz` |  |

## Table `custom_entry_members`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `entry_id` | `uuid` |  |
| `ingame_name` | `text` |  |
| `ingame_id` | `text` |  |
| `real_name` | `text` |  Nullable |
| `is_captain` | `bool` |  |

## Table `custom_results`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `custom_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `placement` | `int4` |  |
| `points` | `int4` |  |

## Table `tournaments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `title` | `text` |  |
| `description` | `text` |  Nullable |
| `registration_closes_at` | `timestamptz` |  |
| `status` | `text` |  |
| `current_stage_number` | `int4` |  Nullable |
| `created_by` | `uuid` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `team_size` | `text` |  |
| `perspective` | `text` |  |
| `advanced_room` | `bool` |  |
| `entry_fee_inr` | `int4` |  |
| `image_path` | `text` |  Nullable |

## Table `tournament_entries`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `tournament_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `registered_at` | `timestamptz` |  |
| `withdrawn_at` | `timestamptz` |  Nullable |
| `payment_id` | `uuid` |  Nullable Unique |

## Table `tournament_stages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `tournament_id` | `uuid` |  |
| `stage_number` | `int4` |  |
| `name` | `text` |  |
| `promote_count` | `int4` |  |
| `status` | `text` |  |

## Table `tournament_groups`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `stage_id` | `uuid` |  |
| `name` | `text` |  |
| `sort_order` | `int4` |  |

## Table `tournament_group_teams`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `group_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `qualified_from_group_id` | `uuid` |  Nullable |

## Table `tournament_matches`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `group_id` | `uuid` |  |
| `match_number` | `int4` |  |
| `scheduled_at` | `timestamptz` |  |
| `map_id` | `uuid` |  |
| `room_id` | `text` |  Nullable |
| `room_password` | `text` |  Nullable |
| `room_published_at` | `timestamptz` |  Nullable |
| `results_saved_at` | `timestamptz` |  Nullable |

## Table `tournament_match_results`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `match_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `placement` | `int4` |  |
| `kills` | `int4` |  |
| `placement_points` | `int4` |  |
| `total_points` | `int4` |  |

## Table `banners`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `image_path` | `text` |  |
| `tournament_id` | `uuid` |  Nullable |
| `is_active` | `bool` |  |
| `created_by` | `uuid` |  |
| `created_at` | `timestamptz` |  |

## Table `bans`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `profile_id` | `uuid` |  |
| `banned_by` | `uuid` |  |
| `reason` | `text` |  Nullable |
| `source_custom_id` | `uuid` |  Nullable |
| `source_tournament_id` | `uuid` |  Nullable |
| `banned_at` | `timestamptz` |  |
| `lifted_at` | `timestamptz` |  Nullable |
| `lifted_by` | `uuid` |  Nullable |

## Table `error_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `user_id` | `uuid` |  Nullable |
| `user_role` | `text` |  Nullable |
| `severity` | `text` |  |
| `source` | `text` |  |
| `action` | `text` |  |
| `screen` | `text` |  Nullable |
| `message` | `text` |  |
| `error_type` | `text` |  Nullable |
| `error_code` | `text` |  Nullable |
| `stack_trace` | `text` |  Nullable |
| `platform` | `text` |  |
| `app_version` | `text` |  Nullable |
| `os_version` | `text` |  Nullable |
| `device_info` | `text` |  Nullable |
| `extra` | `jsonb` |  |

## Table `tournament_payments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `tournament_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `amount_inr` | `int4` |  |
| `razorpay_order_id` | `text` |  Unique |
| `razorpay_payment_id` | `text` |  Nullable |
| `status` | `text` |  |
| `created_at` | `timestamptz` |  |
| `paid_at` | `timestamptz` |  Nullable |

## RLS Policies

### `survey_applications`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Anyone can submit survey applications` | INSERT | anon, authenticated | PERMISSIVE | — | `true` |

### `sama_creator_applications`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Anyone can submit sama creator applications` | INSERT | anon, authenticated | PERMISSIVE | — | `true` |

### `profiles`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read profiles` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Users update their own profile` | UPDATE | authenticated | PERMISSIVE | `(id = ( SELECT auth.uid() AS uid))` | `(id = ( SELECT auth.uid() AS uid))` |

### `team_stats`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read team stats` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `maps`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read maps` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `announcements`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read announcements` | SELECT | authenticated | PERMISSIVE | `(is_active OR private.is_admin())` | — |
| `Admins manage announcements` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `(private.is_admin() AND (created_by = ( SELECT auth.uid() AS uid)))` |

### `customs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read customs` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage customs` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `bans`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Admins read bans` | SELECT | authenticated | PERMISSIVE | `private.is_admin()` | — |
| `Admins manage bans` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `custom_payments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Users read their own payments` | SELECT | authenticated | PERMISSIVE | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` | — |
| `Users start their own payment` | INSERT | authenticated | PERMISSIVE | — | `((profile_id = ( SELECT auth.uid() AS uid)) AND (status = 'created'::text) AND (NOT (EXISTS ( SELECT 1    FROM bans   WHERE ((bans.profile_id = ( SELECT auth.uid() AS uid)) AND (bans.lifted_at IS NULL))))) AND (amount_inr = ( SELECT customs.entry_fee_inr    FROM customs   WHERE ((customs.id = custom_payments.custom_id) AND (customs.status = 'scheduled'::text)))))` |

### `custom_entries`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read custom entries` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `custom_entry_members`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Teams and admins read entry rosters` | SELECT | authenticated | PERMISSIVE | `(private.is_admin() OR (EXISTS ( SELECT 1    FROM custom_entries entries   WHERE ((entries.id = custom_entry_members.entry_id) AND (entries.profile_id = ( SELECT auth.uid() AS uid))))))` | — |

### `custom_results`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read custom results` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage custom results` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournaments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournaments` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage tournaments` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournament_entries`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournament entries` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Teams withdraw before the tournament starts` | UPDATE | authenticated | PERMISSIVE | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` |
| `Teams register for an open tournament` | INSERT | authenticated | PERMISSIVE | — | `((profile_id = ( SELECT auth.uid() AS uid)) AND (withdrawn_at IS NULL) AND (payment_id IS NULL) AND (NOT (EXISTS ( SELECT 1    FROM bans   WHERE ((bans.profile_id = ( SELECT auth.uid() AS uid)) AND (bans.lifted_at IS NULL))))) AND (EXISTS ( SELECT 1    FROM tournaments   WHERE ((tournaments.id = tournament_entries.tournament_id) AND (tournaments.status = 'registration_open'::text) AND (tournaments.registration_closes_at > now()) AND (tournaments.entry_fee_inr = 0)))))` |

### `banners`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Admins manage banners` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |
| `Signed-in users read the active banner` | SELECT | authenticated | PERMISSIVE | `(is_active OR private.is_admin())` | — |

### `tournament_stages`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournament stages` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage tournament stages` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournament_groups`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournament groups` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage tournament groups` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournament_group_teams`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read group teams` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage group teams` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournament_matches`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournament matches` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage tournament matches` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `tournament_match_results`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read tournament results` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Admins manage tournament results` | ALL | authenticated | PERMISSIVE | `private.is_admin()` | `private.is_admin()` |

### `error_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users insert their own error logs` | INSERT | authenticated | PERMISSIVE | — | `((user_id = ( SELECT auth.uid() AS uid)) AND ((user_role IS NULL) OR (user_role = ( SELECT profiles.role    FROM profiles   WHERE (profiles.id = ( SELECT auth.uid() AS uid))))))` |
| `Signed-out clients insert login failures` | INSERT | anon | PERMISSIVE | — | `((user_id IS NULL) AND (user_role IS NULL))` |
| `Admins read error logs` | SELECT | authenticated | PERMISSIVE | `private.is_admin()` | — |

### `team_members`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Signed-in users read team rosters` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `Users write their own roster` | INSERT | authenticated | PERMISSIVE | — | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` |
| `Users update their own roster` | UPDATE | authenticated | PERMISSIVE | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` |
| `Users delete their own roster` | DELETE | authenticated | PERMISSIVE | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` | — |

### `tournament_payments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `Teams read own tournament payments` | SELECT | authenticated | PERMISSIVE | `((profile_id = ( SELECT auth.uid() AS uid)) OR private.is_admin())` | — |
| `Teams start a tournament payment` | INSERT | authenticated | PERMISSIVE | — | `((profile_id = ( SELECT auth.uid() AS uid)) AND (status = 'created'::text) AND (NOT (EXISTS ( SELECT 1    FROM bans   WHERE ((bans.profile_id = ( SELECT auth.uid() AS uid)) AND (bans.lifted_at IS NULL))))) AND (EXISTS ( SELECT 1    FROM tournaments   WHERE ((tournaments.id = tournament_payments.tournament_id) AND (tournaments.status = 'registration_open'::text) AND (tournaments.registration_closes_at > now()) AND (tournaments.entry_fee_inr >= 1) AND (tournaments.entry_fee_inr = tournament_payments.amount_inr)))))` |

