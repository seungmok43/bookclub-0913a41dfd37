-- BooKLove migrate_07 — visit counts and last visit day (2026-12-17). Safe to run again. Needs migrate_01..06.
-- view_counts holds numbers only (no member); members.last_seen_at holds one time per member (no page).
-- Nobody can see who read what. Hosts' own visits are not counted. Nothing existing is dropped.
alter table public.members add column if not exists last_seen_at timestamptz;
create table if not exists public.view_counts (
  site text not null check (site in ('main', 'tue')), day date not null, path text not null check (char_length(path) <= 120),
  views int not null default 0, visits int not null default 0, primary key (site, day, path));
alter table public.view_counts enable row level security;
revoke all on public.view_counts from public, anon, authenticated;   -- functions only

create or replace function public.m_track(p_token text, p_site text, p_path text, p_new boolean default false)
returns json language plpgsql volatile security definer set search_path = public, extensions as $$
declare m uuid := public._mid(p_token); d date := (now() at time zone 'Asia/Seoul')::date; v text := lower(coalesce(p_path, '')); k int := case when p_new then 1 else 0 end;
begin
  if m is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  update public.members set last_seen_at = now() where id = m and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
  if (select is_host from public.members where id = m) then return json_build_object('ok', true); end if;
  if p_site is null or p_site not in ('main', 'tue') or v !~ '^/([a-z0-9_-]{1,60}/){0,5}([a-z0-9_-]{1,60}\.html)?$' then return json_build_object('ok', false, 'error', 'invalid_input'); end if;
  if not exists (select 1 from public.view_counts where site = p_site and day = d and path = v)
     and (select count(*) from public.view_counts where site = p_site and day = d) >= 600 then return json_build_object('ok', false, 'error', 'rate_limited'); end if;
  insert into public.view_counts as c (site, day, path, views, visits) values (p_site, d, v, 1, k)
    on conflict (site, day, path) do update set views = c.views + 1, visits = c.visits + k;
  return json_build_object('ok', true);
end $$;

create or replace function public.m_host_stats(p_token text)
returns json language plpgsql stable security definer set search_path = public, extensions as $$
declare m uuid := public._mid(p_token); d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if m is null then return json_build_object('ok', false, 'error', 'login_required'); end if;
  if not coalesce((select is_host from public.members where id = m), false) then return json_build_object('ok', false, 'error', 'not_host'); end if;
  return json_build_object('ok', true,
    'since', (select min(day) from public.view_counts),
    'sites', (select json_agg(json_build_object('site', s, 'today', (select coalesce(sum(visits),0) from public.view_counts where site = s and day = d),
        'week', (select coalesce(sum(visits),0) from public.view_counts where site = s and day > d - 7),
        'total', (select coalesce(sum(visits),0) from public.view_counts where site = s))) from unnest(array['main','tue']) s),
    'pages', (select coalesce(json_agg(t), '[]') from (select site, path, sum(views) as views from public.view_counts where day > d - 30 group by 1, 2 order by 3 desc, 2 limit 20) t),
    'members', (select coalesce(json_agg(json_build_object('name', x.name, 'last_seen_at', x.last_seen_at) order by x.last_seen_at desc nulls last, x.name), '[]') from public.members x where x.status = 'approved' and not x.disabled));
end $$;
revoke all on function public.m_track(text, text, text, boolean), public.m_host_stats(text) from public, anon, authenticated;
grant execute on function public.m_track(text, text, text, boolean), public.m_host_stats(text) to anon, authenticated;
notify pgrst, 'reload schema';
