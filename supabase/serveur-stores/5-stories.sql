-- Eskalys v2.20 : les stories.
-- Une photo ou une courte vidéo (15 s), avec du texte et des stickers posés par la personne, visible 24 heures.
-- Qui voit : les amis ; et si la personne a mis son compte en public, aussi ceux qui l'ont ajoutée pour la suivre.
-- À coller en entier dans le SQL Editor (ou psql), une seule fois.

-- 1. Stockage : les vidéos courtes sont acceptées (MP4 ou MOV de l'iPhone), 25 Mo au plus
update storage.buckets
   set allowed_mime_types = array(select distinct unnest(coalesce(allowed_mime_types, '{}') || array['video/mp4', 'video/quicktime'])),
       file_size_limit = greatest(coalesce(file_size_limit, 0), 26214400)
 where id = 'media';

create or replace function private.valid_media_path(p text, owner uuid)
returns boolean language sql immutable set search_path to '' as $$
  select p is null or (
    (p ~ '^[0-9a-f-]{36}/(avatar|cover|trip|journal|post|entries|cartes|docs)/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp)$'
      or p ~ '^[0-9a-f-]{36}/docs/[0-9a-zA-Z_-]{8,64}\.pdf$'
      or p ~ '^[0-9a-f-]{36}/story/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp|mp4|mov)$')
    and split_part(p, '/', 1) = owner::text
  )
$$;

-- 2. Qui peut voir les stories de quelqu'un
create or replace function private.can_see_story(author uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and (
    author = auth.uid()
    or (not private.is_blocked(author, auth.uid()) and (
      private.is_friend(author, auth.uid())
      or (exists (select 1 from public.account_settings s where s.user_id = author and s.default_visibility = 'public')
          and exists (select 1 from public.friendships f where f.requester_id = auth.uid() and f.addressee_id = author))
    ))
  )
$$;

-- 3. Les tables
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media text not null,
  kind text not null check (kind in ('photo', 'video')),
  deco jsonb not null default '[]'::jsonb check (jsonb_typeof(deco) = 'array' and jsonb_array_length(deco) <= 40),
  duration real check (duration is null or (duration > 0 and duration <= 16)),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists stories_user_exp on public.stories (user_id, expires_at desc);
alter table public.stories enable row level security;
revoke all on public.stories from anon;
grant select, delete on public.stories to authenticated;
drop policy if exists stories_read on public.stories;
create policy stories_read on public.stories for select to authenticated using (expires_at > now() and private.can_see_story(user_id));
drop policy if exists stories_delete on public.stories;
create policy stories_delete on public.stories for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
alter table public.story_views enable row level security;
revoke all on public.story_views from anon, authenticated;

create table if not exists public.story_reactions (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 8),
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);
alter table public.story_reactions enable row level security;
revoke all on public.story_reactions from anon, authenticated;

-- 4. Publier une story
create or replace function public.post_story(p_media text, p_kind text, p_overlay jsonb default '[]'::jsonb, p_duration real default null)
returns uuid language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); nid uuid;
begin
  if me is null then raise exception 'connexion requise' using errcode = '28000'; end if;
  if p_media is null or p_media !~ ('^' || me::text || '/story/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp|mp4|mov)$') then raise exception 'fichier invalide' using errcode = '22023'; end if;
  if p_kind not in ('photo', 'video') or (p_kind = 'video') <> (p_media ~ '\.(mp4|mov)$') then raise exception 'type invalide' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p_overlay, '[]')) <> 'array' or jsonb_array_length(coalesce(p_overlay, '[]')) > 40 or octet_length(coalesce(p_overlay, '[]')::text) > 20000 then raise exception 'trop d''éléments sur la story' using errcode = '22023'; end if;
  if (select count(*) from public.stories where user_id = me and created_at > now() - interval '24 hours') >= 30 then raise exception 'Tu as déjà publié 30 stories aujourd''hui' using errcode = 'P0429'; end if;
  insert into public.stories (user_id, media, kind, deco, duration) values (me, p_media, p_kind, coalesce(p_overlay, '[]'), case when p_kind = 'video' then least(p_duration, 16) end)
  returning id into nid;
  return nid;
end $$;

-- 5. Les stories à voir (les miennes et celles des autres), avec « déjà vue » et ma réaction
create or replace function public.stories_feed()
returns table (id uuid, user_id uuid, display_name text, avatar_path text, media text, kind text, deco jsonb, duration real, created_at timestamptz, seen boolean, my_emoji text)
language sql stable security definer set search_path to '' as $$
  select s.id, s.user_id, p.display_name, p.avatar_path, s.media, s.kind, s.deco, s.duration, s.created_at,
         exists (select 1 from public.story_views v where v.story_id = s.id and v.viewer_id = auth.uid()),
         (select r.emoji from public.story_reactions r where r.story_id = s.id and r.user_id = auth.uid())
    from public.stories s join public.profiles p on p.id = s.user_id
   where s.expires_at > now() and private.can_see_story(s.user_id)
   order by s.user_id, s.created_at
   limit 600
$$;

-- 6. Vue, réaction, et la liste « vue par » (pour l'auteur seulement)
create or replace function public.story_seen(p_id uuid)
returns void language sql security definer set search_path to '' as $$
  insert into public.story_views (story_id, viewer_id)
  select s.id, auth.uid() from public.stories s
   where s.id = p_id and s.user_id <> auth.uid() and s.expires_at > now() and private.can_see_story(s.user_id)
  on conflict do nothing;
$$;

create or replace function public.story_react(p_id uuid, p_emoji text)
returns void language plpgsql security definer set search_path to '' as $$
declare a uuid; first_time boolean;
begin
  select s.user_id into a from public.stories s where s.id = p_id and s.expires_at > now() and private.can_see_story(s.user_id);
  if a is null or a = auth.uid() then return; end if;
  if p_emoji is null or p_emoji = '' then delete from public.story_reactions where story_id = p_id and user_id = auth.uid(); return; end if;
  first_time := not exists (select 1 from public.story_reactions where story_id = p_id and user_id = auth.uid());
  insert into public.story_reactions (story_id, user_id, emoji) values (p_id, auth.uid(), left(p_emoji, 8))
  on conflict (story_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  if first_time then
    begin insert into public.notifications (user_id, actor_id, kind) values (a, auth.uid(), 'story_reaction'); exception when others then null; end;
  end if;
end $$;

create or replace function public.story_viewers(p_id uuid)
returns table (user_id uuid, display_name text, avatar_path text, seen_at timestamptz, emoji text)
language sql stable security definer set search_path to '' as $$
  select v.viewer_id, p.display_name, p.avatar_path, v.seen_at, r.emoji
    from public.story_views v join public.stories s on s.id = v.story_id join public.profiles p on p.id = v.viewer_id
    left join public.story_reactions r on r.story_id = v.story_id and r.user_id = v.viewer_id
   where v.story_id = p_id and s.user_id = auth.uid()
   order by v.seen_at desc
$$;

-- 7. Ménage : l'appli efface les fichiers de ses stories expirées, puis oublie les lignes
create or replace function public.my_old_stories()
returns table (id uuid, media text) language sql stable security definer set search_path to '' as $$
  select s.id, s.media from public.stories s where s.user_id = auth.uid() and s.expires_at <= now() limit 100
$$;
create or replace function public.forget_stories(p_ids uuid[])
returns void language sql security definer set search_path to '' as $$
  delete from public.stories where id = any (p_ids) and user_id = auth.uid() and expires_at <= now();
$$;

revoke all on function public.post_story(text, text, jsonb, real), public.stories_feed(), public.story_seen(uuid), public.story_react(uuid, text),
  public.story_viewers(uuid), public.my_old_stories(), public.forget_stories(uuid[]) from public, anon;
grant execute on function public.post_story(text, text, jsonb, real), public.stories_feed(), public.story_seen(uuid), public.story_react(uuid, text),
  public.story_viewers(uuid), public.my_old_stories(), public.forget_stories(uuid[]) to authenticated;

-- 8. Lecture des fichiers d'une story : tant qu'elle est visible par la personne
create or replace function public.story_media_ok(p_name text)
returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and exists (select 1 from public.stories s where s.media = p_name and s.expires_at > now() and private.can_see_story(s.user_id))
$$;
grant execute on function public.story_media_ok(text) to authenticated;
drop policy if exists media_stories on storage.objects;
create policy media_stories on storage.objects for select to authenticated using (bucket_id = 'media' and public.story_media_ok(name));

-- 9. Notifications et signalements : les stories ont leur propre type
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%postcard%';
  if c is not null then execute format('alter table public.notifications drop constraint %I', c); end if;
  alter table public.notifications add constraint notifications_kind_check check (kind = any (array['carnet_invite','challenge','challenge_done','comment','friend_accept','friend_request','postcard','reaction','reco_ask','reco_new','reco_thanks','referral','story_reaction']));
  select conname into c from pg_constraint where conrelid = 'public.reports'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%target_kind%';
  if c is not null then execute format('alter table public.reports drop constraint %I', c); end if;
  alter table public.reports add constraint reports_target_kind_check check (target_kind = any (array['post','comment','user','story']));
end $$;

-- 10. Filet de sécurité : les lignes de plus de 3 jours sont effacées chaque nuit (si l'appli ne l'a pas fait)
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'eskalys-stories';
  perform cron.schedule('eskalys-stories', '41 3 * * *', $c$
    delete from storage.objects o using public.stories s where o.bucket_id = 'media' and o.name = s.media and s.expires_at < now() - interval '3 days';
    delete from public.stories where expires_at < now() - interval '3 days';
  $c$);
exception when others then raise notice 'pg_cron indisponible : ménage nocturne non programmé (%)', sqlerrm; end $$;
