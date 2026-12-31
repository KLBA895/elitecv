-- Isolated EU sandbox successful refunds; no writes to live orders or CH.
begin;
create table public.eu_test_refunds (
  refund_id text primary key check (refund_id ~ '^re_[A-Za-z0-9]+$'),
  session_id text not null references public.eu_test_orders(session_id),
  amount_cents integer not null check(amount_cents between 1 and 10000000),
  first_event_id text not null unique check(first_event_id ~ '^evt_[A-Za-z0-9]+$'),
  recorded_at timestamptz not null default now()
);
create index eu_test_refunds_session_id_idx on public.eu_test_refunds(session_id);
alter table public.eu_test_refunds enable row level security;
revoke all on public.eu_test_refunds from public,anon,authenticated,service_role;
grant select,insert on public.eu_test_refunds to service_role;
create function public.record_eu_test_refund(p_session_id text,p_market text,p_total_cents integer,p_refund_id text,p_event_id text,p_refund_cents integer)
returns integer language plpgsql security invoker set search_path='' as $$
declare o public.eu_test_orders%rowtype; r public.eu_test_refunds%rowtype; credited bigint;
begin
  if p_refund_cents is null or p_refund_cents<1 or p_refund_cents>p_total_cents then raise exception 'invalid refund amount'; end if;
  select * into o from public.eu_test_orders where session_id=p_session_id for update;
  if not found or o.status<>'paid' or o.market is distinct from p_market or o.amount_cents is distinct from p_total_cents then raise exception 'paid test order mismatch'; end if;
  select coalesce(sum(amount_cents),0) into credited from public.eu_test_refunds where session_id=p_session_id;
  select * into r from public.eu_test_refunds where refund_id=p_refund_id;
  if found then
    if r.session_id is distinct from p_session_id or r.amount_cents is distinct from p_refund_cents then raise exception 'refund mismatch'; end if;
    return credited::integer;
  end if;
  if credited+p_refund_cents>o.amount_cents then raise exception 'refund exceeds paid amount'; end if;
  insert into public.eu_test_refunds(refund_id,session_id,amount_cents,first_event_id) values(p_refund_id,p_session_id,p_refund_cents,p_event_id);
  return (credited+p_refund_cents)::integer;
end $$;
revoke all on function public.record_eu_test_refund(text,text,integer,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.record_eu_test_refund(text,text,integer,text,text,integer) to service_role;
commit;