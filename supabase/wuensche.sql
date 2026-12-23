-- Wünsche zur App: jede Person sieht nur die eigenen, ausgewählte Plätze sehen alle.
-- Einmal NACH setup.sql ausführen. Danach festlegen, wer alle lesen darf: select wuensche_leser(1, 2);
create table public.wishes (
  id         bigint generated always as identity primary key,
  slot       int  not null references public.members(slot),
  text       text not null check (char_length(btrim(text)) between 1 and 500),
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create index on public.wishes (slot, id desc);
alter table public.members add column liest_wuensche boolean not null default false;

create function public.liest_wuensche() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select m.liest_wuensche from public.members m where m.user_id = (select auth.uid())), false) $$;

-- Wer und wann setzt die Datenbank. Höchstens 20 Wünsche je Person und Tag.
create function public.add_wish(p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_slot int := public.my_slot();
begin
  if v_slot is null then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_text, ''))) not between 1 and 500 then
    raise exception 'Bitte einen Text mit höchstens 500 Zeichen eingeben.' using errcode = '22023';
  end if;
  if (select count(*) from public.wishes where slot = v_slot and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Bitte morgen weiterschreiben: Das waren heute schon 20 Wünsche.' using errcode = '22023';
  end if;
  insert into public.wishes (slot, text) values (v_slot, btrim(p_text));
end $$;

-- Erledigt setzen oder zurücknehmen dürfen nur die Plätze, die alle Wünsche lesen.
create function public.wish_done(p_id bigint, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.liest_wuensche() then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  update public.wishes set done_at = case when p_done then now() end where id = p_id;
end $$;

-- Nur im SQL Editor benutzbar: genau diese Plätze sehen alle Wünsche.
create function public.wuensche_leser(variadic p_slots int[]) returns text
language plpgsql set search_path = '' as $$
begin
  update public.members set liest_wuensche = slot = any (p_slots) where slot > 0;
  return 'Alle Wünsche sehen jetzt: ' || coalesce((select string_agg(name, ', ' order by slot) from public.members where liest_wuensche), 'niemand');
end $$;

alter table public.wishes enable row level security;
revoke all on public.wishes from public, anon, authenticated;
revoke all on function public.liest_wuensche(), public.add_wish(text), public.wish_done(bigint, boolean),
  public.wuensche_leser(int[]) from public, anon, authenticated, service_role;
grant select on public.wishes to authenticated;
grant execute on function public.liest_wuensche(), public.add_wish(text), public.wish_done(bigint, boolean) to authenticated;
create policy wishes_read on public.wishes for select to authenticated
  using (slot = (select public.my_slot()) or (select public.liest_wuensche()));
