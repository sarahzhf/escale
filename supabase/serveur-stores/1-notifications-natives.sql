-- Eskalys v2.19 : notifications des applis App Store et Google Play (Firebase Cloud Messaging).
-- À lancer une fois dans le tableau de bord https://api.eskalys.com > SQL Editor.
-- L'appli native enregistre ici le jeton de notification du téléphone (un par appareil).
-- Personne ne peut lire les jetons depuis l'appli : seules les deux fonctions ci-dessous y touchent.

create table if not exists public.native_push_tokens (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  token      text not null unique check (length(token) between 20 and 4096),
  platform   text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now()
);
create index if not exists native_push_tokens_user on public.native_push_tokens (user_id);
alter table public.native_push_tokens enable row level security;
revoke all on public.native_push_tokens from public, anon, authenticated;

-- enregistrer le jeton de ce téléphone (il passe au compte connecté s'il appartenait à un autre compte)
create or replace function public.native_push_register(p_token text, p_platform text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'connexion requise' using errcode = '28000'; end if;
  if p_platform not in ('ios', 'android') or length(coalesce(p_token, '')) not between 20 and 4096 then
    raise exception 'jeton invalide' using errcode = '22023';
  end if;
  insert into public.native_push_tokens (user_id, token, platform) values (auth.uid(), p_token, p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, seen_at = now();
  -- pas plus de 10 appareils par compte : les plus anciens partent
  delete from public.native_push_tokens where id in (
    select id from public.native_push_tokens where user_id = auth.uid() order by seen_at desc offset 10);
end $$;

-- retirer le jeton de ce téléphone (notifications coupées, ou déconnexion)
create or replace function public.native_push_unregister(p_token text)
returns void language sql security definer set search_path to '' as $$
  delete from public.native_push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.native_push_register(text, text) from public, anon;
revoke all on function public.native_push_unregister(text) from public, anon;
grant execute on function public.native_push_register(text, text) to authenticated;
grant execute on function public.native_push_unregister(text) to authenticated;

-- le rappel « bon voyage » de la veille part aussi vers les téléphones avec l'appli des stores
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
      and (exists (select 1 from public.push_subscriptions p where p.user_id = t.owner_id)
        or exists (select 1 from public.native_push_tokens n where n.user_id = t.owner_id))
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
      exception when others then null;
      end;
    end if;
  end if;
end $function$;
revoke all on function private.trip_eve_plan() from public, anon, authenticated;

notify pgrst, 'reload schema';
