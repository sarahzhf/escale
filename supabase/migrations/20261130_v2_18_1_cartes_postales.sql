-- Eskalys v2.18.1 : cartes postales entre amis.
-- Une carte = une photo (copiée dans le dossier cartes/ de l'expéditeur), un message, un lieu et un style.
-- On ne l'envoie qu'à ses amis, 30 cartes par jour au plus ; le destinataire reçoit une notification.

create table if not exists public.postcards (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  photo text not null check (photo ~ '^[0-9a-f-]{36}/cartes/[0-9a-f]{32}\.jpg$'),
  message text not null default '' check (char_length(message) <= 400),
  place text check (place is null or char_length(place) <= 80),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  style text not null default 'creme' check (style in ('creme', 'kraft', 'azur')),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists postcards_to_idx on public.postcards (to_id, created_at desc);
create index if not exists postcards_from_idx on public.postcards (from_id, created_at desc);
alter table public.postcards enable row level security;
revoke all on public.postcards from anon, authenticated;
grant select, delete on public.postcards to authenticated;
drop policy if exists postcards_read on public.postcards;
create policy postcards_read on public.postcards for select to authenticated
  using (to_id = (select auth.uid()) or from_id = (select auth.uid()));
-- le destinataire range (supprime) une carte reçue ; l'expéditeur peut retirer une carte envoyée
drop policy if exists postcards_delete on public.postcards;
create policy postcards_delete on public.postcards for delete to authenticated
  using (to_id = (select auth.uid()) or from_id = (select auth.uid()));

-- nouveau type de notification « postcard » (on garde tous les types existants)
do $$ declare c record; kinds text[];
begin
  for c in select conname, pg_get_constraintdef(oid) d from pg_constraint
    where conrelid = 'public.notifications'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%kind%' loop
    if c.d ilike '%postcard%' then continue; end if;
    select array_agg(distinct k) into kinds from (
      select m[1] k from regexp_matches(c.d, '([a-z][a-z_]+)', 'g') m
      union select kind from public.notifications union select 'postcard') x
    where k not in ('kind', 'any', 'array', 'text', 'check', 'in');
    execute format('alter table public.notifications drop constraint %I', c.conname);
    execute format('alter table public.notifications add constraint %I check (kind = any (%L::text[]))', c.conname, kinds);
  end loop;
end $$;

-- envoi : seulement à ses amis, photo prise dans son propre dossier cartes/
create or replace function public.send_postcard(p_to uuid[], p_photo text, p_message text, p_place text default null, p_country text default null, p_style text default 'creme')
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n int := 0; f uuid;
begin
  if me is null then raise exception 'non connecté'; end if;
  if p_to is null or cardinality(p_to) = 0 or cardinality(p_to) > 20 then raise exception 'Choisis entre 1 et 20 amis'; end if;
  if split_part(coalesce(p_photo, ''), '/', 1) <> me::text or split_part(p_photo, '/', 2) <> 'cartes' then raise exception 'photo invalide'; end if;
  if (select count(*) from public.postcards where from_id = me and created_at > now() - interval '1 day') + cardinality(p_to) > 30 then
    raise exception 'Tu as déjà envoyé 30 cartes aujourd''hui, réessaie demain'; end if;
  for f in select distinct x from unnest(p_to) x loop
    if not exists (select 1 from public.my_friends() fr where fr.id = f and fr.relation = 'friend') then continue; end if;
    insert into public.postcards (from_id, to_id, photo, message, place, country_code, style)
    values (me, f, p_photo, left(coalesce(p_message, ''), 400), nullif(left(trim(coalesce(p_place, '')), 80), ''),
      case when p_country ~ '^[A-Z]{2}$' then p_country end, case when p_style in ('creme', 'kraft', 'azur') then p_style else 'creme' end);
    begin insert into public.notifications (user_id, actor_id, kind) values (f, me, 'postcard'); exception when others then null; end;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Ces personnes ne sont pas (encore) tes amis'; end if;
  return n;
end $$;
revoke all on function public.send_postcard(uuid[], text, text, text, text, text) from public, anon;
grant execute on function public.send_postcard(uuid[], text, text, text, text, text) to authenticated;

-- lue : seulement par son destinataire
create or replace function public.postcard_read(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.postcards set read_at = now() where id = p_id and to_id = auth.uid() and read_at is null;
$$;
revoke all on function public.postcard_read(uuid) from public, anon;
grant execute on function public.postcard_read(uuid) to authenticated;

-- la photo d'une carte se lit par son expéditeur et son destinataire
create or replace function public.postcard_photo_ok(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.postcards c where c.photo = p_name and (c.to_id = auth.uid() or c.from_id = auth.uid()));
$$;
revoke all on function public.postcard_photo_ok(text) from public, anon;
grant execute on function public.postcard_photo_ok(text) to authenticated;
drop policy if exists media_postcards on storage.objects;
create policy media_postcards on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.postcard_photo_ok(name));

notify pgrst, 'reload schema';
select exists (select 1 from pg_proc where proname = 'send_postcard') as ok;

-- v2.18.2 : dossiers de photos acceptés (cartes postales, documents, photos de l'itinéraire) et PDF pour les documents
create or replace function private.valid_media_path(p text, owner uuid)
 returns boolean language sql immutable set search_path to '' as $function$
  select p is null or (
    (p ~ '^[0-9a-f-]{36}/(avatar|cover|trip|journal|post|entries|cartes|docs)/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp)$'
      or p ~ '^[0-9a-f-]{36}/docs/[0-9a-zA-Z_-]{8,64}\.pdf$')
    and split_part(p, '/', 1) = owner::text
  )
$function$;
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/webp', 'application/pdf'], file_size_limit = 10485760 where id = 'media';

-- v2.18.3 : droits manquants (les voyages ne s'enregistraient plus depuis la v2.17, et les avis ne partaient pas)
grant execute on function private.valid_cc_array(text[]) to authenticated, service_role;
grant select, insert on public.feedback to authenticated;
