-- Eskalys : tout ce qu'il manque sur ton Supabase installé sur le serveur IONOS (api.eskalys.com).
-- À coller en entier dans le SQL Editor de ton tableau de bord (https://api.eskalys.com), puis « Run ».
-- On peut le relancer sans risque : chaque partie vérifie ce qui existe déjà.
-- Contenu : v2.15 infos pays, v2.16.1 modèles de carnet, v2.15 langue et questions d'inscription, v2.17 plusieurs pays et « bon voyage ».

-- ======================== 20261125_v2_15_infos_pays.sql ========================
-- Eskalys v2.15 : infos d'entrée (visa) et situation du pays, gardées quelques jours par pays et par passeport.
-- Remplies seulement par la fonction « infos-pays » (clé service), lisibles par les comptes connectés.
create table if not exists public.pays_infos (
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  passport text not null check (passport ~ '^[A-Z]{2}$'),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (country_code, passport)
);
alter table public.pays_infos enable row level security;
drop policy if exists "pays_infos lisibles" on public.pays_infos;
create policy "pays_infos lisibles" on public.pays_infos for select to authenticated using (true);
grant select on public.pays_infos to authenticated;

-- ======================== 20261125_v2_16_1_modeles_carnet.sql ========================
-- Eskalys v2.16.1 : les modèles de carnet s'enregistrent
-- Mise en page : on accepte aussi le modèle posé (mdl), le thème du carnet (th) et le mode pleine page (full).
-- Stickers : un emplacement photo vide d'un modèle (k = 'f', p = '') est accepté, et la largeur d'un texte peut descendre à 2 (numéros des listes).
create or replace function private.valid_layout(j jsonb)
 returns boolean language sql immutable set search_path to ''
as $function$
select jsonb_typeof(j) = 'object'
  and not exists (select 1 from jsonb_object_keys(j) k where k not in ('font', 'paper', 'fr', 'free', 'mdl', 'th', 'full'))
  and (not j ? 'font' or coalesce(j ->> 'font', '') in ('carnet', 'romantique', 'calligraphie', 'oldmoney', 'magazine', 'moderne', 'machine'))
  and (not j ? 'paper' or coalesce(j ->> 'paper', '') in ('ligne', 'blanc', 'quadrille', 'points', 'kraft', 'rose', 'ivoire', 'ciel', 'sauge', 'lavande', 'citron', 'peche', 'menthe',
    'terracotta', 'nuit', 'noir', 'millimetre', 'aquarelle', 'vintage', 'calque'))
  and (not j ? 'fr' or (jsonb_typeof(j -> 'fr') = 'array' and jsonb_array_length(j -> 'fr') <= 12
    and not exists (select 1 from jsonb_array_elements(j -> 'fr') f where jsonb_typeof(f) <> 'string'
      or (f #>> '{}') not in ('polaroid', 'simple', 'ovale', 'arche', 'festonne', 'vague', 'dentelle', 'cercle', 'timbre'))))
  and (not j ? 'free' or jsonb_typeof(j -> 'free') in ('number', 'boolean'))
  and (not j ? 'mdl' or coalesce(j ->> 'mdl', '') ~ '^[a-z0-9-]{1,20}$')
  and (not j ? 'th' or coalesce(j ->> 'th', '') ~ '^[a-z0-9-]{1,20}$')
  and (not j ? 'full' or jsonb_typeof(j -> 'full') in ('number', 'boolean'))
$function$;

create or replace function private.valid_stickers_multi(j jsonb, owners uuid[], keep text)
 returns boolean language sql immutable set search_path to ''
as $function$
select jsonb_typeof(j) = 'array' and jsonb_array_length(j) <= 60 and not exists (
  select 1 from jsonb_array_elements(j) e
  where jsonb_typeof(e) <> 'object'
    or coalesce(e ->> 'k', '') not in ('e', 'p', 'w', 't', 'd', 'x', 'f')
    or jsonb_typeof(e -> 'x') <> 'number' or (e ->> 'x')::numeric not between -10 and 110
    or jsonb_typeof(e -> 'y') <> 'number' or (e ->> 'y')::numeric not between -10 and 110
    or (e ? 's' and (jsonb_typeof(e -> 's') <> 'number' or (e ->> 's')::numeric not between 0.2 and 5))
    or (e ? 'r' and (jsonb_typeof(e -> 'r') <> 'number' or (e ->> 'r')::numeric not between -7200 and 7200))
    or (e ? 'v' and (jsonb_typeof(e -> 'v') <> 'string' or char_length(e ->> 'v') > case when e ->> 'k' = 'x' then 600 else 60 end))
    or (e ? 'c' and coalesce(e ->> 'c', '') !~ '^#[0-9a-fA-F]{6}$')
    or (e ? 'sh' and coalesce(e ->> 'sh', '') not in ('circle', 'heart', 'star', 'stamp', 'square'))
    or (e ? 'f' and e ->> 'k' <> 'x' and coalesce(e ->> 'f', '') not in ('label', 'bead', 'tile', 'script', 'serif'))
    or (e ? 'f' and e ->> 'k' = 'x' and coalesce(e ->> 'f', '') not in ('carnet', 'romantique', 'calligraphie', 'oldmoney', 'magazine', 'moderne', 'machine'))
    or (e ? 'w' and (e ->> 'k' <> 'x' or jsonb_typeof(e -> 'w') <> 'number' or (e ->> 'w')::numeric not between 2 and 60))
    -- photo : chemin valide, ou emplacement vide d'un modèle (photo libre seulement)
    or (e ->> 'k' in ('p', 'f') and (jsonb_typeof(e -> 'p') <> 'string'
        or (not (e ->> 'k' = 'f' and e ->> 'p' = '') and not private.media_ok(e ->> 'p', owners, keep))))
    -- texte d'aide d'un modèle (« Ton titre », « ta raison… ») et marque de modèle
    or (e ? 'ph' and (e ->> 'k' <> 'x' or jsonb_typeof(e -> 'ph') <> 'string' or char_length(e ->> 'ph') > 60))
    or (e ? 'tpl' and jsonb_typeof(e -> 'tpl') not in ('number', 'boolean'))
    -- photo libre : cadre, format, cadrage, zoom, légende
    or (e ? 'fr' and (e ->> 'k' <> 'f' or coalesce(e ->> 'fr', '') !~ '^[a-z0-9-]{1,20}$'))
    or (e ? 'ar' and (e ->> 'k' <> 'f' or coalesce(e ->> 'ar', '') not in ('o', 'carre', 'portrait', 'paysage', 'large', 'story')))
    or (e ? 'cx' and (jsonb_typeof(e -> 'cx') <> 'number' or (e ->> 'cx')::numeric not between 0 and 100))
    or (e ? 'cy' and (jsonb_typeof(e -> 'cy') <> 'number' or (e ->> 'cy')::numeric not between 0 and 100))
    or (e ? 'cz' and (jsonb_typeof(e -> 'cz') <> 'number' or (e ->> 'cz')::numeric not between 1 and 3))
    or (e ? 'cap' and (jsonb_typeof(e -> 'cap') <> 'string' or char_length(e ->> 'cap') > 40))
    or (select count(*) from jsonb_object_keys(e)) > 14
)
$function$;

-- ======================== 20261127_v2_15_langue_accueil.sql ========================
-- Eskalys v2.15 : langue de l'appli (français / anglais) et questions de bienvenue après l'inscription.
-- À exécuter une fois (Supabase > SQL Editor). Sans rien supprimer : uniquement des ajouts.

-- 1. langue du compte et questions déjà répondues
alter table public.account_settings add column if not exists lang text check (lang in ('fr', 'en'));
alter table public.account_settings add column if not exists signup_done boolean not null default false;
-- les colonnes de account_settings sont ouvertes une par une : sans ce droit, select('*') échouerait
grant select (lang, signup_done) on public.account_settings to authenticated;
grant update (lang, signup_done) on public.account_settings to authenticated;

-- 2. réponses aux questions de bienvenue (privées : seule la personne les voit, l'équipe les lit côté serveur)
create table if not exists public.signup_answers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  lang text not null check (lang in ('fr', 'en')),
  source text not null check (source in ('tiktok', 'instagram', 'ami', 'youtube', 'recherche', 'store', 'autre')),
  source_detail text check (char_length(source_detail) <= 80),
  frequency text not null check (frequency in ('moins1', '1', '2-3', '4plus')),
  interests text[] not null check (cardinality(interests) between 1 and 5 and interests <@ array['souvenirs', 'budget', 'partage', 'defis', 'preparer']),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.signup_answers enable row level security;
drop policy if exists signup_answers_own on public.signup_answers;
create policy signup_answers_own on public.signup_answers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.signup_answers to authenticated;

-- 3. fiches pays (visa, sécurité, santé) gardées par langue
alter table public.pays_infos add column if not exists lang text not null default 'fr' check (lang in ('fr', 'en'));
alter table public.pays_infos drop constraint if exists pays_infos_pkey;
alter table public.pays_infos add primary key (country_code, passport, lang);

-- 4. le téléchargement des données (RGPD) inclut les réponses de bienvenue
CREATE OR REPLACE FUNCTION public.export_my_data()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when auth.uid() is null then null else jsonb_build_object(
    'format', 'eskalys-export-v1',
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at) from auth.users u where u.id = auth.uid()),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'settings', (select to_jsonb(s) from public.account_settings s where s.user_id = auth.uid()),
    'signup_answers', (select to_jsonb(a) from public.signup_answers a where a.user_id = auth.uid()),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.consent_log c where c.user_id = auth.uid()), '[]'),
    'trips', coalesce((select jsonb_agg(to_jsonb(t) order by t.start_date) from public.trips t where t.owner_id = auth.uid()), '[]'),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e)) from public.expenses e where e.owner_id = auth.uid()), '[]'),
    'journal_entries', coalesce((select jsonb_agg(to_jsonb(j)) from public.journal_entries j where j.owner_id = auth.uid()), '[]'),
    'wishes', coalesce((select jsonb_agg(to_jsonb(w)) from public.wishes w where w.owner_id = auth.uid()), '[]'),
    'posts', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object('photos', (select jsonb_agg(ph.path order by ph.position) from public.post_photos ph where ph.post_id = p.id))) from public.posts p where p.author_id = auth.uid()), '[]'),
    'comments', coalesce((select jsonb_agg(to_jsonb(c)) from public.comments c where c.author_id = auth.uid()), '[]'),
    'reactions', coalesce((select jsonb_agg(to_jsonb(r)) from public.reactions r where r.user_id = auth.uid()), '[]'),
    'comment_reactions', coalesce((select jsonb_agg(to_jsonb(r)) from public.comment_reactions r where r.user_id = auth.uid()), '[]'),
    'saved_posts', coalesce((select jsonb_agg(to_jsonb(s)) from public.saved_posts s where s.user_id = auth.uid()), '[]'),
    'friendships', coalesce((select jsonb_agg(jsonb_build_object('other_handle', p.handle, 'status', f.status, 'created_at', f.created_at))
        from public.friendships f join public.profiles p on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
        where auth.uid() in (f.requester_id, f.addressee_id)), '[]'),
    'challenges', coalesce((select jsonb_agg(to_jsonb(c)) from public.challenges c where auth.uid() in (c.from_id, c.to_id)), '[]'),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('blocked_handle', p.handle, 'created_at', b.created_at)) from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = auth.uid()), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r)) from public.reports r where r.reporter_id = auth.uid()), '[]'),
    'media_files', coalesce((select jsonb_agg(o.name) from storage.objects o where o.bucket_id = 'media' and split_part(o.name, '/', 1) = auth.uid()::text), '[]')
  ) end
$function$;

-- 5. missions de groupe : la clé de la mission est renvoyée, pour l'afficher dans la langue de chacun
CREATE OR REPLACE FUNCTION public.my_group_missions()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(x order by x->>'day' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', g.id, 'trip_id', g.trip_id, 'day', g.day, 'k', g.k, 'txt', g.txt, 'due_at', g.due_at,
      'mine_trip', t.owner_id = auth.uid(), 'city', t.city, 'country', t.country_code,
      'closed', now() > g.due_at + interval '24 hours',
      'crew', (select count(*) + 1 from public.trip_crews c where c.trip_id = g.trip_id),
      'my_vote', (select v.target from public.group_mission_votes v where v.mission_id = g.id and v.voter = auth.uid()),
      'entries', coalesce((select jsonb_agg(jsonb_build_object(
          'user', jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar_path', to_jsonb(p)->'avatar_path'),
          'photo', e.photo_path, 'late', e.late, 'done_at', e.done_at,
          'votes', (select count(*) from public.group_mission_votes v where v.mission_id = g.id and v.target = e.user_id)) order by e.done_at)
        from public.group_mission_entries e join public.profiles p on p.id = e.user_id where e.mission_id = g.id), '[]'::jsonb)
    ) as x
    from public.group_missions g join public.trips t on t.id = g.trip_id
    where g.day > current_date - 30 and private.gm_member(g.trip_id, auth.uid())
  ) s;
$function$;

notify pgrst, 'reload schema';

-- ======================== 20261129_v2_17_voyages_plus.sql ========================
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
exception when others then raise notice 'pg_cron absent : le rappel « bon voyage » ne partira pas tant que pg_cron n''est pas activé (%).', sqlerrm;
end $$;

notify pgrst, 'reload schema';

-- ======================== adresse des notifications sur ce serveur ========================
-- Les notifications et les missions doivent appeler les fonctions de CE serveur, pas l'ancien Supabase en ligne.
update private.push_config set url = 'https://api.eskalys.com/functions/v1/push' where id = 1 and url is distinct from 'https://api.eskalys.com/functions/v1/push';

notify pgrst, 'reload schema';
notify pgrst, 'reload config';

-- ======================== contrôle ========================
-- Doit afficher « ok » sur chaque ligne.
select 'account_settings.lang' as quoi, case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'account_settings' and column_name = 'lang') then 'ok' else 'MANQUE' end as etat
union all select 'account_settings.signup_done', case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'account_settings' and column_name = 'signup_done') then 'ok' else 'MANQUE' end
union all select 'signup_answers', case when to_regclass('public.signup_answers') is not null then 'ok' else 'MANQUE' end
union all select 'pays_infos.lang', case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'pays_infos' and column_name = 'lang') then 'ok' else 'MANQUE' end
union all select 'trips.countries', case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trips' and column_name = 'countries') then 'ok' else 'MANQUE' end
union all select 'rappel bon voyage (pg_cron)', case when to_regclass('cron.job') is not null then 'ok' else 'pg_cron à activer' end;
