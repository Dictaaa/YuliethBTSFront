-- =====================================================================
--  Árbol de deseos ARMY · BTSpastelito
--  Ejecutar TODO este archivo en Supabase → SQL Editor → Run.
--
--  Seguridad: la página usa solo la clave pública (anon). Nadie puede leer
--  ni escribir la tabla directamente: todo pasa por las funciones de abajo,
--  que validan el texto, limitan 1 deseo por dispositivo y nunca devuelven
--  datos internos (dispositivo, IP).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------
-- 1. Tabla de deseos
-- ---------------------------------------------------------------------
create table if not exists public.wishes (
  id           uuid primary key default gen_random_uuid(),
  device_id    uuid not null,                       -- id aleatorio guardado en el navegador
  ip_hash      text,                                -- IP cifrada (sha256), solo para frenar spam
  name         text check (name is null or char_length(name) between 1 and 24),
  message      text not null check (char_length(message) between 3 and 120),
  ornament     smallint not null default 0 check (ornament between 0 and 7),  -- estilo de la esfera
  status       text not null default 'visible'
               check (status in ('visible', 'hidden', 'removed')),
               -- visible: se ve en el árbol · hidden: ocultado por moderación · removed: borrado por su dueña
  photo_path   text,                                -- ruta en el bucket wish-photos
  photo_status text not null default 'none'
               check (photo_status in ('none', 'awaiting', 'pending', 'approved', 'rejected', 'removed')),
               -- awaiting: esperando subida · pending: en revisión · approved: se muestra
  created_at   timestamptz not null default now()
);

-- 1 deseo por dispositivo (si lo borra, puede volver a escribir uno)
create unique index if not exists wishes_one_per_device on public.wishes (device_id) where status <> 'removed';
create index if not exists wishes_ip_recent on public.wishes (ip_hash, created_at);
create index if not exists wishes_visible_recent on public.wishes (created_at desc) where status = 'visible';

alter table public.wishes enable row level security;          -- sin políticas = sin acceso directo
revoke all on table public.wishes from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Palabras no permitidas (agrega más cuando quieras)
--    Se comparan sin tildes, sin mayúsculas, sin letras repetidas y
--    detectando trucos como "1d10t4". Bloquean también palabras que
--    EMPIECEN así (ej.: "idiota" bloquea "idiotas").
-- ---------------------------------------------------------------------
create table if not exists public.wish_banned_words (word text primary key);
alter table public.wish_banned_words enable row level security;
revoke all on table public.wish_banned_words from anon, authenticated;

insert into public.wish_banned_words (word) values
  ('puta'), ('puto'), ('mierda'), ('pendej'), ('idiota'), ('estupid'), ('imbecil'),
  ('marica'), ('maricon'), ('verga'), ('culo'), ('perra'), ('zorra'), ('malparid'),
  ('hijueputa'), ('hijo de puta'), ('gonorrea'), ('cabron'), ('joder'), ('follar'),
  ('porno'), ('sexo'), ('chinga'), ('mamaguevo'), ('muerete'), ('suicidate'), ('matate'),
  ('fuck'), ('shit'), ('bitch'), ('whore'), ('slut'), ('dick'), ('pussy'), ('cunt'),
  ('nigg'), ('retard'), ('kill yourself'), ('kys')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 3. Funciones internas (no se pueden llamar desde la página)
-- ---------------------------------------------------------------------
create or replace function public.wish_normalize(t text) returns text
language sql stable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    translate(extensions.unaccent('extensions.unaccent'::regdictionary, lower(coalesce(t, ''))), '4310$@5', 'aeiosas'),
    '[^a-z0-9]+', ' ', 'g'),          -- solo letras y números
    '(.)\1+', '\1', 'g'),             -- "putaaa" → "puta"
    '\s+', ' ', 'g'))
$$;

create or replace function public.wish_is_clean(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.wish_banned_words b
    where (' ' || public.wish_normalize(t)) like ('% ' || public.wish_normalize(b.word) || '%')
  )
$$;

create or replace function public.wish_ip_hash() returns text
language plpgsql stable set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text;
begin
  ip := btrim(split_part(coalesce(h ->> 'x-forwarded-for', h ->> 'x-real-ip', ''), ',', 1));
  if ip = '' then return null; end if;
  return encode(extensions.digest('btspastelito-deseos:' || ip, 'sha256'), 'hex');
end $$;

-- ---------------------------------------------------------------------
-- 4. Funciones públicas (las usa la página)
-- ---------------------------------------------------------------------

-- Crear el deseo. Si p_with_photo = true devuelve la ruta donde subir la foto.
create or replace function public.add_wish(
  p_device uuid,
  p_message text,
  p_name text default null,
  p_ornament int default 0,
  p_with_photo boolean default false
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_ip   text := public.wish_ip_hash();
  v_msg  text := btrim(regexp_replace(coalesce(p_message, ''), '\s+', ' ', 'g'));
  v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  v_id   uuid;
begin
  if p_device is null then raise exception 'falta_dispositivo'; end if;
  if exists (select 1 from public.wishes where device_id = p_device and status <> 'removed') then
    raise exception 'ya_tienes_deseo';
  end if;
  if char_length(v_msg) < 3 or char_length(v_msg) > 120 then raise exception 'largo_invalido'; end if;
  if v_name is not null and char_length(v_name) > 24 then raise exception 'nombre_largo'; end if;
  -- sin enlaces, @usuarios ni teléfonos (spam y privacidad)
  if (v_msg || ' ' || coalesce(v_name, '')) ~* '(https?://|www\.|\.(com|net|org|co|io|ly)\y|@\w)' then
    raise exception 'sin_enlaces';
  end if;
  if (v_msg || ' ' || coalesce(v_name, '')) ~ '(\d[\s.-]?){7,}' then raise exception 'sin_telefonos'; end if;
  if not public.wish_is_clean(v_msg || ' ' || coalesce(v_name, '')) then raise exception 'texto_no_permitido'; end if;
  -- máximo 5 deseos al día desde la misma conexión (familias o colegios comparten IP)
  if v_ip is not null and (
    select count(*) from public.wishes where ip_hash = v_ip and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'demasiados_deseos';
  end if;

  insert into public.wishes (device_id, ip_hash, name, message, ornament, photo_status)
  values (p_device, v_ip, v_name, v_msg, least(greatest(coalesce(p_ornament, 0), 0), 7),
          case when p_with_photo then 'awaiting' else 'none' end)
  returning id into v_id;

  return json_build_object('id', v_id, 'upload_path', case when p_with_photo then v_id::text end);
exception
  when unique_violation then raise exception 'ya_tienes_deseo';
end $$;

-- Tras subir la foto, la deja "en revisión"
create or replace function public.confirm_wish_photo(p_device uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v public.wishes;
begin
  select * into v from public.wishes where device_id = p_device and status <> 'removed';
  if not found or v.photo_status <> 'awaiting' then raise exception 'sin_foto_pendiente'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'wish-photos' and o.name = v.id::text) then
    raise exception 'foto_no_subida';
  end if;
  update public.wishes set photo_status = 'pending', photo_path = v.id::text where id = v.id;
  return 'pending';
end $$;

-- Deseos visibles para pintar el árbol (las fotos solo si están aprobadas)
create or replace function public.list_wishes(p_limit int default 300, p_before timestamptz default null)
returns table (id uuid, name text, message text, ornament smallint, photo_path text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.id, w.name, w.message, w.ornament,
         case when w.photo_status = 'approved' then w.photo_path end,
         w.created_at
  from public.wishes w
  where w.status = 'visible' and (p_before is null or w.created_at < p_before)
  order by w.created_at desc
  limit least(greatest(coalesce(p_limit, 300), 1), 500)
$$;

create or replace function public.wish_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.wishes where status = 'visible'
$$;

-- El deseo de este dispositivo (para mostrar "tu esfera" y el estado de la foto)
create or replace function public.my_wish(p_device uuid)
returns table (id uuid, name text, message text, ornament smallint, status text, photo_path text, photo_status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.id, w.name, w.message, w.ornament, w.status, w.photo_path, w.photo_status, w.created_at
  from public.wishes w
  where w.device_id = p_device and w.status <> 'removed'
$$;

-- Borrar mi deseo (y retirar mi foto). Luego puede escribir uno nuevo.
create or replace function public.delete_my_wish(p_device uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.wishes
  set status = 'removed',
      photo_status = case when photo_status = 'none' then 'none' else 'removed' end
  where device_id = p_device and status <> 'removed';
  return found;
end $$;

-- La usa la política del bucket: solo se puede subir la foto de un deseo recién creado
create or replace function public.wish_can_upload(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.wishes w
    where w.id::text = p_name
      and w.photo_status = 'awaiting'
      and w.created_at > now() - interval '1 hour'
  )
$$;

-- Permisos: las internas, cerradas; las públicas, para la clave anon
revoke execute on function public.wish_normalize(text) from public, anon, authenticated;
revoke execute on function public.wish_is_clean(text) from public, anon, authenticated;
revoke execute on function public.wish_ip_hash() from public, anon, authenticated;

grant execute on function public.add_wish(uuid, text, text, int, boolean) to anon, authenticated;
grant execute on function public.confirm_wish_photo(uuid) to anon, authenticated;
grant execute on function public.list_wishes(int, timestamptz) to anon, authenticated;
grant execute on function public.wish_count() to anon, authenticated;
grant execute on function public.my_wish(uuid) to anon, authenticated;
grant execute on function public.delete_my_wish(uuid) to anon, authenticated;
grant execute on function public.wish_can_upload(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Bucket de fotos (máx. 300 KB; la página las recorta a 256×256 con el gorro)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wish-photos', 'wish-photos', true, 307200, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Solo subir (no sobrescribir ni borrar), y solo a la ruta de su propio deseo
drop policy if exists "wish photos: subir la de mi deseo" on storage.objects;
create policy "wish photos: subir la de mi deseo"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'wish-photos' and public.wish_can_upload(name));
