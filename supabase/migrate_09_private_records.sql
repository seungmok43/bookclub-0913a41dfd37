-- BooKLove migrate_09 — members-only records (멤버 전용 기록).  (2026-12-23, prepared; not yet applied)
-- Paste into Supabase → SQL Editor → Run. Safe to run again. Needs schema.sql and migrate_01..07 (members, sessions, _mid).
-- Additive only: two new private tables and two new functions. Nothing existing is changed.
--
-- Why: the site is static and public, so a record that only some members may read cannot live in the repo.
-- Its text lives here instead. The page on the site is an empty shell that, after login, asks for the text.
-- Same model as attendance (migrate_05): the site's own login token is checked server-side by _mid();
-- the tables have no policies and no grants, so they are reachable only through the two functions below.
--   m_private_record(p_token, p_slug)   the record (title, body_html) if the caller is on its access list;
--                                       otherwise only {ok:false, error:'not_permitted'} — the same answer whether
--                                       the record does not exist or the caller is not on the list (nothing leaks).
--   m_private_records(p_token)          the slugs and titles the caller may read (for a card on home / the book page).
-- The record text and the access rows are put in by hand in the SQL editor (see private_records_insert_TEMPLATE.sql).

create table if not exists public.private_records (
  slug        text primary key check (slug ~ '^[a-z0-9-]{1,60}$'),
  title       text not null check (char_length(title) between 1 and 120),
  book_slug   text check (book_slug is null or book_slug ~ '^[a-z0-9-]{1,40}$'),
  meet_date   date,
  page_path   text check (page_path is null or page_path ~ '^[a-z0-9/-]{1,120}$'),   -- e.g. faith-again/2026-12-23-wed-yearend/
  body_html   text not null check (char_length(body_html) <= 200000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);
create table if not exists public.private_record_access (
  slug        text not null references public.private_records(slug) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (slug, member_id)
);
create index if not exists private_record_access_member_idx on public.private_record_access (member_id);

alter table public.private_records       enable row level security;
alter table public.private_record_access enable row level security;
revoke all on public.private_records, public.private_record_access from public, anon, authenticated;   -- functions only

create or replace function public.m_private_record(p_token text, p_slug text)
returns json language plpgsql stable security definer
set search_path = public, extensions as $$
declare v_mid uuid := public._mid(p_token); r public.private_records;
begin
  if v_mid is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  select pr.* into r from public.private_records pr
  join public.private_record_access a on a.slug = pr.slug and a.member_id = v_mid
  where pr.slug = p_slug;
  if not found then return json_build_object('ok', false, 'error', 'not_permitted'); end if;
  return json_build_object('ok', true, 'slug', r.slug, 'title', r.title, 'book_slug', r.book_slug,
                           'date', r.meet_date, 'body_html', r.body_html);
end $$;

create or replace function public.m_private_records(p_token text)
returns json language plpgsql stable security definer
set search_path = public, extensions as $$
declare v_mid uuid := public._mid(p_token);
begin
  if v_mid is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  return json_build_object('ok', true, 'rows', coalesce((
    select json_agg(json_build_object('slug', pr.slug, 'title', pr.title, 'book_slug', pr.book_slug,
                                      'date', pr.meet_date, 'path', pr.page_path) order by pr.meet_date desc nulls last)
    from public.private_records pr join public.private_record_access a on a.slug = pr.slug
    where a.member_id = v_mid), '[]'::json));
end $$;

revoke all on function public.m_private_record(text, text) from public;
revoke all on function public.m_private_records(text)      from public;
grant execute on function public.m_private_record(text, text) to anon, authenticated;
grant execute on function public.m_private_records(text)      to anon, authenticated;
