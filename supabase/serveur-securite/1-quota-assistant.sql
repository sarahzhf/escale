-- Eskalys : compteur de l'assistant IA qui ne peut pas être contourné.
-- Avant, plusieurs questions envoyées au même instant lisaient toutes le même compteur et passaient la limite du jour.
-- Ici, la place est prise en une seule opération : chaque appel reçoit son propre numéro.
-- À lancer une fois dans le tableau de bord https://api.eskalys.com > SQL Editor.
create or replace function public.ai_take(p_user uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, count)
  values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count;
$$;
revoke all on function public.ai_take(uuid) from public, anon, authenticated;
grant execute on function public.ai_take(uuid) to service_role;
