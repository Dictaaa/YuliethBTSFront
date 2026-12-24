-- Contador de visitas del BTS Christmas Tracker (BTSpastelito).
-- Ejecutar una vez en Supabase > SQL Editor.
--
-- Cada navegador genera un id aleatorio (sin datos personales) y lo guarda; recargar la
-- página no suma una visita nueva. La tabla queda cerrada: el público solo puede llamar
-- a la función, que inserta el id si es nuevo y devuelve el total.

create table if not exists public.tracker_visits (
  visitor_id uuid primary key,
  created_at timestamptz not null default now()
);

alter table public.tracker_visits enable row level security;
-- Sin políticas: nadie puede leer ni escribir la tabla directamente.

create or replace function public.register_tracker_visit(visitor uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
begin
  if visitor is not null then
    insert into public.tracker_visits (visitor_id) values (visitor)
    on conflict (visitor_id) do nothing;
  end if;
  return (select count(*) from public.tracker_visits);
end;
$$;

revoke all on function public.register_tracker_visit(uuid) from public;
grant execute on function public.register_tracker_visit(uuid) to anon, authenticated;
