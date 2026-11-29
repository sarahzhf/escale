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
