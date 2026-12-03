-- Run ONCE per environment (local: `npm run db:cron`; cloud: paste into the SQL editor).
-- Not a migration because it contains secrets. Replace the two values first.
--   app_url:     local dev from Docker → http://host.docker.internal:3000 ; production → https://your-app.vercel.app
--   cron_secret: the same value as CRON_SECRET in .env.local / Vercel

select vault.create_secret('http://host.docker.internal:3000', 'app_url');
select vault.create_secret('REPLACE_WITH_CRON_SECRET', 'cron_secret');

-- Hourly, every day: the route itself decides who is at "Monday ~7am" in their own timezone.
select cron.schedule(
  'weekly-report',
  '0 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/weekly-report',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
      'Content-Type', 'application/json'),
    timeout_milliseconds := 300000
  );
  $$
);

-- Useful:
--   select * from cron.job;
--   select * from cron.job_run_details order by start_time desc limit 5;
--   select cron.unschedule('weekly-report');
