begin;
create table public.eu_test_orders (
  session_id text primary key check (session_id ~ '^cs_test_[A-Za-z0-9]+$'),
  market text not null check (market in ('DE','AT')),
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  currency text not null default 'EUR' check (currency='EUR'),
  status text not null default 'pending' check(status in ('pending','paid','failed')),
  created_at timestamptz not null default now(), paid_at timestamptz,
  check ((status='paid')=(paid_at is not null))
);
create table public.eu_test_payment_events (
  event_id text primary key check(event_id ~ '^evt_[A-Za-z0-9]+$'),
  session_id text not null references public.eu_test_orders(session_id),
  event_type text not null check(event_type in ('checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed')),
  target_status text not null check(target_status in ('paid','failed')),
  created_at timestamptz not null default now()
);
alter table public.eu_test_orders enable row level security;
alter table public.eu_test_payment_events enable row level security;
revoke all on public.eu_test_orders,public.eu_test_payment_events from public,anon,authenticated,service_role;
grant select,insert,update on public.eu_test_orders to service_role;
grant select,insert on public.eu_test_payment_events to service_role;
create function public.confirm_eu_test_payment(p_session_id text,p_event_id text,p_event_type text,p_market text,p_amount_cents integer,p_target_status text)
returns text language plpgsql security invoker set search_path='' as $$
declare row_order public.eu_test_orders%rowtype; row_event public.eu_test_payment_events%rowtype;
begin
  if p_target_status not in ('paid','failed') or
      (p_target_status='failed' and p_event_type<>'checkout.session.async_payment_failed') or
      (p_target_status='paid' and p_event_type not in ('checkout.session.completed','checkout.session.async_payment_succeeded')) then
    raise exception 'unexpected test event';
  end if;
  select * into row_order from public.eu_test_orders where session_id=p_session_id for update;
  if not found or row_order.market<>p_market or row_order.amount_cents<>p_amount_cents then
    raise exception 'test order mismatch';
  end if;
  insert into public.eu_test_payment_events(event_id,session_id,event_type,target_status)
    values(p_event_id,p_session_id,p_event_type,p_target_status) on conflict(event_id) do nothing;
  if not found then
    select * into row_event from public.eu_test_payment_events where event_id=p_event_id;
    if row_event.session_id<>p_session_id or row_event.event_type<>p_event_type or row_event.target_status<>p_target_status then
      raise exception 'test event mismatch';
    end if;
    return row_order.status;
  end if;
  if row_order.status='paid' then return 'paid'; end if;
  update public.eu_test_orders set status=p_target_status,
    paid_at=case when p_target_status='paid' then now() else null end where session_id=p_session_id;
  return p_target_status;
end $$;
revoke all on function public.confirm_eu_test_payment(text,text,text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.confirm_eu_test_payment(text,text,text,text,integer,text) to service_role;
commit;