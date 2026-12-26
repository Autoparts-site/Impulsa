-- Additive migration for Impulsa Connect. Does not drop or rewrite existing business data.
-- Applies to the authorized project only: yshnkqgzcuwvcaexrxux.

create table if not exists public.fid_policy_versions (
  singleton boolean primary key default true check (singleton=true),
  terms_version text not null default '1.0' check (char_length(terms_version) between 1 and 40),
  privacy_version text not null default '1.0' check (char_length(privacy_version) between 1 and 40),
  updated_at timestamptz not null default now()
);
insert into public.fid_policy_versions(singleton,terms_version,privacy_version) values(true,'1.0','1.0') on conflict(singleton) do nothing;
alter table public.fid_policy_versions enable row level security;
revoke all on public.fid_policy_versions from anon,authenticated;

create or replace function public.fid_get_policy_versions()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object('terms',terms_version,'privacy',privacy_version,'updated_at',updated_at)
  from public.fid_policy_versions where singleton=true;
$function$;
revoke all on function public.fid_get_policy_versions() from public;
grant execute on function public.fid_get_policy_versions() to anon,authenticated;

create or replace function public.fid_platform_set_policy_versions(p_terms_version text,p_privacy_version text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_row public.fid_policy_versions%rowtype;
begin
  if not private.fid_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
  if p_terms_version !~ '^[A-Za-z0-9._-]{1,40}$' or p_privacy_version !~ '^[A-Za-z0-9._-]{1,40}$' then raise exception 'Versão inválida'; end if;
  update public.fid_policy_versions set terms_version=p_terms_version,privacy_version=p_privacy_version,updated_at=now() where singleton=true returning * into v_row;
  return jsonb_build_object('terms',v_row.terms_version,'privacy',v_row.privacy_version,'updated_at',v_row.updated_at);
end;
$function$;
revoke all on function public.fid_platform_set_policy_versions(text,text) from public;
grant execute on function public.fid_platform_set_policy_versions(text,text) to authenticated;

alter table public.fid_programs add column if not exists referral_enabled boolean not null default false;
alter table public.fid_referrals add column if not exists program_id uuid references public.fid_programs(id) on delete set null;
create unique index if not exists fid_referrals_referred_unique_idx on public.fid_referrals(merchant_id,referred_customer_id) where referred_customer_id is not null;

create table if not exists public.fid_customer_consents (
  id bigint generated always as identity primary key,
  merchant_id uuid not null references public.fid_merchants(id) on delete cascade,
  customer_id uuid not null references public.fid_customers(id) on delete cascade,
  card_id uuid not null references public.fid_cards(id) on delete cascade,
  purpose text not null check (purpose in ('service_terms','privacy_notice','marketing','location','push')),
  granted boolean not null,
  policy_version text not null check (char_length(policy_version) between 1 and 40),
  source text not null default 'public_card_join' check (source in ('public_card_join','customer_portal','wallet','settings')),
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists fid_customer_consents_card_purpose_idx on public.fid_customer_consents(card_id,purpose,created_at desc);
create index if not exists fid_customer_consents_customer_idx on public.fid_customer_consents(customer_id,created_at desc);
alter table public.fid_customer_consents enable row level security;
revoke all on public.fid_customer_consents from anon, authenticated;

create table if not exists public.fid_customer_locations (
  id bigint generated always as identity primary key,
  merchant_id uuid not null references public.fid_merchants(id) on delete cascade,
  customer_id uuid not null references public.fid_customers(id) on delete cascade,
  card_id uuid not null references public.fid_cards(id) on delete cascade,
  latitude numeric(7,3) not null check (latitude between -90 and 90),
  longitude numeric(7,3) not null check (longitude between -180 and 180),
  accuracy_m integer check (accuracy_m is null or accuracy_m between 0 and 100000),
  captured_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '30 days')
);
create index if not exists fid_customer_locations_expires_idx on public.fid_customer_locations(expires_at);
alter table public.fid_customer_locations enable row level security;
revoke all on public.fid_customer_locations from anon, authenticated;

create table if not exists public.fid_public_access_events (
  id bigint generated always as identity primary key,
  merchant_id uuid not null references public.fid_merchants(id) on delete cascade,
  program_id uuid references public.fid_programs(id) on delete set null,
  event_key uuid not null unique,
  fingerprint_hash text,
  created_at timestamptz not null default now()
);
alter table public.fid_public_access_events add column if not exists fingerprint_hash text;
create index if not exists fid_public_access_events_merchant_created_idx on public.fid_public_access_events(merchant_id,created_at desc);
alter table public.fid_public_access_events enable row level security;
revoke all on public.fid_public_access_events from anon, authenticated;

create table if not exists public.fid_public_rate_limits (
  action text not null,
  fingerprint_hash text not null,
  period_start date not null default current_date,
  hits integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(action,fingerprint_hash,period_start)
);
alter table public.fid_public_rate_limits enable row level security;
revoke all on public.fid_public_rate_limits from anon, authenticated;

create table if not exists public.fid_push_subscriptions (
  id bigint generated always as identity primary key,
  merchant_id uuid not null references public.fid_merchants(id) on delete cascade,
  customer_id uuid not null references public.fid_customers(id) on delete cascade,
  card_id uuid not null references public.fid_cards(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  user_agent text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fid_push_subscriptions_merchant_idx on public.fid_push_subscriptions(merchant_id,active);
alter table public.fid_push_subscriptions enable row level security;
revoke all on public.fid_push_subscriptions from anon, authenticated;

-- A signup through Supabase Auth creates a pending merchant application from metadata.
create or replace function public.fid_create_application_after_signup()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_company text := trim(coalesce(new.raw_user_meta_data->>'company_name',''));
  v_owner text := trim(coalesce(new.raw_user_meta_data->>'owner_name',''));
  v_phone text := trim(coalesce(new.raw_user_meta_data->>'phone',''));
begin
  if v_company <> '' and v_owner <> '' and v_phone <> '' then
    insert into public.fid_merchant_applications(applicant_user_id,company_name,owner_name,email,phone,status)
    values(new.id,left(v_company,120),left(v_owner,120),lower(new.email),left(v_phone,30),'pending')
    on conflict(applicant_user_id) do nothing;
  end if;
  return new;
end;
$function$;
revoke all on function public.fid_create_application_after_signup() from public, anon, authenticated;
drop trigger if exists fid_auth_user_create_merchant_application on auth.users;
create trigger fid_auth_user_create_merchant_application
  after insert on auth.users
  for each row execute function public.fid_create_application_after_signup();

create or replace function public.fid_public_register_customer_card(
  p_merchant_id uuid,
  p_program_id uuid,
  p_full_name text,
  p_phone text,
  p_terms_version text default null,
  p_marketing_opt_in boolean default false,
  p_location_opt_in boolean default false,
  p_privacy_version text default '1.0',
  p_fingerprint_hash text default null,
  p_user_agent text default null,
  p_location_lat numeric default null,
  p_location_lng numeric default null,
  p_location_accuracy integer default null,
  p_referral_code text default null
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_customer_id uuid;
  v_card_id uuid;
  v_token text;
  v_phone text;
  v_count integer;
  v_referrer uuid;
  v_referrer_card uuid;
  v_terms_version text;
  v_privacy_version text;
begin
  if length(trim(coalesce(p_full_name,''))) < 2 or length(trim(p_full_name)) > 120 then raise exception 'Nome inválido'; end if;
  v_phone := regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
  if length(v_phone) < 8 or length(v_phone) > 15 then raise exception 'Telefone inválido'; end if;
  select terms_version,privacy_version into v_terms_version,v_privacy_version from public.fid_policy_versions where singleton=true;
  if v_terms_version is null or v_privacy_version is null then raise exception 'Versões de política não configuradas'; end if;
  if not exists(select 1 from public.fid_merchants m where m.id=p_merchant_id and m.status='active') or private.fid_merchant_access_suspended(p_merchant_id) then raise exception 'Estabelecimento indisponível'; end if;
  if not exists(select 1 from public.fid_programs p where p.id=p_program_id and p.merchant_id=p_merchant_id and p.active) then raise exception 'Programa indisponível'; end if;

  delete from public.fid_public_rate_limits where period_start < current_date - 7;
  if p_fingerprint_hash is not null and p_fingerprint_hash ~ '^[a-f0-9]{64}$' then
    insert into public.fid_public_rate_limits(action,fingerprint_hash,period_start,hits)
    values('card_join',p_fingerprint_hash,current_date,1)
    on conflict(action,fingerprint_hash,period_start) do update
      set hits=public.fid_public_rate_limits.hits+1,updated_at=now()
    returning hits into v_count;
    if v_count > 12 then raise exception 'Limite diário de adesões atingido'; end if;
  end if;

  insert into public.fid_customers(merchant_id,full_name,phone,normalized_phone,consent_marketing)
  values(p_merchant_id,trim(p_full_name),trim(p_phone),v_phone,coalesce(p_marketing_opt_in,false))
  on conflict(merchant_id,normalized_phone)
  do update set full_name=excluded.full_name,phone=excluded.phone,consent_marketing=excluded.consent_marketing,updated_at=now()
  returning id into v_customer_id;

  insert into public.fid_cards(merchant_id,program_id,customer_id)
  values(p_merchant_id,p_program_id,v_customer_id)
  on conflict(program_id,customer_id) do update set updated_at=now()
  returning id,public_token into v_card_id,v_token;
  if exists(select 1 from public.fid_cards where id=v_card_id and status <> 'active') then raise exception 'Este cartão está bloqueado'; end if;

  delete from public.fid_customer_locations where expires_at < now();
  insert into public.fid_customer_consents(merchant_id,customer_id,card_id,purpose,granted,policy_version,source,user_agent)
  values
    (p_merchant_id,v_customer_id,v_card_id,'service_terms',true,left(v_terms_version,40),'public_card_join',left(p_user_agent,250)),
    (p_merchant_id,v_customer_id,v_card_id,'privacy_notice',true,left(v_privacy_version,40),'public_card_join',left(p_user_agent,250)),
    (p_merchant_id,v_customer_id,v_card_id,'marketing',coalesce(p_marketing_opt_in,false),left(v_privacy_version,40),'public_card_join',left(p_user_agent,250)),
    (p_merchant_id,v_customer_id,v_card_id,'location',coalesce(p_location_opt_in,false),left(v_privacy_version,40),'public_card_join',left(p_user_agent,250));
  if coalesce(p_location_opt_in,false) and p_location_lat between -90 and 90 and p_location_lng between -180 and 180 then
    insert into public.fid_customer_locations(merchant_id,customer_id,card_id,latitude,longitude,accuracy_m)
    values(p_merchant_id,v_customer_id,v_card_id,round(p_location_lat,3),round(p_location_lng,3),p_location_accuracy);
  end if;

  if coalesce(trim(p_referral_code),'') <> '' then
    select r.referrer_customer_id into v_referrer from public.fid_referrals r
    where r.merchant_id=p_merchant_id and r.program_id=p_program_id
      and upper(r.referral_code)=upper(trim(p_referral_code)) and r.status='pending'
      and r.referrer_customer_id<>v_customer_id
      and exists(select 1 from public.fid_programs pr where pr.id=p_program_id and pr.referral_enabled=true)
    for update;
    if v_referrer is not null then
      select c.id into v_referrer_card from public.fid_cards c
      where c.merchant_id=p_merchant_id and c.program_id=p_program_id
        and c.customer_id=v_referrer and c.status='active' limit 1;
      if v_referrer_card is not null then
        update public.fid_referrals set referred_customer_id=v_customer_id,status='rewarded'
        where merchant_id=p_merchant_id and program_id=p_program_id and upper(referral_code)=upper(trim(p_referral_code)) and status='pending';
        insert into public.fid_stamp_ledger(merchant_id,card_id,delta,entry_type,description,source_reference)
        values(p_merchant_id,v_referrer_card,1,'earned','Selo por indicação',trim(p_referral_code)),
              (p_merchant_id,v_card_id,1,'earned','Selo por indicação',trim(p_referral_code));
      end if;
    end if;
  end if;

  return jsonb_build_object('card_id',v_card_id,'public_token',v_token,'short_code',(select c.short_code from public.fid_cards c where c.id=v_card_id));
end;
$function$;
revoke all on function public.fid_public_register_customer_card(uuid,uuid,text,text,text,boolean,boolean,text,text,text,numeric,numeric,integer,text) from public;
grant execute on function public.fid_public_register_customer_card(uuid,uuid,text,text,text,boolean,boolean,text,text,text,numeric,numeric,integer,text) to anon, authenticated;

create or replace function public.fid_track_public_access(
  p_merchant_id uuid,p_program_id uuid,p_event_key uuid,p_fingerprint_hash text default null
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare v_hits integer;
begin
  if not exists(select 1 from public.fid_merchants where id=p_merchant_id and status='active') then return false; end if;
  if p_fingerprint_hash ~ '^[a-f0-9]{64}$' then
    insert into public.fid_public_rate_limits(action,fingerprint_hash,period_start,hits) values('access',p_fingerprint_hash,current_date,1)
    on conflict(action,fingerprint_hash,period_start) do update set hits=public.fid_public_rate_limits.hits+1,updated_at=now() returning hits into v_hits;
    if v_hits>200 then return false; end if;
  end if;
  if p_program_id is not null and not exists(select 1 from public.fid_programs where id=p_program_id and merchant_id=p_merchant_id) then return false; end if;
  insert into public.fid_public_access_events(merchant_id,program_id,event_key,fingerprint_hash)
  values(p_merchant_id,p_program_id,p_event_key,case when p_fingerprint_hash ~ '^[a-f0-9]{64}$' then p_fingerprint_hash else null end)
  on conflict(event_key) do nothing;
  return true;
end;
$function$;
revoke all on function public.fid_track_public_access(uuid,uuid,uuid,text) from public;
grant execute on function public.fid_track_public_access(uuid,uuid,uuid,text) to anon, authenticated;

drop function if exists public.fid_track_public_access(uuid,uuid,uuid);

create or replace function public.fid_update_customer_consent(
  p_card_token text,p_purpose text,p_granted boolean,p_policy_version text default null,p_user_agent text default null,
  p_location_lat numeric default null,p_location_lng numeric default null,p_location_accuracy integer default null
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare v_card public.fid_cards%rowtype; v_policy_version text;
begin
  if p_purpose not in ('service_terms','privacy_notice','marketing','location','push') then raise exception 'Finalidade inválida'; end if;
  if p_purpose in ('service_terms','privacy_notice') and not p_granted then raise exception 'A aceitação dos termos é necessária para manter o cartão ativo'; end if;
  select case when p_purpose='service_terms' then terms_version else privacy_version end into v_policy_version from public.fid_policy_versions where singleton=true;
  if v_policy_version is null then raise exception 'Versões de política não configuradas'; end if;
  select * into v_card from public.fid_cards where public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$' for update;
  if not found then raise exception 'Cartão não encontrado'; end if;
  insert into public.fid_customer_consents(merchant_id,customer_id,card_id,purpose,granted,policy_version,source,user_agent)
  values(v_card.merchant_id,v_card.customer_id,v_card.id,p_purpose,p_granted,left(v_policy_version,40),'customer_portal',left(p_user_agent,250));
  if p_purpose='marketing' then update public.fid_customers set consent_marketing=p_granted,updated_at=now() where id=v_card.customer_id; end if;
  if p_purpose='push' and not p_granted then update public.fid_push_subscriptions set active=false,updated_at=now() where card_id=v_card.id; end if;
  if p_purpose='location' then
    delete from public.fid_customer_locations where card_id=v_card.id;
    if p_granted and p_location_lat between -90 and 90 and p_location_lng between -180 and 180 then
      insert into public.fid_customer_locations(merchant_id,customer_id,card_id,latitude,longitude,accuracy_m)
      values(v_card.merchant_id,v_card.customer_id,v_card.id,round(p_location_lat,3),round(p_location_lng,3),p_location_accuracy);
    end if;
  end if;
  return true;
end;
$function$;
revoke all on function public.fid_update_customer_consent(text,text,boolean,text,text,numeric,numeric,integer) from public;
grant execute on function public.fid_update_customer_consent(text,text,boolean,text,text,numeric,numeric,integer) to anon, authenticated;

create or replace function public.fid_save_push_subscription(
  p_card_token text,p_endpoint text,p_p256dh text,p_auth text,p_user_agent text default null
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare v_card public.fid_cards%rowtype; v_push_allowed boolean;
begin
  select * into v_card from public.fid_cards where public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$';
  if not found then raise exception 'Cartão não encontrado'; end if;
  select c.granted into v_push_allowed from public.fid_customer_consents c where c.card_id=v_card.id and c.purpose='push' order by c.created_at desc limit 1;
  if coalesce(v_push_allowed,false) is not true then raise exception 'Notificações não autorizadas pelo cliente'; end if;
  if length(p_endpoint)>2048 or p_endpoint !~ '^https://' or p_endpoint ~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)' or length(p_p256dh)>200 or length(p_auth)>200 then raise exception 'Inscrição inválida'; end if;
  insert into public.fid_push_subscriptions(merchant_id,customer_id,card_id,endpoint,p256dh,auth_secret,user_agent,active)
  values(v_card.merchant_id,v_card.customer_id,v_card.id,p_endpoint,p_p256dh,p_auth,left(p_user_agent,250),true)
  on conflict(endpoint) do update set merchant_id=excluded.merchant_id,customer_id=excluded.customer_id,card_id=excluded.card_id,p256dh=excluded.p256dh,auth_secret=excluded.auth_secret,active=true,updated_at=now();
  return true;
end;
$function$;
revoke all on function public.fid_save_push_subscription(text,text,text,text,text) from public;
grant execute on function public.fid_save_push_subscription(text,text,text,text,text) to anon, authenticated;

create or replace function public.fid_get_push_subscriptions(p_merchant_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not private.fid_has_permission(p_merchant_id,'stamps.issue') then raise exception 'Not authorized' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth_secret),'card_token',c.public_token))
    from public.fid_push_subscriptions s join public.fid_cards c on c.id=s.card_id where s.merchant_id=p_merchant_id and s.active),'[]'::jsonb);
end;
$function$;
revoke all on function public.fid_get_push_subscriptions(uuid) from public;
grant execute on function public.fid_get_push_subscriptions(uuid) to authenticated;

create or replace function public.fid_deactivate_push_subscription(p_id bigint,p_merchant_id uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.fid_has_permission(p_merchant_id,'stamps.issue') then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.fid_push_subscriptions set active=false,updated_at=now() where id=p_id and merchant_id=p_merchant_id;
  return found;
end;
$function$;
revoke all on function public.fid_deactivate_push_subscription(bigint,uuid) from public;
grant execute on function public.fid_deactivate_push_subscription(bigint,uuid) to authenticated;

comment on table public.fid_customer_locations is 'Optional coarse customer location, captured only after browser permission and removed after 30 days or consent revocation.';
comment on table public.fid_customer_consents is 'Append-only consent history for customer cards; latest record per purpose determines current preference.';
comment on table public.fid_public_access_events is 'Deduplicated public card/link/QR access events; no customer PII is stored.';
comment on table public.fid_push_subscriptions is 'Web Push subscriptions, stored only after explicit push consent.';


create or replace function private.fid_merchant_access_suspended(p_merchant_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce((
    select coalesce(s.access_suspended,false)
      or coalesce(s.manual_access_suspended,false)
      or coalesce(s.status,'trial') in ('suspended','cancelled')
      or exists(select 1 from public.fid_platform_payments pay where pay.merchant_id=s.merchant_id and pay.paid=false and pay.amount>0 and coalesce(pay.due_date,date_trunc('month',pay.period_month)::date+14)<current_date)
      or (coalesce(s.status,'trial') in ('active','past_due') and coalesce(s.billing_amount,0)>0
        and current_date>date_trunc('month',current_date)::date+coalesce(s.billing_due_day,15)-1
        and not exists(select 1 from public.fid_platform_payments pay where pay.merchant_id=s.merchant_id and pay.period_month=date_trunc('month',current_date)::date and pay.paid=true))
    from public.fid_subscriptions s where s.merchant_id=p_merchant_id
  ),false);
$function$;
revoke all on function private.fid_merchant_access_suspended(uuid) from public,anon,authenticated;

create or replace function public.fid_public_program_by_slug(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'merchant_id',m.id,'merchant_name',m.name,'merchant_slug',m.slug,'merchant_logo',m.logo_path,
    'program_id',p.id,'program_name',p.name,'stamps_required',p.stamps_required,
    'reward_description',p.reward_description
  )
  from public.fid_merchants m
  join public.fid_programs p on p.merchant_id=m.id and p.active
  where m.slug=p_slug and m.status='active' and not private.fid_merchant_access_suspended(m.id)
  order by p.created_at asc limit 1;
$function$;
revoke all on function public.fid_public_program_by_slug(text) from public;
grant execute on function public.fid_public_program_by_slug(text) to anon, authenticated;

-- Merchant owners can upload only inside their own folder in the existing public logo bucket.
drop policy if exists fid_merchant_logo_owner_insert on storage.objects;
create policy fid_merchant_logo_owner_insert on storage.objects
for insert to authenticated
with check (
  bucket_id='fid-merchant-logos'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then private.fid_has_permission(((storage.foldername(name))[1])::uuid,'merchant.manage') else false end
);
drop policy if exists fid_merchant_logo_owner_update on storage.objects;
create policy fid_merchant_logo_owner_update on storage.objects
for update to authenticated
using (
  bucket_id='fid-merchant-logos'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then private.fid_has_permission(((storage.foldername(name))[1])::uuid,'merchant.manage') else false end
)
with check (
  bucket_id='fid-merchant-logos'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then private.fid_has_permission(((storage.foldername(name))[1])::uuid,'merchant.manage') else false end
);
drop policy if exists fid_merchant_logo_owner_delete on storage.objects;
create policy fid_merchant_logo_owner_delete on storage.objects
for delete to authenticated
using (
  bucket_id='fid-merchant-logos'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then private.fid_has_permission(((storage.foldername(name))[1])::uuid,'merchant.manage') else false end
);

create or replace function public.fid_set_my_merchant_logo(p_merchant_id uuid,p_logo_path text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.fid_has_permission(p_merchant_id,'merchant.manage') then raise exception 'Not authorized' using errcode='42501'; end if;
  if p_logo_path !~ ('^'||p_merchant_id::text||'/[A-Za-z0-9._-]{1,160}$') then raise exception 'Caminho de logo inválido'; end if;
  update public.fid_merchants set logo_path=p_logo_path,updated_at=now() where id=p_merchant_id;
  insert into public.fid_audit_log(merchant_id,actor_user_id,action,entity_type,entity_id,details)
  values(p_merchant_id,(select auth.uid()),'merchant.logo_updated','merchant',p_merchant_id::text,'{}'::jsonb);
  return found;
end;
$function$;
revoke all on function public.fid_set_my_merchant_logo(uuid,text) from public;
grant execute on function public.fid_set_my_merchant_logo(uuid,text) to authenticated;

create or replace function public.fid_public_program_by_ids(p_merchant_id uuid,p_program_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'merchant_id',m.id,'merchant_name',m.name,'merchant_slug',m.slug,'merchant_logo',m.logo_path,
    'program_id',p.id,'program_name',p.name,'stamps_required',p.stamps_required,
    'reward_description',p.reward_description
  )
  from public.fid_merchants m
  join public.fid_programs p on p.merchant_id=m.id and p.active
  where m.id=p_merchant_id and p.id=p_program_id and m.status='active' and not private.fid_merchant_access_suspended(m.id)
  limit 1;
$function$;
revoke all on function public.fid_public_program_by_ids(uuid,uuid) from public;
grant execute on function public.fid_public_program_by_ids(uuid,uuid) to anon, authenticated;

create or replace function public.fid_platform_finance_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not private.fid_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
  return jsonb_build_object(
    'total_received',coalesce((select sum(amount) from public.fid_platform_payments where paid=true),0),
    'paid_count',coalesce((select count(*) from public.fid_platform_payments where paid=true),0),
    'pending_count',coalesce((select count(*) from public.fid_platform_payments where paid=false),0),
    'active_merchants',coalesce((select count(*) from public.fid_merchants where status='active'),0),
    'subscribers_count',coalesce((select count(distinct ca.customer_id) from public.fid_cards ca),0),
    'cards_count',coalesce((select count(*) from public.fid_cards),0),
    'access_count',coalesce((select count(*) from public.fid_public_access_events),0)
  );
end;
$function$;
revoke all on function public.fid_platform_finance_summary() from public;
grant execute on function public.fid_platform_finance_summary() to authenticated;


create or replace function public.fid_public_create_referral_code(p_card_token text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare v_card public.fid_cards%rowtype; v_code text;
begin
  select * into v_card from public.fid_cards where public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$' and status='active';
  if not found then raise exception 'Cartão não encontrado'; end if;
  if private.fid_merchant_access_suspended(v_card.merchant_id) then raise exception 'Programa temporariamente suspenso'; end if;
  if not exists(select 1 from public.fid_programs where id=v_card.program_id and referral_enabled=true) then raise exception 'Indicações não estão ativadas neste programa'; end if;
  select referral_code into v_code from public.fid_referrals
  where merchant_id=v_card.merchant_id and program_id=v_card.program_id
    and referrer_customer_id=v_card.customer_id and status='pending'
  order by created_at desc limit 1;
  if v_code is null then
    v_code := upper(substr(encode(gen_random_bytes(6),'hex'),1,10));
    insert into public.fid_referrals(merchant_id,program_id,referrer_customer_id,referral_code,status)
    values(v_card.merchant_id,v_card.program_id,v_card.customer_id,v_code,'pending');
  end if;
  return jsonb_build_object('referral_code',v_code,'merchant_id',v_card.merchant_id,'program_id',v_card.program_id);
end;
$function$;
revoke all on function public.fid_public_create_referral_code(text) from public;
grant execute on function public.fid_public_create_referral_code(text) to anon, authenticated;


create or replace function public.fid_get_customer_consent_state(p_card_token text)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object('consents',coalesce((
    select jsonb_object_agg(x.purpose,jsonb_build_object('granted',x.granted,'policy_version',x.policy_version,'updated_at',x.created_at))
    from (select distinct on (c.purpose) c.purpose,c.granted,c.policy_version,c.created_at
      from public.fid_customer_consents c join public.fid_cards ca on ca.id=c.card_id
      where ca.public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$'
      order by c.purpose,c.created_at desc) x
  ),'{}'::jsonb));
$function$;
revoke all on function public.fid_get_customer_consent_state(text) from public;
grant execute on function public.fid_get_customer_consent_state(text) to anon, authenticated;

create or replace function public.fid_platform_purge_expired_customer_locations()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare v_deleted integer;
begin
  if not private.fid_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
  delete from public.fid_customer_locations where expires_at < now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;
revoke all on function public.fid_platform_purge_expired_customer_locations() from public;
grant execute on function public.fid_platform_purge_expired_customer_locations() to authenticated;


create or replace function public.fid_set_program_referrals(p_program_id uuid,p_enabled boolean)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare v_merchant_id uuid;
begin
  select merchant_id into v_merchant_id from public.fid_programs where id=p_program_id;
  if v_merchant_id is null or not private.fid_has_permission(v_merchant_id,'program.manage') then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.fid_programs set referral_enabled=coalesce(p_enabled,false),updated_at=now() where id=p_program_id;
  insert into public.fid_audit_log(merchant_id,actor_user_id,action,entity_type,entity_id,details)
  values(v_merchant_id,(select auth.uid()),'program.referrals_updated','program',p_program_id::text,jsonb_build_object('enabled',p_enabled));
  return true;
end;
$function$;
revoke all on function public.fid_set_program_referrals(uuid,boolean) from public;
grant execute on function public.fid_set_program_referrals(uuid,boolean) to authenticated;

create or replace function public.fid_public_referral_enabled(p_card_token text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(p.referral_enabled,false)
  from public.fid_cards c join public.fid_programs p on p.id=c.program_id
  where c.public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$' and c.status='active' and not private.fid_merchant_access_suspended(c.merchant_id);
$function$;
revoke all on function public.fid_public_referral_enabled(text) from public;
grant execute on function public.fid_public_referral_enabled(text) to anon, authenticated;


create or replace function public.fid_list_merchant_programs(p_merchant_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
 if not private.fid_has_permission(p_merchant_id,'dashboard.read') then
  raise exception 'Not authorized' using errcode='42501';
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'id',p.id,'name',p.name,'stamps_required',p.stamps_required,
   'reward_description',p.reward_description,'active',p.active,
   'referral_enabled',p.referral_enabled,
   'rewards',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'description',r.description,'stamps_cost',r.stamps_cost,'active',r.active)) from public.fid_rewards r where r.program_id=p.id and r.merchant_id=p_merchant_id),'[]'::jsonb)
  ) order by p.created_at desc)
  from public.fid_programs p where p.merchant_id=p_merchant_id
 ),'[]'::jsonb);
end;
$function$;

create or replace function public.fid_public_wallet_context(p_card_token text)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object('merchant_id',m.id,'program_id',p.id,'merchant_name',m.name,'program_name',p.name,'logo_path',m.logo_path)
  from public.fid_cards c
  join public.fid_merchants m on m.id=c.merchant_id and m.status='active'
  join public.fid_programs p on p.id=c.program_id and p.merchant_id=m.id and p.active
  where c.public_token=p_card_token and p_card_token ~ '^[0-9a-f]{48}$' and c.status='active' and not private.fid_merchant_access_suspended(m.id)
  limit 1;
$function$;
revoke all on function public.fid_public_wallet_context(text) from public;
grant execute on function public.fid_public_wallet_context(text) to anon, authenticated;

create or replace function public.fid_staff_get_card_merchant(p_card_id uuid,p_permission text)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare v_merchant_id uuid;
begin
  if p_permission not in ('stamps.issue','rewards.redeem') then raise exception 'Invalid permission'; end if;
  select merchant_id into v_merchant_id from public.fid_cards where id=p_card_id;
  if v_merchant_id is null or not private.fid_has_permission(v_merchant_id,p_permission) then raise exception 'Not authorized' using errcode='42501'; end if;
  return v_merchant_id;
end;
$function$;
revoke all on function public.fid_staff_get_card_merchant(uuid,text) from public;
grant execute on function public.fid_staff_get_card_merchant(uuid,text) to authenticated;
