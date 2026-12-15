-- Eskalys v2.19.10 : « Ranger » une carte postale la met dans le dossier « Rangées » au lieu de la supprimer.
-- Seul le destinataire range ses cartes ; l'expéditeur la garde dans ses « Envoyées ».
alter table public.postcards add column if not exists archived_at timestamptz;
create index if not exists postcards_to_archived on public.postcards (to_id, archived_at);

create or replace function public.postcard_archive(p_id uuid, p_on boolean default true)
returns void language sql security definer set search_path = '' as $$
  update public.postcards
     set archived_at = case when p_on then coalesce(archived_at, now()) else null end,
         read_at = coalesce(read_at, now())
   where id = p_id and to_id = auth.uid();
$$;
revoke all on function public.postcard_archive(uuid, boolean) from public, anon;
grant execute on function public.postcard_archive(uuid, boolean) to authenticated;
