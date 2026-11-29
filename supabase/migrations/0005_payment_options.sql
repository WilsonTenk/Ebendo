-- Ebendo 0005: payment options at checkout.
--
-- Phase 1: 'full' (pay in full, collect straight away) and 'layaway' (pay
-- small small, collect when fully paid). Each plan records the option it was
-- bought with. Phase 2 adds BNPL by inserting a row here, e.g.
--   insert into payment_options (id, label, handover, sort_order)
--   values ('bnpl', 'Buy now, pay later', 'on_approval', 3);
-- No table changes are needed. The rules for each option live in the app
-- (src/lib/payment-options.ts); this table keeps plans pointing at real options.

create table payment_options (
  id          text primary key,
  label       text not null,
  handover    text not null check (handover in ('when_fully_paid', 'on_approval')),
  enabled     boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

insert into payment_options (id, label, handover, sort_order) values
  ('full',    'Pay in full',     'when_fully_paid', 1),
  ('layaway', 'Pay small small', 'when_fully_paid', 2);

-- Existing plans were all pay small small.
alter table plans
  add column payment_option text not null default 'layaway' references payment_options (id);
create index plans_payment_option_idx on plans (payment_option);

alter table payment_options enable row level security;
grant all on payment_options to service_role;
