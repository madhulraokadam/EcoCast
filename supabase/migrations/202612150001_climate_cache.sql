create table if not exists public.ecocast_climate_cache (
    latitude double precision not null,
    longitude double precision not null,
    end_year integer not null,
    payload jsonb not null,
    expires_at timestamptz not null,
    primary key (latitude, longitude, end_year)
);

alter table public.ecocast_climate_cache enable row level security;
revoke all on public.ecocast_climate_cache from public, anon, authenticated;
grant select, insert, update on public.ecocast_climate_cache to service_role;
