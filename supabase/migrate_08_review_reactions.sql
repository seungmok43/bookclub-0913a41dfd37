-- BooKLove migrate_08 — review reactions (서평 이모티콘 다섯 개).  (2026-12-23, prepared; not yet applied)
-- Paste into Supabase → SQL Editor → Run. Safe to run again. Needs schema.sql and migrate_01..07 first.
-- Additive only: one new table, three new functions, one private helper. No existing table, policy or function changes.
--
-- Five reactions, stored as keys (not emoji characters):
--   heart = ❤️ 좋아요 · amen = 🙏 아멘 · clap = 👏 박수 · bulb = 💡 깨달음 · tear = 😢 공감
-- One row per member × review × reaction; a member toggles each reaction on or off.
-- Same model as attendance (migrate_05): members log in with the site's own accounts (token), not Supabase auth,
-- so "only own rows" cannot be written as an RLS policy (there is no auth.uid()). The table is therefore private:
-- no direct select/insert/update/delete for anon or authenticated, rows reachable only through the functions below,
-- which check the login token server-side (_mid). Nobody can update a row; who reacted is never sent to the page.
--   review_reactions_counts()          anyone who can read reviews: counts per visible review and reaction
--   m_my_review_reactions(p_token)     the caller's own reactions (to light up their buttons)
--   m_toggle_review_reaction(p_token, p_review_id, p_reaction)   on/off; returns the new state and the new count
-- Members cannot react to their own review (error own_review). Hidden reviews are not counted and cannot be reacted to.
-- Rate limit: its own light gate (_rgate: 60 reaction-ons per 10 minutes per member), so tapping reactions
-- never uses up the shared write budget (_wgate) that reviews, posts and comments rely on.

create table if not exists public.review_reactions (
  review_id   uuid not null references public.reviews(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  reaction    text not null check (reaction in ('heart', 'amen', 'clap', 'bulb', 'tear')),
  created_at  timestamptz not null default now(),
  primary key (review_id, member_id, reaction)
);
create index if not exists review_reactions_member_idx on public.review_reactions (member_id);

alter table public.review_reactions enable row level security;
revoke all on public.review_reactions from public, anon, authenticated;   -- no policies: functions only

-- private: at most 60 reaction-ons per 10 minutes per member. Returns null or 'rate_limited'.
create or replace function public._rgate(p_mid uuid)
returns text language sql stable security definer
set search_path = public, extensions as $$
  select case when (select count(*) from public.review_reactions
                    where member_id = p_mid and created_at > now() - interval '10 minutes') >= 60
              then 'rate_limited' end;
$$;

create or replace function public.review_reactions_counts()
returns json language sql stable security definer
set search_path = public, extensions as $$
  select coalesce(json_agg(json_build_object('review_id', x.review_id, 'reaction', x.reaction, 'n', x.n)), '[]'::json)
  from (select rr.review_id, rr.reaction, count(*)::int as n
        from public.review_reactions rr join public.reviews r on r.id = rr.review_id
        where not r.hidden
        group by rr.review_id, rr.reaction) x;
$$;

create or replace function public.m_my_review_reactions(p_token text)
returns json language plpgsql stable security definer
set search_path = public, extensions as $$
declare v_mid uuid := public._mid(p_token);
begin
  if v_mid is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  return json_build_object('ok', true, 'rows', coalesce((
    select json_agg(json_build_object('review_id', review_id, 'reaction', reaction))
    from public.review_reactions where member_id = v_mid), '[]'::json));
end $$;

create or replace function public.m_toggle_review_reaction(p_token text, p_review_id uuid, p_reaction text)
returns json language plpgsql volatile security definer
set search_path = public, extensions as $$
declare v_mid uuid := public._mid(p_token); v_err text; v_owner uuid; v_hidden boolean; v_on boolean; v_n int;
begin
  if v_mid is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  if p_review_id is null or coalesce(p_reaction, '') not in ('heart', 'amen', 'clap', 'bulb', 'tear') then
    return json_build_object('ok', false, 'error', 'invalid_input');
  end if;
  select member_id, hidden into v_owner, v_hidden from public.reviews where id = p_review_id;
  if not found or v_hidden then return json_build_object('ok', false, 'error', 'not_found'); end if;
  if v_owner = v_mid then return json_build_object('ok', false, 'error', 'own_review'); end if;
  if exists (select 1 from public.review_reactions where review_id = p_review_id and member_id = v_mid and reaction = p_reaction) then
    delete from public.review_reactions where review_id = p_review_id and member_id = v_mid and reaction = p_reaction;
    v_on := false;
  else
    v_err := public._rgate(v_mid);
    if v_err is not null then return json_build_object('ok', false, 'error', v_err); end if;
    insert into public.review_reactions (review_id, member_id, reaction) values (p_review_id, v_mid, p_reaction)
    on conflict do nothing;
    v_on := true;
  end if;
  select count(*)::int into v_n from public.review_reactions where review_id = p_review_id and reaction = p_reaction;
  return json_build_object('ok', true, 'on', v_on, 'n', v_n);
end $$;

revoke all on function public._rgate(uuid) from public, anon, authenticated;
revoke all on function public.review_reactions_counts()                       from public;
revoke all on function public.m_my_review_reactions(text)                    from public;
revoke all on function public.m_toggle_review_reaction(text, uuid, text)     from public;
grant execute on function public.review_reactions_counts()                   to anon, authenticated;
grant execute on function public.m_my_review_reactions(text)                 to anon, authenticated;
grant execute on function public.m_toggle_review_reaction(text, uuid, text)  to anon, authenticated;
