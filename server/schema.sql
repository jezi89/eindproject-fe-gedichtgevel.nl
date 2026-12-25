-- Bestellingen van het Muurvoorstel en de poster. Voer dit één keer uit in Supabase.
--
-- Alleen de server (secret key) komt bij deze tabellen: RLS staat aan zonder
-- policies en de rechten van anon en authenticated zijn ingetrokken. Klanten
-- zien hun bestelling via /api/order met de geheime code uit hun link.

create table public.proposal_order (
    id uuid primary key default gen_random_uuid(),
    number bigint generated always as identity (start with 1001) unique,
    access_token text not null unique check (length(access_token) >= 32),
    product text not null,
    amount_cents integer not null check (amount_cents > 0),
    currency text not null default 'EUR' check (currency = 'EUR'),
    status text not null default 'open' check (status in ('open', 'paid', 'withdrawn')),
    is_test boolean not null,
    email text not null,
    proposal jsonb not null,
    terms_version text not null,
    -- Akkoord met het vervallen van de bedenktijd: bij een pdf door te
    -- downloaden, bij een poster omdat die op maat wordt gemaakt
    delivery_consent_at timestamptz not null,
    -- De betaling die telt; een tweede betaling op dezelfde bestelling gaat terug
    payment_id text unique,
    paid_at timestamptz,
    delivered_at timestamptz,
    withdrawn_at timestamptz,
    -- Alleen bij drukwerk: nummer en stand bij de drukker
    print_id text unique,
    print_status text,
    created_at timestamptz not null default now(),
    check ((status = 'open') = (paid_at is null)),
    check ((status = 'open') = (payment_id is null)),
    check ((status = 'withdrawn') = (withdrawn_at is not null)),
    -- Wat al gedownload is, kan niet meer worden herroepen, en andersom
    check (delivered_at is null or withdrawn_at is null),
    -- Zonder betaling gaat er niets naar de drukker
    check (print_id is null or paid_at is not null)
);

create index proposal_order_created_at_idx on public.proposal_order (created_at) where status = 'open';
create index proposal_order_email_idx on public.proposal_order (email, created_at);

-- Eén bestelling kan meerdere betaalpogingen hebben (weggeklikt, verlopen)
create table public.proposal_payment (
    id text primary key,
    order_id uuid not null references public.proposal_order (id) on delete cascade,
    status text not null,
    amount_cents integer not null check (amount_cents > 0),
    refund_id text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index proposal_payment_order_id_idx on public.proposal_payment (order_id, created_at desc);

alter table public.proposal_order enable row level security;
alter table public.proposal_payment enable row level security;
revoke all on public.proposal_order, public.proposal_payment from anon, authenticated;
grant select, insert, update, delete on public.proposal_order, public.proposal_payment to service_role;

-- Beelden van bestelde muren. Besloten en zonder storage policies: uploaden kan
-- alleen met een tijdelijke link van de server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proposals', 'proposals', false, 20971520, array['image/jpeg'])
on conflict (id) do nothing;
