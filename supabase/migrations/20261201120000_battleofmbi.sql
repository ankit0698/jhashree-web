-- Battle of MBI (BGMI custom matches) on the website.
-- Adds Find Team slots/merging, unlimited rosters, uncapped result ranks,
-- banner caption, refunds, 5-minute registration close, and server-only
-- booking/confirmation functions used by the Next.js API routes.

-- ---------------------------------------------------------------------------
-- customs: Find Team switch + 5-minute closing option
-- ---------------------------------------------------------------------------
alter table public.customs
  add column if not exists find_team_enabled boolean not null default false;

alter table public.customs
  drop constraint if exists customs_registration_closes_minutes_check;
alter table public.customs
  add constraint customs_registration_closes_minutes_check
  check (registration_closes_minutes = any (array[5, 15, 30, 45, 60, 120]));

grant select (find_team_enabled) on public.customs to authenticated;

-- ---------------------------------------------------------------------------
-- team_members: players can keep as many players as they like in their roster
-- ---------------------------------------------------------------------------
drop trigger if exists team_members_limit on public.team_members;
drop function if exists private.limit_team_members();

-- ---------------------------------------------------------------------------
-- custom_slots: one lobby slot (team) per match; Find Team merges several
-- registrations (custom_entries) into one slot.
-- ---------------------------------------------------------------------------
create table if not exists public.custom_slots (
  id uuid primary key default gen_random_uuid(),
  custom_id uuid not null references public.customs (id) on delete cascade,
  team_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists custom_slots_custom_id_idx
  on public.custom_slots (custom_id);

alter table public.custom_slots enable row level security;

grant select on table public.custom_slots to authenticated;
grant all on table public.custom_slots to service_role;

create policy "Signed-in users read custom slots"
  on public.custom_slots for select to authenticated using (true);

alter table public.custom_entries
  add column if not exists slot_id uuid references public.custom_slots (id) on delete cascade,
  add column if not exists open_for_recruitment boolean not null default false;

-- Backfill: every existing entry becomes its own slot.
do $$
declare
  entry record;
  new_slot uuid;
begin
  for entry in
    select entries.id, entries.custom_id, entries.joined_at,
           coalesce(nullif(trim(profiles.team_name), ''), 'Team') as team_name
    from public.custom_entries entries
    left join public.profiles profiles on profiles.id = entries.profile_id
    where entries.slot_id is null
  loop
    insert into public.custom_slots (custom_id, team_name, created_at)
    values (entry.custom_id, entry.team_name, entry.joined_at)
    returning id into new_slot;

    update public.custom_entries set slot_id = new_slot where id = entry.id;
  end loop;
end;
$$;

alter table public.custom_entries alter column slot_id set not null;

create index if not exists custom_entries_slot_id_idx
  on public.custom_entries (slot_id);

-- Capacity is now counted in slots, not registrations (merges share a slot).
drop trigger if exists custom_entries_capacity on public.custom_entries;

create or replace function private.enforce_custom_capacity() returns trigger
  language plpgsql security definer
  set search_path to ''
  as $$
declare
  max_allowed int;
  taken int;
begin
  select max_teams into strict max_allowed
  from public.customs
  where id = new.custom_id
  for update;

  select count(*)::int into taken
  from public.custom_slots
  where custom_id = new.custom_id;

  if taken >= max_allowed then
    raise exception 'BGMI_FULL' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists custom_slots_capacity on public.custom_slots;
create trigger custom_slots_capacity
  before insert on public.custom_slots
  for each row execute function private.enforce_custom_capacity();

-- ---------------------------------------------------------------------------
-- custom_results: one row per slot, as many ranks as the admin taps
-- ---------------------------------------------------------------------------
drop trigger if exists custom_results_stats on public.custom_results;

alter table public.custom_results
  add column if not exists slot_id uuid references public.custom_slots (id) on delete cascade;

update public.custom_results results
set slot_id = entries.slot_id
from public.custom_entries entries
where entries.custom_id = results.custom_id
  and entries.profile_id = results.profile_id
  and results.slot_id is null;

delete from public.custom_results where slot_id is null;

alter table public.custom_results alter column slot_id set not null;

alter table public.custom_results
  drop constraint if exists custom_results_custom_id_profile_id_fkey,
  drop constraint if exists custom_results_custom_id_profile_id_key,
  drop constraint if exists custom_results_placement_check;

alter table public.custom_results drop column if exists profile_id;

alter table public.custom_results
  add constraint custom_results_placement_check check (placement >= 1),
  add constraint custom_results_custom_id_slot_id_key unique (custom_id, slot_id);

-- Stats: custom results now join entries through the shared slot.
CREATE OR REPLACE FUNCTION "private"."recalculate_team_stats"("target" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.team_stats (profile_id)
  values (target)
  on conflict (profile_id) do nothing;

  update public.team_stats
  set
    custom_matches_played = custom_totals.played,
    custom_place_1 = custom_totals.place_1,
    custom_place_2 = custom_totals.place_2,
    custom_place_3 = custom_totals.place_3,
    custom_points = custom_totals.points,
    tournament_matches_played = (
      select count(*)
      from public.tournament_matches matches
      join public.tournament_group_teams group_teams
        on group_teams.group_id = matches.group_id
      where group_teams.profile_id = target
        and matches.results_saved_at is not null
    ),
    tournament_place_1 = (
      select count(*)
      from public.tournament_match_results results
      where results.profile_id = target
        and results.placement = 1
    ),
    tournament_place_2 = (
      select count(*)
      from public.tournament_match_results results
      where results.profile_id = target
        and results.placement = 2
    ),
    tournament_place_3 = (
      select count(*)
      from public.tournament_match_results results
      where results.profile_id = target
        and results.placement = 3
    ),
    tournaments_played = (
      select count(*)
      from public.tournament_entries entries
      join public.tournaments tournaments on tournaments.id = entries.tournament_id
      where entries.profile_id = target
        and entries.withdrawn_at is null
        and tournaments.status = 'completed'
    ),
    tournament_titles = (
      with finals as (
        select tournaments.id as tournament_id, max(stages.stage_number) as stage_number
        from public.tournaments tournaments
        join public.tournament_stages stages on stages.tournament_id = tournaments.id
        where tournaments.status = 'completed'
        group by tournaments.id
      ),
      scores as (
        select
          finals.tournament_id,
          group_teams.profile_id,
          coalesce(sum(results.total_points), 0) as points,
          coalesce(sum(case when results.placement = 1 then 1 else 0 end), 0) as chicken_dinners,
          coalesce(sum(results.kills), 0) as kills
        from finals
        join public.tournament_stages stages
          on stages.tournament_id = finals.tournament_id
         and stages.stage_number = finals.stage_number
        join public.tournament_groups groups on groups.stage_id = stages.id
        join public.tournament_group_teams group_teams on group_teams.group_id = groups.id
        left join public.tournament_matches matches on matches.group_id = groups.id
        left join public.tournament_match_results results
          on results.match_id = matches.id
         and results.profile_id = group_teams.profile_id
        group by finals.tournament_id, group_teams.profile_id
      ),
      ranked as (
        select
          tournament_id,
          profile_id,
          row_number() over (
            partition by tournament_id
            order by points desc, chicken_dinners desc, kills desc, profile_id
          ) as place
        from scores
      )
      select count(*)
      from ranked
      where profile_id = target
        and place = 1
    ),
    updated_at = now()
  from (
    select
      count(*) filter (where customs.status = 'completed')::int as played,
      count(*) filter (
        where customs.status = 'completed' and results.placement = 1
      )::int as place_1,
      count(*) filter (
        where customs.status = 'completed' and results.placement = 2
      )::int as place_2,
      count(*) filter (
        where customs.status = 'completed' and results.placement = 3
      )::int as place_3,
      coalesce(
        sum(results.points) filter (where customs.status = 'completed'),
        0
      )::int as points
    from public.custom_entries entries
    join public.customs customs on customs.id = entries.custom_id
    left join public.custom_results results
      on results.custom_id = entries.custom_id
     and results.slot_id = entries.slot_id
    where entries.profile_id = target
  ) as custom_totals
  where public.team_stats.profile_id = target;
end;
$$;


create or replace function private.touch_slot_stats() returns trigger
  language plpgsql security definer
  set search_path to ''
  as $$
declare
  team_id uuid;
begin
  for team_id in
    select profile_id
    from public.custom_entries
    where slot_id in (new.slot_id, old.slot_id)
  loop
    perform private.recalculate_team_stats(team_id);
  end loop;
  return null;
end;
$$;

create trigger custom_results_stats
  after insert or delete or update on public.custom_results
  for each row execute function private.touch_slot_stats();

-- ---------------------------------------------------------------------------
-- custom_payments: roster snapshot for webhook completion + refunds.
-- Payments are created only by the server (service role).
-- ---------------------------------------------------------------------------
alter table public.custom_payments
  add column if not exists member_ids uuid[] not null default '{}',
  add column if not exists open_for_recruitment boolean not null default false,
  add column if not exists razorpay_refund_id text,
  add column if not exists refund_reason text,
  add column if not exists refunded_at timestamptz;

alter table public.custom_payments
  drop constraint if exists custom_payments_status_check;
alter table public.custom_payments
  add constraint custom_payments_status_check
  check (status = any (array['created', 'paid', 'failed', 'refund_pending', 'refunded', 'refund_failed']));

create index if not exists custom_payments_custom_id_idx
  on public.custom_payments (custom_id);

drop policy if exists "Users start their own payment" on public.custom_payments;
revoke insert on table public.custom_payments from authenticated;

-- ---------------------------------------------------------------------------
-- banners: caption text shown with the winner image
-- ---------------------------------------------------------------------------
alter table public.banners add column if not exists caption text;

-- ---------------------------------------------------------------------------
-- Booking: called only by the server (service role) inside confirm.
-- Validates the match, roster and capacity; merges into an open slot when the
-- captain opted into Find Team (exact fit first, then the largest gap, FCFS).
-- ---------------------------------------------------------------------------
create or replace function public.bgmi_book_entry(
  p_custom_id uuid,
  p_profile_id uuid,
  p_payment_id uuid,
  p_member_ids uuid[],
  p_open boolean
) returns table (entry_id uuid, slot_id uuid, merged boolean)
  language plpgsql security definer
  set search_path to ''
  as $$
declare
  m_custom record;
  slot_capacity int;
  picked int;
  valid_count int;
  captain_count int;
  wants_merge boolean;
  chosen_slot uuid;
  did_merge boolean := false;
  new_entry uuid;
  captain_team text;
  slot_players int;
begin
  select id, status, scheduled_at, registration_closes_minutes,
         max_teams, team_size as size_label, find_team_enabled
  into m_custom
  from public.customs
  where id = p_custom_id
  for update;

  if not found then
    raise exception 'BGMI_NOT_FOUND' using errcode = 'P0001';
  end if;
  if m_custom.status <> 'scheduled' then
    raise exception 'BGMI_NOT_OPEN' using errcode = 'P0001';
  end if;
  if now() >= m_custom.scheduled_at - make_interval(mins => m_custom.registration_closes_minutes) then
    raise exception 'BGMI_CLOSED' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.bans
    where bans.profile_id = p_profile_id and bans.lifted_at is null
  ) then
    raise exception 'BGMI_BANNED' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.custom_entries
    where custom_entries.custom_id = p_custom_id
      and custom_entries.profile_id = p_profile_id
  ) then
    raise exception 'BGMI_ALREADY_REGISTERED' using errcode = 'P0001';
  end if;

  select nullif(trim(profiles.team_name), '') into captain_team
  from public.profiles
  where profiles.id = p_profile_id;
  if captain_team is null then
    raise exception 'BGMI_PROFILE_INCOMPLETE' using errcode = 'P0001';
  end if;

  slot_capacity := case m_custom.size_label when 'solo' then 1 when 'duo' then 2 else 4 end;
  picked := coalesce(cardinality(p_member_ids), 0);
  if picked < 1 or picked > slot_capacity then
    raise exception 'BGMI_ROSTER_SIZE' using errcode = 'P0001';
  end if;

  select count(*)::int, count(*) filter (where team_members.is_captain)::int
  into valid_count, captain_count
  from public.team_members
  where team_members.profile_id = p_profile_id
    and team_members.id = any (p_member_ids);

  if valid_count <> picked
     or valid_count <> (select count(distinct ids) from unnest(p_member_ids) as ids) then
    raise exception 'BGMI_ROSTER_INVALID' using errcode = 'P0001';
  end if;
  if captain_count <> 1 then
    raise exception 'BGMI_ROSTER_CAPTAIN' using errcode = 'P0001';
  end if;

  wants_merge := coalesce(p_open, false)
    and m_custom.find_team_enabled
    and slot_capacity > 1
    and picked < slot_capacity;

  if wants_merge then
    select slots.id into chosen_slot
    from public.custom_slots slots
    join lateral (
      select count(members.id)::int as players,
             bool_and(entries.open_for_recruitment) as all_open
      from public.custom_entries entries
      left join public.custom_entry_members members on members.entry_id = entries.id
      where entries.slot_id = slots.id
    ) stats on true
    where slots.custom_id = p_custom_id
      and stats.all_open
      and slot_capacity - stats.players >= picked
    order by (slot_capacity - stats.players = picked) desc,
             (slot_capacity - stats.players) desc,
             slots.created_at asc
    limit 1;

    did_merge := chosen_slot is not null;
  end if;

  if chosen_slot is null then
    insert into public.custom_slots (custom_id, team_name)
    values (p_custom_id, captain_team)
    returning id into chosen_slot;
  end if;

  insert into public.custom_entries (custom_id, profile_id, payment_id, slot_id, open_for_recruitment)
  values (p_custom_id, p_profile_id, p_payment_id, chosen_slot, wants_merge)
  returning id into new_entry;

  insert into public.custom_entry_members (entry_id, ingame_name, ingame_id, real_name, is_captain)
  select new_entry, team_members.ingame_name, team_members.ingame_id,
         team_members.real_name, team_members.is_captain
  from public.team_members
  where team_members.profile_id = p_profile_id
    and team_members.id = any (p_member_ids);

  select count(members.id)::int into slot_players
  from public.custom_entries entries
  join public.custom_entry_members members on members.entry_id = entries.id
  where entries.slot_id = chosen_slot;

  -- A full team leaves the merge pool.
  if slot_players >= slot_capacity then
    update public.custom_entries
    set open_for_recruitment = false
    where custom_entries.slot_id = chosen_slot
      and open_for_recruitment;
  end if;

  return query select new_entry, chosen_slot, did_merge;
end;
$$;

-- ---------------------------------------------------------------------------
-- Payment confirmation: shared by the browser callback and the Razorpay
-- webhook. Idempotent; locks the payment row. If booking fails after the money
-- was captured, the payment is marked refund_pending for the server to refund.
-- ---------------------------------------------------------------------------
create or replace function public.bgmi_confirm_payment(
  p_order_id text,
  p_payment_id text
) returns table (outcome text, entry_id uuid, payment_row_id uuid, reason text)
  language plpgsql security definer
  set search_path to ''
  as $$
declare
  payment public.custom_payments%rowtype;
  booked_entry uuid;
begin
  select * into payment
  from public.custom_payments
  where razorpay_order_id = p_order_id
  for update;

  if not found then
    raise exception 'BGMI_PAYMENT_NOT_FOUND' using errcode = 'P0001';
  end if;

  if payment.status = 'paid' then
    return query
      select 'booked'::text,
             (select entries.id from public.custom_entries entries where entries.payment_id = payment.id),
             payment.id, null::text;
    return;
  end if;

  if payment.status in ('refund_pending', 'refunded', 'refund_failed') then
    return query select 'refund'::text, null::uuid, payment.id, payment.refund_reason;
    return;
  end if;

  begin
    select booked.entry_id into booked_entry
    from public.bgmi_book_entry(
      payment.custom_id, payment.profile_id, payment.id,
      payment.member_ids, payment.open_for_recruitment
    ) booked;

    update public.custom_payments
    set status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now()
    where id = payment.id;

    return query select 'booked'::text, booked_entry, payment.id, null::text;
  exception when sqlstate 'P0001' then
    update public.custom_payments
    set status = 'refund_pending',
        razorpay_payment_id = p_payment_id,
        paid_at = now(),
        refund_reason = sqlerrm
    where id = payment.id;

    return query select 'refund'::text, null::uuid, payment.id, sqlerrm::text;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Results: admin taps slots in rank order; replaces earlier results and marks
-- the match completed (stats triggers recalculate team_stats).
-- p_results: [{"slot_id": "...", "points": 10}, ...] in rank order.
-- ---------------------------------------------------------------------------
create or replace function public.bgmi_save_results(
  p_custom_id uuid,
  p_results jsonb
) returns void
  language plpgsql security definer
  set search_path to ''
  as $$
declare
  current_status text;
begin
  select status into current_status
  from public.customs where id = p_custom_id for update;

  if not found then
    raise exception 'BGMI_NOT_FOUND' using errcode = 'P0001';
  end if;
  if current_status = 'cancelled' then
    raise exception 'BGMI_CANCELLED' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_results) item
    left join public.custom_slots slots
      on slots.id = (item ->> 'slot_id')::uuid and slots.custom_id = p_custom_id
    where slots.id is null
  ) then
    raise exception 'BGMI_RESULTS_INVALID' using errcode = 'P0001';
  end if;

  delete from public.custom_results where custom_id = p_custom_id;

  insert into public.custom_results (custom_id, slot_id, placement, points)
  select p_custom_id,
         (item ->> 'slot_id')::uuid,
         ordinality::int,
         greatest(0, least(9999, coalesce((item ->> 'points')::int, 0)))
  from jsonb_array_elements(p_results) with ordinality as rows (item, ordinality);

  update public.customs
  set status = 'completed', updated_at = now()
  where id = p_custom_id;
end;
$$;

revoke all on function public.bgmi_book_entry(uuid, uuid, uuid, uuid[], boolean) from public, anon, authenticated;
revoke all on function public.bgmi_confirm_payment(text, text) from public, anon, authenticated;
revoke all on function public.bgmi_save_results(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.bgmi_book_entry(uuid, uuid, uuid, uuid[], boolean) to service_role;
grant execute on function public.bgmi_confirm_payment(text, text) to service_role;
grant execute on function public.bgmi_save_results(uuid, jsonb) to service_role;
