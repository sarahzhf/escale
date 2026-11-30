-- Eskalys : règles d'accès aux photos (bucket media), recopiées du Supabase en ligne. Relançable.
alter table storage.objects enable row level security;
drop policy if exists "media : envoi dans son dossier" on storage.objects;
create policy "media : envoi dans son dossier" on storage.objects for insert to authenticated
  with check ((bucket_id = 'media') and private.valid_media_path(name, (select auth.uid())) and (private.media_count() < 3000));
drop policy if exists "media : lecture selon visibilité" on storage.objects;
create policy "media : lecture selon visibilité" on storage.objects for select to authenticated
  using ((bucket_id = 'media') and private.can_read_media(name));
drop policy if exists "media : suppression de ses fichiers" on storage.objects;
create policy "media : suppression de ses fichiers" on storage.objects for delete to authenticated
  using ((bucket_id = 'media') and (split_part(name, '/', 1) = ((select auth.uid()))::text));
drop policy if exists media_collab_read on storage.objects;
create policy media_collab_read on storage.objects for select to authenticated
  using ((bucket_id = 'media') and public.collab_media_ok(name));
drop policy if exists media_group_missions on storage.objects;
create policy media_group_missions on storage.objects for select to authenticated
  using ((bucket_id = 'media') and public.gm_photo_ok(name));
select count(*) as regles from pg_policies where schemaname = 'storage' and tablename = 'objects';
