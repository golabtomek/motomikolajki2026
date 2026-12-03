-- Licznik osób w salach – schemat bazy
-- Tabele: profiles (konta), rooms (sale), room_events (historia kliknięć)

-- ───────────────────────── Tabele ─────────────────────────

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  login        text not null unique,
  display_name text,
  role         text not null check (role in ('admin', 'controller')),
  created_at   timestamptz not null default now()
);

create table public.rooms (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) > 0),
  capacity   integer not null check (capacity >= 0),
  count      integer not null default 0 check (count >= 0),
  version    bigint not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.room_events (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete set null,
  kind        text not null check (kind in ('in', 'out', 'reset')),
  count_after integer,
  client_id   uuid unique,
  created_at  timestamptz not null default now()
);

create index room_events_room_created_idx on public.room_events (room_id, created_at desc);
create index room_events_user_idx on public.room_events (user_id);

-- ───────────────────────── Pomocnicze ─────────────────────────

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Zmiana nazwy / limitu podbija wersję, żeby klienci przyjęli nowy stan
create or replace function public.rooms_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is distinct from old.name
     or new.capacity is distinct from old.capacity
     or new.sort_order is distinct from old.sort_order then
    new.version := old.version + 1;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger rooms_touch before update on public.rooms
for each row execute function public.rooms_touch();

-- ───────────────────────── Kliknięcia ─────────────────────────

-- +1 / -1. Atomowe, idempotentne (p_client_id), nie schodzi poniżej zera.
create or replace function public.click(p_room uuid, p_delta integer, p_client_id uuid)
returns table (count integer, version bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id bigint;
begin
  if public.my_role() is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_delta not in (1, -1) then
    raise exception 'invalid_delta' using errcode = '22023';
  end if;

  insert into public.room_events (room_id, user_id, kind, client_id)
  values (p_room, auth.uid(), case when p_delta = 1 then 'in' else 'out' end, p_client_id)
  on conflict (client_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- to kliknięcie zostało już policzone (ponowiona wysyłka)
    return query select r.count, r.version from public.rooms r where r.id = p_room;
    return;
  end if;

  return query
  update public.rooms r
     set count = greatest(r.count + p_delta, 0),
         version = r.version + 1
   where r.id = p_room
  returning r.count, r.version;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  update public.room_events e
     set count_after = (select r.count from public.rooms r where r.id = p_room)
   where e.id = v_event_id;
end;
$$;

create or replace function public.reset_room(p_room uuid)
returns table (count integer, version bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.my_role() is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  return query
  update public.rooms r
     set count = 0,
         version = r.version + 1
   where r.id = p_room
  returning r.count, r.version;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  insert into public.room_events (room_id, user_id, kind, count_after)
  values (p_room, auth.uid(), 'reset', 0);
end;
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.profiles    enable row level security;
alter table public.rooms       enable row level security;
alter table public.room_events enable row level security;

create policy "profiles: własny lub admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "rooms: odczyt dla kont" on public.rooms
  for select to authenticated
  using (public.my_role() is not null);

create policy "rooms: admin dodaje" on public.rooms
  for insert to authenticated
  with check (public.is_admin());

create policy "rooms: admin edytuje" on public.rooms
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "rooms: admin usuwa" on public.rooms
  for delete to authenticated
  using (public.is_admin());

create policy "room_events: odczyt admin" on public.room_events
  for select to authenticated
  using (public.is_admin());

-- ───────────────────────── Uprawnienia ─────────────────────────

revoke all on public.profiles, public.rooms, public.room_events from anon, authenticated;

grant select on public.profiles to authenticated;
grant select, insert, delete on public.rooms to authenticated;
grant update (name, capacity, sort_order) on public.rooms to authenticated;
grant select on public.room_events to authenticated;

grant all on public.profiles, public.rooms, public.room_events to service_role;

revoke execute on function public.click(uuid, integer, uuid) from public, anon;
revoke execute on function public.reset_room(uuid) from public, anon;
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.click(uuid, integer, uuid) to authenticated;
grant execute on function public.reset_room(uuid) to authenticated;
grant execute on function public.my_role() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ───────────────────────── Realtime ─────────────────────────

alter publication supabase_realtime add table public.rooms;
