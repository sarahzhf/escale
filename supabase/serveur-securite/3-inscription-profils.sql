-- Eskalys : à l'inscription, chaque nouveau compte reçoit son profil et ses réglages (déclencheur sur auth.users).
-- Constaté le 10 déc. 2026 : sur le serveur, ce déclencheur manquait (le schéma auth n'avait pas été recopié lors du passage
-- du Supabase en ligne au serveur). Un nouveau compte confirmait son e-mail mais revenait à l'accueil à la connexion.
-- Même règle que la fonction du Supabase en ligne, puis rattrapage des comptes déjà créés sans profil. Peut être relancé sans risque.
create schema if not exists private;

-- crée le profil et les réglages d'un compte (identifiant unique tiré de l'inscription, nom affiché)
create or replace function private.ensure_profile(p_id uuid, p_email text, p_meta jsonb)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare base text; h text; n int := 0; dn text;
begin
  if not exists (select 1 from public.profiles p where p.id = p_id) then
    base := lower(regexp_replace(coalesce(p_meta ->> 'handle', split_part(coalesce(p_email, 'voyageur'), '@', 1)), '[^a-zA-Z0-9._]', '', 'g'));
    base := left(base, 24);
    if char_length(base) < 3 then base := base || 'voyage'; end if;
    h := base;
    while exists (select 1 from public.profiles p where p.handle = h) loop
      n := n + 1;
      h := left(base, 18) || (floor(random() * 9000) + 1000)::int::text;
      if n > 20 then h := left('v' || replace(p_id::text, '-', ''), 24); end if;
    end loop;
    dn := left(btrim(coalesce(p_meta ->> 'display_name', p_meta ->> 'full_name', p_meta ->> 'name', split_part(coalesce(p_email, 'Voyageur'), '@', 1))), 40);
    if dn is null or dn = '' then dn := 'Voyageur'; end if;
    insert into public.profiles (id, handle, display_name) values (p_id, h, dn) on conflict (id) do nothing;
  end if;
  insert into public.account_settings (user_id) values (p_id) on conflict (user_id) do nothing;
end $function$;

create or replace function private.handle_new_user()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  perform private.ensure_profile(new.id, new.email, coalesce(new.raw_user_meta_data, '{}'::jsonb));
  return new;
end $function$;

revoke all on function private.ensure_profile(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- rattrapage des comptes déjà créés sans profil ou sans réglages
do $$
declare u record; k int := 0;
begin
  for u in select a.id, a.email, a.raw_user_meta_data from auth.users a
           where not exists (select 1 from public.profiles p where p.id = a.id)
              or not exists (select 1 from public.account_settings s where s.user_id = a.id) loop
    perform private.ensure_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)); k := k + 1;
  end loop;
  raise notice 'Comptes rattrapés : %', k;
end $$;

-- vérification : doit afficher on_auth_user_created, puis 0 compte sans profil
select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;
select count(*) as comptes_sans_profil from auth.users a where not exists (select 1 from public.profiles p where p.id = a.id);
