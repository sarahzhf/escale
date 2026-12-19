-- Eskalys v2.21.1 : nombre total de voyages et de pays sur le profil de quelqu'un,
-- même si ses albums sont privés. Seuls les deux nombres sont donnés, jamais les voyages eux-mêmes.
-- Rien si l'un des deux a bloqué l'autre.
-- Lancé par 14-v2-21-1.sh. À la main sur le serveur :
--   cat 13-totaux-profil.sql | docker exec -i supabase-db psql -U postgres
create or replace function public.profile_totals(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); v int; c int;
begin
  if me is null or p_user is null then return null; end if;
  if p_user <> me and exists (select 1 from public.blocks b where (b.blocker_id = me and b.blocked_id = p_user) or (b.blocker_id = p_user and b.blocked_id = me)) then return null; end if;
  select count(*) into v from public.trips where owner_id = p_user;
  select count(distinct x) into c from (
    select country_code as x from public.trips where owner_id = p_user and country_code is not null
    union all
    select unnest(countries) from public.trips where owner_id = p_user) s where x is not null and x <> '';
  return jsonb_build_object('voyages', v, 'pays', c);
end $$;
revoke all on function public.profile_totals(uuid) from public, anon;
grant execute on function public.profile_totals(uuid) to authenticated;
select 'totaux profil : ' || (count(*) = 1)::text from pg_proc where proname = 'profile_totals';
