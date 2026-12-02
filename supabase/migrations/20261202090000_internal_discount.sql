-- Heuser student discount: Rs off each delegate's fee (early-bird or regular) for internal delegations.
-- Additive: existing teams keep their saved totals.
alter table public.settings add column internal_discount int not null default 500 check (internal_discount >= 0);
