-- Eskalys v2.20.2 : vidéos courtes (30 s) dans les publications.
-- La vidéo est rangée comme une photo de publication (dossier post), donc les mêmes règles s'appliquent :
-- visible par les mêmes personnes que la publication, supprimée avec elle.

-- 1. Chemins acceptés : on ajoute mp4 et mov dans le dossier post (le reste est identique à 5-stories.sql)
create or replace function private.valid_media_path(p text, owner uuid)
returns boolean language sql immutable set search_path to '' as $$
  select p is null or (
    (p ~ '^[0-9a-f-]{36}/(avatar|cover|trip|journal|post|entries|cartes|docs)/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp)$'
      or p ~ '^[0-9a-f-]{36}/docs/[0-9a-zA-Z_-]{8,64}\.pdf$'
      or p ~ '^[0-9a-f-]{36}/post/[0-9a-zA-Z_-]{8,64}\.(mp4|mov)$'
      or p ~ '^[0-9a-f-]{36}/story/[0-9a-zA-Z_-]{8,64}\.(jpg|jpeg|webp|mp4|mov)$')
    and split_part(p, '/', 1) = owner::text
  )
$$;

-- 2. Taille maximale d'un fichier : 50 Mo (une vidéo de 30 s filmée au téléphone)
update storage.buckets
   set file_size_limit = 50 * 1024 * 1024,
       allowed_mime_types = (select array(select distinct unnest(coalesce(allowed_mime_types, '{}') || array['video/mp4', 'video/quicktime'])))
 where id = 'media';
