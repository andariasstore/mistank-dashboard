-- Mistank push subscriptions; apply only after review.
create table public.mistank_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 endpoint text not null unique,
 p256dh text not null,
 auth text not null,
 device_token_hash text not null,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.mistank_push_subscriptions enable row level security;
revoke all on public.mistank_push_subscriptions from anon, authenticated;
grant all on public.mistank_push_subscriptions to service_role;
create table public.mistank_push_deliveries (
 subscription_id uuid not null references public.mistank_push_subscriptions(id) on delete cascade,
 bur text not null,
 created_at timestamptz not null default now(),
 primary key(subscription_id,bur)
);
alter table public.mistank_push_deliveries enable row level security;
revoke all on public.mistank_push_deliveries from anon, authenticated;
grant all on public.mistank_push_deliveries to service_role;
