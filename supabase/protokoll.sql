-- Protokoll: jede Person sieht nur Änderungen an den eigenen Einträgen, genau ein Platz sieht alle.
-- Einmal NACH setup.sql ausführen. Danach den Platz festlegen: select protokoll_alles(PLATZ);
-- Das Recht hängt am Platz, nicht am Namen: den Namen kann jede Person selbst ändern.
begin;
alter table public.members add column sieht_alles boolean not null default false;
create unique index members_einer_sieht_alles on public.members (sieht_alles) where sieht_alles;

create function public.sieht_alles() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select m.sieht_alles from public.members m where m.user_id = (select auth.uid())), false) $$;

alter policy log_read on public.change_log
  using (slot = (select public.my_slot()) or (select public.sieht_alles()));

-- Nur im SQL Editor benutzbar: legt fest, wer alle Änderungen sieht. Alle anderen verlieren das Recht.
create function public.protokoll_alles(p_slot int) returns text
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.members where slot = p_slot) then
    raise exception 'Diesen Platz gibt es nicht.';
  end if;
  update public.members set sieht_alles = false where sieht_alles;
  update public.members set sieht_alles = true where slot = p_slot;
  return (select name from public.members where slot = p_slot) || ' sieht jetzt alle Änderungen, alle anderen nur die eigenen.';
end $$;

revoke all on function public.sieht_alles(), public.protokoll_alles(int) from public, anon, authenticated, service_role;
grant execute on function public.sieht_alles() to authenticated;
commit;
