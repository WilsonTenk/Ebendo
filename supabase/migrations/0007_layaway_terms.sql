-- Ebendo 0007: the client's layaway terms (product catalog sheet, 2026-11-29).
--
--   * Deposit of at least 20% (checked in the app).
--   * Plans of 30, 60 or 90 days, paid weekly or every two weeks.
--   * 7-day grace period after the end date (the daily job waits for it).
--   * When an unpaid plan ends, what was paid becomes store credit minus a
--     10% admin fee. The fee is passed in by the app and saved on the plan.
--
-- Pay-in-full plans have no length or frequency.

-- ---------------------------------------------------------------- plans
alter table plans
  alter column duration_months drop not null,
  add column duration_days         integer check (duration_days in (30, 60, 90)),
  add column installment_frequency text    check (installment_frequency in ('weekly', 'biweekly')),
  add column admin_fee             integer not null default 0 check (admin_fee >= 0);

-- Older plans (months) keep working: their end date was already set from months.
comment on column plans.duration_months is 'Old plans only (1-6 months). New plans use duration_days.';

-- ------------------------------------------------ record_payment (v3)
-- Same as v2, but the end date comes from duration_days (falling back to the
-- old months, or today for pay-in-full).
create or replace function record_payment(
  p_reference   text,
  p_plan_ref    text,
  p_amount      integer,
  p_channel     text,
  p_raw         jsonb,
  p_method      text default 'paystack',
  p_recorded_by text default null,
  p_note        text default null
) returns jsonb
language plpgsql
as $$
declare
  v_plan        plans;
  v_inserted    boolean;
  v_was_pending boolean;
  v_open        boolean;
  v_to_plan     integer;
  v_extra       integer;
  v_receipt     text;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be more than zero';
  end if;

  select * into v_plan from plans where ref = p_plan_ref for update;
  if not found then
    raise exception 'plan % not found', p_plan_ref;
  end if;
  v_was_pending := v_plan.status = 'pending_deposit';
  v_open        := v_plan.status in ('pending_deposit', 'active');

  if p_method = 'cash' then
    v_receipt := 'C-' || lpad(nextval('cash_receipt_seq')::text, 4, '0');
  end if;

  insert into payments (plan_id, paystack_reference, amount, channel, raw, method, recorded_by, note, receipt_no)
  values (v_plan.id, p_reference, p_amount, p_channel, p_raw, p_method, p_recorded_by, p_note, v_receipt)
  on conflict (paystack_reference) do nothing;
  get diagnostics v_inserted = row_count;

  if not v_inserted then
    return jsonb_build_object('inserted', false, 'plan', to_jsonb(v_plan), 'credited', 0);
  end if;

  v_to_plan := case when v_open then least(p_amount, v_plan.price - v_plan.total_paid) else 0 end;
  v_extra   := p_amount - v_to_plan;

  if v_extra > 0 then
    insert into credit_entries (customer_id, amount, kind, plan_id, note, created_by)
    values (v_plan.customer_id, v_extra, 'overpayment', v_plan.id,
            case when v_open then 'Paid more than the balance of ' || v_plan.ref
                 else 'Payment arrived after plan ' || v_plan.ref || ' ended' end,
            p_recorded_by);
  end if;

  if v_to_plan > 0 then
    update plans set
      total_paid   = total_paid + v_to_plan,
      status = case
        when total_paid + v_to_plan >= price then 'completed'::plan_status
        when status = 'pending_deposit' then 'active'::plan_status
        else status
      end,
      activated_at = coalesce(activated_at, now()),
      due_date     = coalesce(due_date, case
        when duration_days is not null then (now() + make_interval(days => duration_days))::date
        when duration_months is not null then (now() + make_interval(months => duration_months))::date
        else now()::date
      end),
      completed_at = case when total_paid + v_to_plan >= price then coalesce(completed_at, now()) else completed_at end
    where id = v_plan.id
    returning * into v_plan;

    if v_was_pending then
      update products set stock_qty = greatest(stock_qty - 1, 0), updated_at = now()
      where id = v_plan.product_id;
    end if;
  end if;

  return jsonb_build_object('inserted', true, 'plan', to_jsonb(v_plan), 'credited', v_extra, 'receipt_no', v_receipt);
end;
$$;

-- --------------------------------------------------------- end_plan (v2)
-- Same as v1 plus an admin fee: p_fee_fraction (e.g. 0.10) of what was paid
-- is kept, rounded to a whole cedi; the rest becomes store credit.
drop function if exists end_plan(uuid, text, text);

create function end_plan(p_plan_id uuid, p_reason text, p_by text default null, p_fee_fraction numeric default 0)
returns jsonb
language plpgsql
as $$
declare
  v_plan      plans;
  v_had_stock boolean;
  v_fee       integer;
begin
  if p_fee_fraction is null or p_fee_fraction < 0 or p_fee_fraction > 0.5 then
    raise exception 'Admin fee must be between 0 and 50%%';
  end if;

  select * into v_plan from plans where id = p_plan_id for update;
  if not found then
    raise exception 'plan not found';
  end if;
  if v_plan.status not in ('pending_deposit', 'active') then
    return jsonb_build_object('ended', false, 'plan', to_jsonb(v_plan));
  end if;
  v_had_stock := v_plan.status = 'active';
  v_fee := (round(v_plan.total_paid * p_fee_fraction / 100) * 100)::integer;

  update plans set
    status          = case when p_reason = 'expired' then 'defaulted'::plan_status else 'cancelled'::plan_status end,
    ended_at        = now(),
    ended_reason    = p_reason,
    admin_fee       = v_fee,
    credited_amount = total_paid - v_fee
  where id = p_plan_id
  returning * into v_plan;

  if v_had_stock then
    update products set stock_qty = stock_qty + 1, updated_at = now() where id = v_plan.product_id;
  end if;

  if v_plan.credited_amount > 0 then
    insert into credit_entries (customer_id, amount, kind, plan_id, note, created_by)
    values (v_plan.customer_id, v_plan.credited_amount, 'plan_ended', v_plan.id,
            case p_reason
              when 'expired' then 'Plan ' || v_plan.ref || ' ended unpaid after the grace period'
              else 'Plan ' || v_plan.ref || ' was cancelled'
            end
            || case when v_fee > 0 then ' (admin fee kept: GH₵' || (v_fee / 100)::text || ')' else '' end,
            p_by);
  end if;

  return jsonb_build_object('ended', true, 'plan', to_jsonb(v_plan));
end;
$$;

revoke execute on function end_plan(uuid, text, text, numeric) from public, anon, authenticated;
grant execute on function end_plan(uuid, text, text, numeric) to service_role;
