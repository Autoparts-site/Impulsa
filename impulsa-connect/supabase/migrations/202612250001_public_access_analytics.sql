-- Impulsa Connect: métricas agregadas de abertura de links/QR.
-- Não armazena IP, nome, telefone, GPS, user-agent ou identificadores persistentes.
create table if not exists public.fid_public_access_events (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.fid_merchants(id) on delete cascade,
  program_id uuid null references public.fid_programs(id) on delete set null,
  event_key uuid not null,
  created_at timestamptz not null default now(),
  constraint fid_public_access_events_event_key_unique unique(event_key)
);
create index if not exists fid_public_access_events_merchant_created_idx
  on public.fid_public_access_events(merchant_id, created_at desc);
alter table public.fid_public_access_events enable row level security;
revoke all on public.fid_public_access_events from anon, authenticated;

create or replace function public.fid_track_public_access(
  p_merchant_id uuid, p_program_id uuid, p_event_key uuid
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_merchant_id is null or p_event_key is null then return false; end if;
  if not exists(select 1 from public.fid_merchants m where m.id=p_merchant_id) then return false; end if;
  if p_program_id is not null and not exists(
    select 1 from public.fid_programs p where p.id=p_program_id and p.merchant_id=p_merchant_id
  ) then return false; end if;
  insert into public.fid_public_access_events(merchant_id,program_id,event_key)
  values(p_merchant_id,p_program_id,p_event_key) on conflict(event_key) do nothing;
  return true;
end; $$;
revoke all on function public.fid_track_public_access(uuid,uuid,uuid) from public;
grant execute on function public.fid_track_public_access(uuid,uuid,uuid) to anon, authenticated;

create or replace function public.fid_platform_access_counts()
returns table(merchant_id uuid, access_count bigint)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.fid_is_platform_admin() then
    raise exception 'Acesso administrativo necessário' using errcode='42501';
  end if;
  return query select m.id, count(e.id)::bigint
  from public.fid_merchants m
  left join public.fid_public_access_events e on e.merchant_id=m.id
  group by m.id;
end; $$;
revoke all on function public.fid_platform_access_counts() from public;
grant execute on function public.fid_platform_access_counts() to authenticated;
