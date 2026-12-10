-- Eskalys v2.19.4 : nouvelles couleurs de carnet (Eskalys, Terracotta, Bleu marine, Moutarde, Chocolat).
-- La base n'acceptait que les 7 anciennes couleurs : choisir une nouvelle couleur bloquait l'envoi des modifications.
alter table public.trips drop constraint if exists trips_book_color;
alter table public.trips add constraint trips_book_color check (book_color is null or book_color = any (array[
  'eskalys', 'creme', 'rose', 'bleu', 'sauge', 'noir', 'bordeaux', 'lilas', 'terracotta', 'marine', 'moutarde', 'chocolat']));
select pg_get_constraintdef(oid) as couleurs_acceptees from pg_constraint where conname = 'trips_book_color';
