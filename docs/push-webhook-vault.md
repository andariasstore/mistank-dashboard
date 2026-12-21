# Push webhook configuration

Project: `gwifvnzbkqkdcithogwj`.

Configure `PUSH_WEBHOOK_SECRET` in Supabase Vault and as an Edge Function secret with the same value. Set it through the Supabase dashboard or a secure local administrative workflow; never commit the value to GitHub. The trigger reads the Vault entry at runtime. If it is missing or empty, the trigger raises a warning and does not queue a push.

The Edge Function also requires `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in Edge Function secrets. Do not commit private keys or secret values.

The database migration requires pg_net and Vault. It installs the trigger on `public.lakamistank` for UPDATE OF colly only. Notifications are queued only when colly changes from null or empty to nonempty. INSERT and changes to the new field alone do not trigger a notification.

The migration contains the project-specific Edge Function URL. Review it before applying to a different project. Repository changes do not deploy the function or apply the migration automatically.
