-- Ebendo 0009: count wrong two-step (authenticator app) codes too.
--
-- Staff must enter a 6-digit code from their authenticator app after their
-- password (Supabase Auth MFA, TOTP). Wrong codes are logged in
-- auth_attempts with kind 'mfa_verify' so the app can lock the account after
-- 5 wrong codes in 15 minutes, and block an IP after 10 (src/lib/rate-limit.ts).

alter table auth_attempts drop constraint if exists auth_attempts_kind_check;
alter table auth_attempts add constraint auth_attempts_kind_check
  check (kind in ('admin_login', 'sms_send', 'sms_verify', 'mfa_verify'));
