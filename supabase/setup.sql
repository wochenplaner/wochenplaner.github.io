-- Schichtplan: einmal komplett im Supabase SQL Editor ausführen.
-- Grundsatz: Ohne Anmeldung UND Zuordnung zu einer der fünf Personen ist nichts lesbar.

create table public.members (
  slot    int primary key check (slot between 1 and 5),
  user_id uuid unique references auth.users(id) on delete set null,
  name    text not null check (char_length(btrim(name)) between 1 and 16),
  avatar  text check (avatar ~ '^[a-z0-9-]{1,30}$')
);
insert into public.members (slot, name)
  select n, 'Name ' || n from generate_series(1, 5) n;

create table public.entries (
  day        date not null,
  slot       int  not null references public.members(slot),
  status     text check (status in ('S','H','K','U','W','T')),  -- leer = normal
  note       text check (char_length(note) between 1 and 60),
  updated_at timestamptz not null default now(),
  updated_by int,
  primary key (day, slot),
  check (status is distinct from 'T' or note is not null),
  check (note is null or status is not null)
);

create table public.change_log (
  id         bigint generated always as identity primary key,
  day        date not null,
  slot       int  not null,
  old_status text, old_note text,
  new_status text, new_note text,
  changed_by int,                       -- leer = direkt in Supabase geändert
  changed_at timestamptz not null default now(),
  pushed_at  timestamptz
);
create index on public.change_log (slot, id desc);
create index on public.change_log (day, slot);

create table public.read_state (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  seen_log bigint not null default 0
);

create table public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

-- ---------- Funktionen ----------
create function public.my_slot() returns int
language sql stable security definer set search_path = '' as
$$ select slot from public.members where user_id = (select auth.uid()) $$;

-- Stempel und Protokoll setzt immer die Datenbank, nie das Handy.
create function public.entries_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := public.my_slot();
  return new;
end $$;
create trigger entries_stamp before insert or update on public.entries
  for each row execute function public.entries_stamp();

create function public.entries_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.change_log (day, slot, old_status, old_note, changed_by)
      values (old.day, old.slot, old.status, old.note, public.my_slot());
  elsif tg_op = 'INSERT' then
    insert into public.change_log (day, slot, new_status, new_note, changed_by)
      values (new.day, new.slot, new.status, new.note, new.updated_by);
  else
    insert into public.change_log (day, slot, old_status, old_note, new_status, new_note, changed_by)
      values (new.day, new.slot, old.status, old.note, new.status, new.note, new.updated_by);
  end if;
  return null;
end $$;
create trigger entries_log after insert or update or delete on public.entries
  for each row execute function public.entries_log();

-- Einziger Schreibweg der App. Rückgabe: Nummer im Protokoll (leer = nichts geändert).
create function public.set_entry(p_day date, p_slot int, p_status text, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_status text := nullif(btrim(p_status), '');
  v_note   text := nullif(btrim(p_note), '');
  v_hit    int;
begin
  if public.my_slot() is null then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  if p_day is null or p_day < current_date - 400 or p_day > current_date + 800 then
    raise exception 'Datum ausserhalb des Plans' using errcode = '22023';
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

create function public.mark_seen(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_slot() is null then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  insert into public.read_state as r (user_id, seen_log) values (auth.uid(), p_id)
    on conflict (user_id) do update set seen_log = greatest(r.seen_log, excluded.seen_log);
end $$;

create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_slot() is null then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  -- Nur die echten Push-Dienste von Google, Apple, Mozilla und Microsoft.
  if char_length(p_endpoint) > 1000 or char_length(p_p256dh) > 200 or char_length(p_auth) > 100
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/' then
    raise exception 'Unbekannter Push-Dienst' using errcode = '22023';
  end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_subs where endpoint in (
    select endpoint from public.push_subs where user_id = auth.uid()
    order by created_at desc offset 10);
end $$;

create function public.delete_push(p_endpoint text) returns void
language sql security definer set search_path = '' as
$$ delete from public.push_subs where endpoint = p_endpoint and user_id = (select auth.uid()) $$;

-- Nur im SQL Editor benutzbar: verknüpft ein Login mit einem Platz im Plan.
create function public.person_einrichten(p_slot int, p_email text, p_name text) returns text
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(btrim(p_email));
  if v_id is null then
    raise exception 'Kein Login mit dieser E-Mail. Zuerst unter Authentication > Users anlegen.';
  end if;
  update public.members set user_id = v_id, name = btrim(p_name) where slot = p_slot;
  if not found then raise exception 'Platz muss 1 bis 5 sein.'; end if;
  return 'Platz ' || p_slot || ' ist eingerichtet.';
end $$;

-- ---------- Rechte: erst alles weg, dann einzeln erlauben ----------
revoke all on public.members, public.entries, public.change_log, public.read_state, public.push_subs
  from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

alter table public.members    enable row level security;
alter table public.entries    enable row level security;
alter table public.change_log enable row level security;
alter table public.read_state enable row level security;
alter table public.push_subs  enable row level security;   -- keine Regel = in der App nicht lesbar

grant select (slot, name, avatar) on public.members to authenticated;
grant update (name, avatar)       on public.members to authenticated;
grant select on public.entries, public.change_log, public.read_state to authenticated;
grant execute on function public.my_slot(), public.set_entry(date, int, text, text),
  public.mark_seen(bigint), public.save_push(text, text, text), public.delete_push(text) to authenticated;

create policy members_read on public.members for select to authenticated
  using ((select public.my_slot()) is not null);
create policy members_own on public.members for update to authenticated
  using (slot = (select public.my_slot())) with check (slot = (select public.my_slot()));
create policy entries_read on public.entries for select to authenticated
  using ((select public.my_slot()) is not null);
create policy log_read on public.change_log for select to authenticated
  using ((select public.my_slot()) is not null);
create policy read_own on public.read_state for select to authenticated
  using (user_id = (select auth.uid()));

-- Für die Push-Funktion auf dem Server
grant select on public.members to service_role;
grant select, update on public.change_log to service_role;
grant select, delete on public.push_subs to service_role;

-- Sofort-Abgleich auf allen Handys
alter publication supabase_realtime add table public.members, public.entries, public.change_log;
