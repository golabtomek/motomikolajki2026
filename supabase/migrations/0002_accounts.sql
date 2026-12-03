-- Zarządzanie kontami bez klucza serwisowego:
-- funkcje SECURITY DEFINER tworzą użytkowników Supabase Auth (login → techniczny e-mail).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.login_email(p_login text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(trim(p_login)) || '@motomikolajki.local';
$$;

create or replace function private.create_account(
  p_login text, p_password text, p_display_name text, p_role text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := gen_random_uuid();
  v_login text := lower(trim(p_login));
  v_email text := private.login_email(p_login);
begin
  if v_login !~ '^[a-z0-9._-]{2,32}$' then
    raise exception 'Login może mieć 2–32 znaki: małe litery, cyfry, kropka, myślnik, podkreślnik.' using errcode = '22023';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Hasło musi mieć co najmniej 6 znaków.' using errcode = '22023';
  end if;
  if p_role not in ('admin', 'controller') then
    raise exception 'Nieznana rola.' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles where login = v_login)
     or exists (select 1 from auth.users where email = v_email) then
    raise exception 'Login „%” jest już zajęty.', v_login using errcode = '23505';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('login', v_login),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    v_id::text, v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  insert into public.profiles (id, login, display_name, role)
  values (v_id, v_login, nullif(trim(p_display_name), ''), p_role);

  return v_id;
end;
$$;

-- ───────── Pierwsza konfiguracja: działa tylko, gdy nie ma żadnego admina ─────────

create or replace function public.setup_needed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where role = 'admin');
$$;

create or replace function public.setup_first_admin(p_login text, p_password text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('setup_first_admin'));
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'Konfiguracja została już wykonana.' using errcode = '42501';
  end if;
  return private.create_account(p_login, p_password, p_display_name, 'admin');
end;
$$;

-- ───────── Funkcje administratora ─────────

create or replace function public.admin_create_user(p_login text, p_password text, p_display_name text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Brak uprawnień.' using errcode = '42501';
  end if;
  return private.create_account(p_login, p_password, p_display_name, p_role);
end;
$$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Brak uprawnień.' using errcode = '42501';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Hasło musi mieć co najmniej 6 znaków.' using errcode = '22023';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user;
  if not found then
    raise exception 'Nie znaleziono konta.' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Brak uprawnień.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Nie możesz usunąć własnego konta.' using errcode = '22023';
  end if;
  if (select role from public.profiles where id = p_user) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'Nie można usunąć ostatniego administratora.' using errcode = '22023';
  end if;
  delete from auth.users where id = p_user;
  if not found then
    raise exception 'Nie znaleziono konta.' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function private.login_email(text) from public, anon, authenticated;
revoke execute on function private.create_account(text, text, text, text) from public, anon, authenticated;

revoke execute on function public.setup_needed() from public;
revoke execute on function public.setup_first_admin(text, text, text) from public;
revoke execute on function public.admin_create_user(text, text, text, text) from public, anon;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
revoke execute on function public.admin_delete_user(uuid) from public, anon;

grant execute on function public.setup_needed() to anon, authenticated;
grant execute on function public.setup_first_admin(text, text, text) to anon, authenticated;
grant execute on function public.admin_create_user(text, text, text, text) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
