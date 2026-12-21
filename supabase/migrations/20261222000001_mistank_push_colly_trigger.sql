-- Requires pg_net and Supabase Vault; configure PUSH_WEBHOOK_SECRET in Vault separately.
create schema if not exists mistank_internal;

CREATE OR REPLACE FUNCTION mistank_internal.notify_colly_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$;
declare webhook_secret text;
begin
  if old.colly is not null and old.colly::text <> '' then return new; end if;
  if new.colly is null or new.colly::text = '' then return new; end if;
  select decrypted_secret into webhook_secret from vault.decrypted_secrets where name = 'PUSH_WEBHOOK_SECRET' limit 1;
  if webhook_secret is null or webhook_secret = '' then
    raise warning 'Missing PUSH_WEBHOOK_SECRET in Vault; push not queued';
    return new;
  end if;
  perform net.http_post(
    url := 'https://gwifvnzbkqkdcithogwj.supabase.co/functions/v1/send-push-notification',
    headers := jsonb_build_object('Content-Type','application/json','x-push-webhook-secret',webhook_secret),
    body := jsonb_build_object('type','UPDATE','schema',tg_table_schema,'table',tg_table_name,'record',to_jsonb(new),'old_record',to_jsonb(old))
  );
  return new;
end;
$function$


drop trigger if exists lakamistank_push_notification on public.lakamistank;
create trigger lakamistank_push_notification
  after update of colly on public.lakamistank
  for each row execute function mistank_internal.notify_colly_update();
