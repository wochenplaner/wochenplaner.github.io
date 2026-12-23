-- Eintragen geht nur im sichtbaren Zeitraum: eine Woche zurück bis Freitag in drei Wochen.
-- Einmal NACH setup.sql ausführen. Passend dazu in app.js: BACK und AHEAD.
create or replace function public.set_entry(p_day date, p_slot int, p_status text, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_status text := nullif(btrim(p_status), '');
  v_note   text := nullif(btrim(p_note), '');
  v_hit    int;
  v_montag date := date_trunc('week', now() at time zone 'Europe/Berlin')::date;
begin
  if public.my_slot() is null then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  if p_day is null or p_day < v_montag - 7 or p_day > v_montag + 25 then
    raise exception 'Bitte nur eine Woche zurück bis drei Wochen voraus eintragen.' using errcode = '22023';
  end if;
  if v_status is null and v_note is not null then v_status := 'T'; end if;
  if v_status = 'T' and v_note is null then v_status := null; end if;
  -- Leerer Eintrag auf leerem Feld: nichts zu tun.
  if v_status is null and not exists
     (select 1 from public.entries where day = p_day and slot = p_slot) then
    return null;
  end if;
  insert into public.entries as e (day, slot, status, note)
    values (p_day, p_slot, v_status, v_note)
  on conflict (day, slot) do update set status = excluded.status, note = excluded.note
    where (e.status, e.note) is distinct from (excluded.status, excluded.note);
  get diagnostics v_hit = row_count;
  if v_hit = 0 then return null; end if;
  return (select max(id) from public.change_log where day = p_day and slot = p_slot);
end $$;
