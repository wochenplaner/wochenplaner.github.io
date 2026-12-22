-- Anmeldung mit Name + 6-stelliger PIN. Einmal NACH setup.sql im SQL Editor ausführen.
-- Die PIN selbst wird nirgends gespeichert. Nach 5 Fehlversuchen ist Pause: 15 Minuten, dann jeweils doppelt so lang (höchstens 24 Stunden).

create table public.pin_login (
  slot         int primary key references public.members(slot),
  pepper       text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  code_hash    bytea,
  code_until   timestamptz,
  fails        int not null default 0,
  locked_until timestamptz
);
insert into public.pin_login (slot) select slot from public.members;
alter table public.pin_login enable row level security;   -- keine Regel = in der App nicht lesbar
revoke all on public.pin_login from public, anon, authenticated;

-- Der Name dient zur Anmeldung, darf also nur einmal vorkommen.
create unique index members_name_key on public.members (lower(btrim(name)));

-- ---------- Nur im SQL Editor benutzbar ----------
drop function public.person_einrichten(int, text, text);

-- Neuer Startcode für einen Platz (z. B. PIN vergessen, Handy verloren). Meldet alte Geräte ab.
create function public.neuer_startcode(p_slot int) returns text
language plpgsql set search_path = '' as $$
declare
  v_abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_rnd bytea := substr(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 1, 4)
              || substr(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 1, 4);
  v_code text := '';
begin
  for i in 0..7 loop v_code := v_code || substr(v_abc, get_byte(v_rnd, i) % 32 + 1, 1); end loop;
  update public.pin_login set code_hash = sha256(convert_to(pepper || v_code, 'UTF8')),
    code_until = now() + interval '14 days', fails = 0, locked_until = null where slot = p_slot;
  if not found then raise exception 'Platz muss 1 bis 5 sein.'; end if;
  delete from auth.sessions where user_id = (select user_id from public.members where slot = p_slot);
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
end $$;

-- Trägt alle fünf Namen ein und zeigt zu jedem einen Startcode.
create function public.personen_anlegen(n1 text, n2 text, n3 text, n4 text, n5 text)
returns table (platz int, person text, startcode text)
language plpgsql set search_path = '' as $$
declare v_n text[] := array[n1, n2, n3, n4, n5];
begin
  if exists (select 1 from public.members where user_id is not null) then
    raise exception 'Es sind schon Personen angemeldet. Einzelnen Code neu erzeugen: select neuer_startcode(PLATZ);';
  end if;
  if (select count(distinct lower(btrim(x))) from unnest(v_n) x) < 5 then
    raise exception 'Jeder Name darf nur einmal vorkommen.';
  end if;
  update public.members set name = '#' || slot;   -- Platz machen, falls Namen getauscht werden
  for i in 1..5 loop
    update public.members set name = btrim(v_n[i]) where slot = i;
    platz := i; person := btrim(v_n[i]); startcode := public.neuer_startcode(i);
    return next;
  end loop;
end $$;

-- ---------- Nur für die Funktion "anmelden" auf dem Server ----------
-- Zählt jeden Versuch VOR der Prüfung mit. Leeres Ergebnis = unbekannt, gesperrt oder Startcode falsch.
create function public.pin_versuch(p_name text, p_user uuid, p_code text)
returns table (slot int, user_id uuid, email text, pepper text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v public.pin_login; m public.members;
begin
  select * into m from public.members x
    where (p_user is not null and x.user_id = p_user) or (p_user is null and lower(btrim(x.name)) = lower(btrim(p_name)));
  if not found then return; end if;
  select * into v from public.pin_login l where l.slot = m.slot for update;
  if v.locked_until > now() then return; end if;
  update public.pin_login l set fails = l.fails + 1,
    locked_until = case when (l.fails + 1) % 5 = 0
      then now() + least(interval '15 minutes' * power(2, least((l.fails + 1) / 5 - 1, 10)), interval '24 hours') end
    where l.slot = m.slot;
  if p_code is not null then
    if v.code_hash is null or v.code_until < now() or v.code_hash <> sha256(convert_to(
         v.pepper || upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')) then return; end if;
  elsif m.user_id is null then return;
  end if;
  return query select m.slot, m.user_id, (select u.email::text from auth.users u where u.id = m.user_id), v.pepper;
end $$;

-- Erfolg: Zähler zurück. Mit p_user: Startcode verbrauchen und Login mit dem Platz verknüpfen.
create function public.pin_erfolg(p_slot int, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.pin_login set fails = 0, locked_until = null where slot = p_slot;
  if p_user is not null then
    update public.pin_login set code_hash = null, code_until = null where slot = p_slot;
    update public.members set user_id = p_user where slot = p_slot;
  end if;
end $$;

revoke all on function public.neuer_startcode(int), public.personen_anlegen(text, text, text, text, text),
  public.pin_versuch(text, uuid, text), public.pin_erfolg(int, uuid) from public, anon, authenticated, service_role;
grant execute on function public.pin_versuch(text, uuid, text), public.pin_erfolg(int, uuid) to service_role;
