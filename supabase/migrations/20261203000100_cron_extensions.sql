-- Scheduling support for the weekly report (see supabase/cron.sql for the job itself)
create extension if not exists pg_cron;
create extension if not exists pg_net;
