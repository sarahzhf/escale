-- Eskalys v2.17 : plusieurs pays par voyage, réglages de notifications corrigés, petit mot « bon voyage » la veille du départ.
-- On peut le relancer sans risque.

-- 1. Plusieurs pays dans un voyage : country_code reste le pays principal, countries garde les autres (10 au plus).
alter table public.trips add column if not exists countries text[] not null default '{}';
alter table public.trips drop constraint if exists trips_countries_ok;
create or replace function private.valid_cc_array(a text[])
 returns boolean language sql immutable set search_path to ''
as $function$ select coalesce(array_length(a, 1), 0) <= 10 and not exists (select 1 from unnest(a) c where c is null or c !~ '^[A-Z]{2}$') $function$;
alter table public.trips add constraint trips_countries_ok check (private.valid_cc_array(countries));
grant update (countries) on public.trips to authenticated;

-- 2. Réglages des notifications : « Alerte budget » (déjà dans l'appli) et « Avant le départ » (nouveau) étaient refusés par la base.
create or replace function private.valid_push_prefs(j jsonb)
 returns boolean language sql immutable set search_path to ''
as $function$
  select jsonb_typeof(j) = 'object'
    and not exists (select 1 from jsonb_object_keys(j) k where k not in ('defis', 'social', 'amis', 'budget', 'voyage'))
    and not exists (select 1 from jsonb_each(j) e where jsonb_typeof(e.value) <> 'boolean')
$function$;

-- 3. La veille du départ, vers 18 h (heure du compte), une notification « bon voyage » avec un rappel drôle, une seule fois par voyage.
create table if not exists private.trip_eve_sent (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  sent_at timestamptz not null default now()
);
revoke all on private.trip_eve_sent from public, anon, authenticated;

create or replace function private.trip_eve_plan()
 returns void language plpgsql security definer set search_path to ''
as $function$
declare r record; ids uuid[] := '{}'; cfg record;
begin
  for r in
    select t.id
    from public.trips t
    join public.account_settings s on s.user_id = t.owner_id
    where t.start_date = ((now() at time zone coalesce(s.tz, 'Europe/Paris'))::date + 1)
      and extract(hour from (now() at time zone coalesce(s.tz, 'Europe/Paris'))) >= 18
      and coalesce((s.push_prefs ->> 'voyage')::boolean, true)
      and exists (select 1 from public.push_subscriptions p where p.user_id = t.owner_id)
      and not exists (select 1 from private.trip_eve_sent e where e.trip_id = t.id)
    limit 200
  loop
    insert into private.trip_eve_sent (trip_id) values (r.id) on conflict do nothing;
    ids := ids || r.id;
  end loop;
  if array_length(ids, 1) > 0 then
    select url, secret into cfg from private.push_config where id = 1;
    if cfg.url is not null then
      begin
        execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 8000)'
          using cfg.url, jsonb_build_object('eve', to_jsonb(ids)), jsonb_build_object('content-type', 'application/json', 'x-push-secret', cfg.secret);
      exception when others then null; -- un rappel manqué ne doit rien bloquer
      end;
    end if;
  end if;
end $function$;
revoke all on function private.trip_eve_plan() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'escale-bon-voyage') then perform cron.unschedule('escale-bon-voyage'); end if;
  perform cron.schedule('escale-bon-voyage', '7 * * * *', 'select private.trip_eve_plan()');
end $$;

notify pgrst, 'reload schema';
