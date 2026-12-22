-- Erweitert den Plan von fünf auf acht Personen. Einmal NACH setup.sql und pin.sql ausführen.

alter table public.members drop constraint members_slot_check;
alter table public.members add constraint members_slot_check check (slot between 1 and 8);
insert into public.members (slot, name) select n, 'Name ' || n from generate_series(6, 8) n;
insert into public.pin_login (slot) select generate_series(6, 8);

-- Trägt alle Namen ein (einen je Platz) und zeigt zu jedem einen Startcode. Nur im SQL Editor benutzbar.
drop function public.personen_anlegen(text, text, text, text, text);
create function public.personen_anlegen(variadic namen text[])
returns table (platz int, person text, startcode text)
language plpgsql set search_path = '' as $$
declare v_anz int := (select count(*) from public.members);
begin
  if exists (select 1 from public.members where user_id is not null) then
    raise exception 'Es sind schon Personen angemeldet. Einzelnen Code neu erzeugen: select neuer_startcode(PLATZ);';
  end if;
  if coalesce(array_length(namen, 1), 0) <> v_anz then
    raise exception 'Es müssen genau % Namen sein.', v_anz;
  end if;
  if (select count(distinct lower(btrim(x))) from unnest(namen) x) < v_anz then
    raise exception 'Jeder Name darf nur einmal vorkommen.';
  end if;
  update public.members set name = '#' || slot where slot > 0;   -- Platz machen, falls Namen getauscht werden
  for i in 1..v_anz loop
    update public.members set name = btrim(namen[i]) where slot = i;
    platz := i; person := btrim(namen[i]); startcode := public.neuer_startcode(i);
    return next;
  end loop;
end $$;
revoke all on function public.personen_anlegen(text[]) from public, anon, authenticated, service_role;
