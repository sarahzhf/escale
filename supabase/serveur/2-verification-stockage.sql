-- Eskalys : vérifier que les données et les photos sont bien sur le serveur IONOS.
-- À coller dans le SQL Editor de https://api.eskalys.com, puis « Run ». Ne modifie rien.
-- Chiffres du Supabase en ligne relevés le 29 novembre 2026, pour comparer :
--   52 photos, 12 comptes, 45 voyages, 77 dépenses, 49 pages de carnet
--   5 règles sur les photos : envoi dans son dossier, lecture selon visibilité, suppression de ses fichiers, media_collab_read, media_group_missions
-- Sur le serveur, les chiffres peuvent être plus grands (nouveaux comptes depuis), jamais plus petits.
select 'photos (bucket media)' as quoi, (select count(*) from storage.objects where bucket_id = 'media')::text as serveur
union all select 'comptes', (select count(*) from auth.users)::text
union all select 'voyages', (select count(*) from public.trips)::text
union all select 'dépenses', (select count(*) from public.expenses)::text
union all select 'pages de carnet', (select count(*) from public.journal_entries)::text
union all select 'bucket media privé', (select case when public then 'NON, il est public : à corriger' else 'oui' end from storage.buckets where id = 'media')
union all select 'taille max d''une photo', (select coalesce(file_size_limit::text, 'aucune limite') from storage.buckets where id = 'media')
union all select 'règles sur les photos', (select count(*)::text || ' : ' || string_agg(policyname, ', ' order by policyname) from pg_policies where schemaname = 'storage' and tablename = 'objects')
union all select 'règle media_collab_read', case when exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'media_collab_read') then 'ok' else 'MANQUE : photos des carnets à plusieurs invisibles' end
union all select 'adresse des notifications', (select url from private.push_config where id = 1);
