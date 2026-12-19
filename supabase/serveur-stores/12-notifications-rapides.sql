-- Eskalys v2.21.1 : notifications plus rapides à afficher.
-- Deux index : la liste de ses notifications (les plus récentes d'abord) et le compteur des non lues.
-- Sans risque : ne change aucune donnée, peut être relancé plusieurs fois.
-- Lancé par 14-v2-21-1.sh. À la main sur le serveur :
--   cat 12-notifications-rapides.sql | docker exec -i supabase-db psql -U postgres
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications (user_id) where read_at is null;
analyze public.notifications;
