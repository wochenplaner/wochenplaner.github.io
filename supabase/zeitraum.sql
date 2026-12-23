-- Trägt einen Status für mehrere Tage auf einmal ein. Einmal NACH setup.sql ausführen.
-- Alles oder nichts: scheitert ein Tag, wird keiner gespeichert. Rückgabe: eine Nummer im Protokoll (leer = nichts geändert).
create function public.set_entries(p_days date[], p_slot int, p_status text, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_day date; v_id bigint; v_letzte bigint;
begin
  if public.my_slot() is null then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  if coalesce(cardinality(p_days), 0) not between 1 and 400 then
    raise exception 'Bitte einen Zeitraum bis zu einem Jahr wählen.' using errcode = '22023';
  end if;
  for v_day in select distinct d from unnest(p_days) d order by d loop
    v_id := public.set_entry(v_day, p_slot, p_status, p_note);
    v_letzte := coalesce(v_id, v_letzte);
  end loop;
  return v_letzte;
end $$;
revoke all on function public.set_entries(date[], int, text, text) from public, anon, authenticated, service_role;
grant execute on function public.set_entries(date[], int, text, text) to authenticated;
