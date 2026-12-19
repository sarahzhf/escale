-- Eskalys v2.21.1 : prévenir dans l'appli quand une nouvelle version est sur l'App Store ou Google Play.
-- Une ligne par plateforme : latest = dernier numéro de build publié (iPhone : build ; Android : versionCode),
-- min = en dessous, la mise à jour est obligatoire (laisser 0 sauf urgence).
-- Lisible par tout le monde (même sans compte), modifiable seulement depuis le serveur.
-- Après chaque nouvelle version validée par Apple ou Google, mettre à jour le numéro, par exemple :
--   update public.app_version set latest = 6 where platform = 'ios';
--   update public.app_version set latest = 3 where platform = 'android';
create table if not exists public.app_version (
  platform text primary key check (platform in ('ios', 'android')),
  latest int not null default 0,
  min int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.app_version enable row level security;
drop policy if exists app_version_read on public.app_version;
create policy app_version_read on public.app_version for select to anon, authenticated using (true);
revoke insert, update, delete on public.app_version from anon, authenticated;
grant select on public.app_version to anon, authenticated;
-- valeurs de départ : aucune mise à jour proposée tant que les nouvelles versions ne sont pas validées
insert into public.app_version (platform, latest, min) values ('ios', 0, 0), ('android', 0, 0) on conflict (platform) do nothing;
