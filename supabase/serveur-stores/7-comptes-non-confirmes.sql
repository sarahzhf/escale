-- Eskalys v2.20.2 : ménage des inscriptions jamais confirmées.
-- Un compte dont l'e-mail n'a pas été confirmé au bout de 7 jours est supprimé chaque nuit à 3 h 53.
-- Ça enlève les fausses inscriptions (robots, adresses inventées, robots de test de Google) sans gêner les vrais gens :
-- quelqu'un qui n'a pas confirmé peut simplement se réinscrire.

create or replace function private.purge_unconfirmed()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  delete from auth.users u
   where u.email_confirmed_at is null
     and u.confirmed_at is null
     and u.last_sign_in_at is null
     and u.created_at < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function private.purge_unconfirmed() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule('eskalys-non-confirmes') where exists (select 1 from cron.job where jobname = 'eskalys-non-confirmes');
  perform cron.schedule('eskalys-non-confirmes', '53 3 * * *', 'select private.purge_unconfirmed()');
end $$;
