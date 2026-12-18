-- Eskalys v2.21 : Messages, comme sur Instagram mais sans écrire.
-- Une conversation par ami. On s'y envoie ce qui est déjà dans l'appli
-- (envie de voyage, dépense, infos d'un pays, adresse, carnet, publication) et on répond d'un émoji.
-- Aucun texte libre : le contenu d'un partage est un petit résumé construit par l'appli.

-- 1. La table des partages
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('envie', 'depense', 'infos', 'adresse', 'carnet', 'post', 'emoji')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 4000),
  answer text check (answer in ('oui', 'plus_tard', 'acceptee', 'reglee', 'refusee')),
  reaction text check (char_length(reaction) <= 16),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> receiver_id)
);
create index if not exists shares_pair on public.shares (least(sender_id, receiver_id), greatest(sender_id, receiver_id), created_at desc);
create index if not exists shares_unread on public.shares (receiver_id) where read_at is null;

alter table public.shares enable row level security;
drop policy if exists shares_read on public.shares;
create policy shares_read on public.shares for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));
-- pas d'écriture directe : tout passe par les fonctions ci-dessous
revoke all on public.shares from anon;
revoke insert, update, delete on public.shares from authenticated;
grant select on public.shares to authenticated;

-- 2. Envoyer
create or replace function public.share_send(p_to uuid, p_kind text, p_payload jsonb)
returns uuid language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); nid uuid; e text;
begin
  if me is null then raise exception 'non connecté' using errcode = '42501'; end if;
  if p_to is null or p_to = me or not private.is_friend(me, p_to) or private.is_blocked(me, p_to) then
    raise exception 'Tu ne peux partager qu''avec tes amis' using errcode = '42501';
  end if;
  if p_kind not in ('envie', 'depense', 'infos', 'adresse', 'carnet', 'post', 'emoji') then raise exception 'partage inconnu'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or pg_column_size(p_payload) >= 4000 then raise exception 'partage trop gros'; end if;
  if p_kind = 'emoji' then
    e := left(coalesce(p_payload->>'e', ''), 16);
    if e = '' then raise exception 'émoji manquant'; end if;
    p_payload := jsonb_build_object('e', e);
  end if;
  if (select count(*) from public.shares where sender_id = me and created_at > now() - interval '1 day') >= 300 then
    raise exception 'Beaucoup de partages aujourd''hui, réessaie demain' using errcode = 'P0429';
  end if;
  insert into public.shares (sender_id, receiver_id, kind, payload) values (me, p_to, p_kind, p_payload) returning id into nid;
  -- une seule notification à la fois par ami, tant qu'elle n'est pas lue
  if not exists (select 1 from public.notifications n where n.user_id = p_to and n.actor_id = me and n.kind = 'share' and n.read_at is null) then
    begin insert into public.notifications (user_id, actor_id, kind) values (p_to, me, 'share'); exception when others then null; end;
  end if;
  return nid;
end $$;

-- 3. La liste des conversations : un ami par ligne, avec son dernier partage
create or replace function public.share_threads()
returns table (other_id uuid, display_name text, handle text, avatar_path text, last_kind text, last_payload jsonb, last_at timestamptz, last_from_me boolean, last_reaction text, unread integer)
language sql stable security definer set search_path to '' as $$
  with mine as (
    select s.*, case when s.sender_id = auth.uid() then s.receiver_id else s.sender_id end as other
      from public.shares s where auth.uid() in (s.sender_id, s.receiver_id)
  ), last as (
    select distinct on (other) * from mine order by other, created_at desc
  )
  select l.other, p.display_name, p.handle, p.avatar_path, l.kind, l.payload, l.created_at, l.sender_id = auth.uid(), l.reaction,
         (select count(*)::int from mine m where m.other = l.other and m.receiver_id = auth.uid() and m.read_at is null)
    from last l join public.profiles p on p.id = l.other
   where not private.is_blocked(auth.uid(), l.other)
   order by l.created_at desc
   limit 100
$$;

-- 4. Une conversation (les plus récents d'abord, par pages)
create or replace function public.share_thread(p_with uuid, p_before timestamptz default null, p_limit integer default 40)
returns setof public.shares language sql stable security definer set search_path to '' as $$
  select * from public.shares s
   where ((s.sender_id = auth.uid() and s.receiver_id = p_with) or (s.sender_id = p_with and s.receiver_id = auth.uid()))
     and (p_before is null or s.created_at < p_before)
   order by s.created_at desc
   limit least(greatest(coalesce(p_limit, 40), 1), 100)
$$;

-- 5. Lu, réaction, réponse, retrait
create or replace function public.share_read(p_with uuid)
returns void language sql security definer set search_path to '' as $$
  update public.shares set read_at = now() where receiver_id = auth.uid() and sender_id = p_with and read_at is null;
  update public.notifications set read_at = now() where user_id = auth.uid() and actor_id = p_with and kind = 'share' and read_at is null;
$$;

create or replace function public.share_react(p_id uuid, p_emoji text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.shares set reaction = nullif(left(coalesce(p_emoji, ''), 16), '')
   where id = p_id and receiver_id = auth.uid() and kind <> 'emoji';
end $$;

create or replace function public.share_answer(p_id uuid, p_answer text)
returns void language plpgsql security definer set search_path to '' as $$
declare k text;
begin
  select kind into k from public.shares where id = p_id and receiver_id = auth.uid();
  if k is null then raise exception 'partage introuvable' using errcode = '42501'; end if;
  if (k = 'envie' and p_answer in ('oui', 'plus_tard')) or (k = 'depense' and p_answer in ('acceptee', 'reglee', 'refusee')) then
    update public.shares set answer = p_answer, read_at = coalesce(read_at, now()) where id = p_id;
  else
    raise exception 'réponse impossible';
  end if;
end $$;

create or replace function public.share_delete(p_id uuid)
returns void language sql security definer set search_path to '' as $$
  delete from public.shares where id = p_id and sender_id = auth.uid();
$$;

create or replace function public.share_unread()
returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::int from public.shares where receiver_id = auth.uid() and read_at is null
$$;

revoke all on function public.share_send(uuid, text, jsonb), public.share_threads(), public.share_thread(uuid, timestamptz, integer),
  public.share_read(uuid), public.share_react(uuid, text), public.share_answer(uuid, text), public.share_delete(uuid), public.share_unread() from public, anon;
grant execute on function public.share_send(uuid, text, jsonb), public.share_threads(), public.share_thread(uuid, timestamptz, integer),
  public.share_read(uuid), public.share_react(uuid, text), public.share_answer(uuid, text), public.share_delete(uuid), public.share_unread() to authenticated;


-- 7. Tes Messages dans « Télécharger toutes mes données » (ajoutés au fichier ZIP par l'appli)
create or replace function public.share_export()
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'direction', case when s.sender_id = auth.uid() then 'envoyé' else 'reçu' end,
      'other_handle', p.handle, 'kind', s.kind, 'payload', s.payload, 'answer', s.answer, 'reaction', s.reaction,
      'created_at', s.created_at, 'read_at', s.read_at) order by s.created_at), '[]'::jsonb)
    from public.shares s join public.profiles p on p.id = case when s.sender_id = auth.uid() then s.receiver_id else s.sender_id end
   where auth.uid() in (s.sender_id, s.receiver_id)
$$;
revoke all on function public.share_export() from public, anon;
grant execute on function public.share_export() to authenticated;

-- 6. Notifications et signalements : nouveau type « share »
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%kind%';
  if c is not null then execute format('alter table public.notifications drop constraint %I', c); end if;
  alter table public.notifications add constraint notifications_kind_check check (kind = any (array['carnet_invite','challenge','challenge_done','comment','friend_accept','friend_request','postcard','reaction','reco_ask','reco_new','reco_thanks','referral','story_reaction','share']));
  select conname into c from pg_constraint where conrelid = 'public.reports'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%target_kind%';
  if c is not null then execute format('alter table public.reports drop constraint %I', c); end if;
  alter table public.reports add constraint reports_target_kind_check check (target_kind = any (array['post','comment','user','story','share']));
end $$;
