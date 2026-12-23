-- Zwei weitere Status: A = Abordnung, L = Lehrgang. Einmal NACH setup.sql ausführen.
alter table public.entries drop constraint entries_status_check,
  add constraint entries_status_check check (status in ('S','H','K','U','W','A','L','T'));
