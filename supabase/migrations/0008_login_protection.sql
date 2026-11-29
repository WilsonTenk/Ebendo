-- Ebendo 0008: brute-force protection.
--
-- Every admin login attempt, SMS code request and SMS code check is logged
-- here with the visitor's IP. The app reads it to:
--   * lock an admin account after 5 wrong passwords in 15 minutes (for 15 minutes);
--   * block an IP after 10 failed logins in 15 minutes (for 15 minutes);
--   * block an IP that requests or tries too many SMS codes.
-- Only the server (service_role) can read or write it. Rows older than a day
-- are deleted by the daily job.

create table auth_attempts (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('admin_login', 'sms_send', 'sms_verify')),
  ip         text not null,
  subject    text,          -- lowercased email for admin_login, phone for SMS
  ok         boolean not null,
  created_at timestamptz not null default now()
);
create index auth_attempts_ip_idx      on auth_attempts (kind, ip, created_at desc);
create index auth_attempts_subject_idx on auth_attempts (kind, subject, created_at desc);

alter table auth_attempts enable row level security;
grant all on auth_attempts to service_role;
