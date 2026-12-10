-- Eskalys : limite de l'assistant IA sur 7 jours glissants (10 questions par compte, décision du 10 déc. 2026).
-- Comme ai_take, la place du jour est prise en une seule opération, puis on renvoie le total du jour et celui des 7 derniers jours.
-- À lancer une fois sur le serveur (SQL Editor de https://api.eskalys.com, ou psql dans le conteneur de la base).
create or replace function public.ai_take_week(p_user uuid)
returns table (day_count integer, week_count integer)
language plpgsql
security definer
set search_path = ''
as $$
declare d integer;
begin
  insert into public.ai_usage (user_id, day, count)
  values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into d;
  return query
    select d, coalesce(sum(u.count), 0)::integer
    from public.ai_usage u
    where u.user_id = p_user and u.day > (now() at time zone 'utc')::date - 7;
end;
$$;
revoke all on function public.ai_take_week(uuid) from public, anon, authenticated;
grant execute on function public.ai_take_week(uuid) to service_role;
