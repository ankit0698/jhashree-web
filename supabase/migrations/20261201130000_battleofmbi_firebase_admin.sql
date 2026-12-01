-- ---------------------------------------------------------------------------
-- Admins are the website's Firebase admins (one login for the whole site), not
-- Supabase users: record their Firebase email instead of a profile id.
-- ---------------------------------------------------------------------------
alter table public.customs alter column created_by drop not null;
alter table public.banners alter column created_by drop not null;
alter table public.announcements alter column created_by drop not null;

alter table public.customs add column if not exists created_by_admin text;
alter table public.banners add column if not exists created_by_admin text;
alter table public.announcements add column if not exists created_by_admin text;
