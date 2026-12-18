-- SolarLink — schema versionado (reconstruído do código em 18/12/2026)
-- Aplicar no SQL Editor do Supabase ou via `supabase db push`.
-- Princípios: RLS ligada em tudo; contato do lead só após desbloqueio;
-- débito de créditos somente pela função unlock_lead (transação no servidor).

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  document text,
  document_type text check (document_type in ('CPF','CNPJ')),
  address jsonb,
  credits integer not null default 0 check (credits >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  full_name text,
  email text,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  city text,
  uf text check (uf is null or char_length(uf) = 2),
  status text not null default 'novo',
  created_at timestamptz not null default now()
);

create table if not exists public.lead_unlocks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  cost integer not null check (cost > 0),
  created_at timestamptz not null default now(),
  unique (company_id, lead_id)
);

create table if not exists public.chat_logs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  company_id uuid references public.companies(id) on delete set null,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Empresa do usuário logado
create or replace function public.my_company_id() returns uuid
language sql stable security definer set search_path = public as
$$ select company_id from public.profiles where id = auth.uid() $$;

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.leads enable row level security;
alter table public.lead_unlocks enable row level security;
alter table public.chat_logs enable row level security;
alter table public.audit_logs enable row level security;

-- companies: só a própria; créditos nunca editáveis pelo cliente
drop policy if exists companies_select_own on public.companies;
create policy companies_select_own on public.companies
  for select to authenticated using (id = public.my_company_id());
drop policy if exists companies_insert_auth on public.companies;
create policy companies_insert_auth on public.companies
  for insert to authenticated with check (true);

-- profiles: só o próprio
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- leads: público pode criar (formulário do consumidor); leitura direta só
-- para empresa que desbloqueou. A vitrine usa a view mascarada abaixo.
drop policy if exists leads_insert_public on public.leads;
create policy leads_insert_public on public.leads
  for insert to anon, authenticated with check (true);
drop policy if exists leads_select_unlocked on public.leads;
create policy leads_select_unlocked on public.leads
  for select to authenticated using (
    exists (select 1 from public.lead_unlocks u
            where u.lead_id = leads.id and u.company_id = public.my_company_id())
  );

create or replace view public.leads_public
with (security_invoker = false) as
  select id, city, uf, status, created_at from public.leads;
grant select on public.leads_public to anon, authenticated;

-- lead_unlocks: empresa vê os seus; escrita só via unlock_lead()
drop policy if exists unlocks_select_own on public.lead_unlocks;
create policy unlocks_select_own on public.lead_unlocks
  for select to authenticated using (company_id = public.my_company_id());

-- chat_logs: escrita/leitura autenticada (fluxo Solara); endurecer por lead depois
drop policy if exists chat_logs_auth on public.chat_logs;
create policy chat_logs_auth on public.chat_logs
  for all to authenticated using (true) with check (true);
-- chat do consumidor é anônimo: pode ESCREVER (user/assistant), nunca ler
drop policy if exists chat_logs_insert_public on public.chat_logs;
create policy chat_logs_insert_public on public.chat_logs
  for insert to anon with check (role in ('user','assistant'));

-- audit_logs: empresa lê os seus; inserção autenticada
drop policy if exists audit_select_own on public.audit_logs;
create policy audit_select_own on public.audit_logs
  for select to authenticated using (company_id = public.my_company_id());
drop policy if exists audit_insert_auth on public.audit_logs;
create policy audit_insert_auth on public.audit_logs
  for insert to authenticated with check (true);

-- Desbloqueio atômico: debita créditos e registra numa transação só.
-- Retorna o novo saldo; erro se saldo insuficiente ou já desbloqueado.
create or replace function public.unlock_lead(p_lead_id uuid, p_cost integer)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := public.my_company_id();
  v_balance integer;
begin
  if v_company is null then raise exception 'sem empresa vinculada'; end if;
  if p_cost <= 0 then raise exception 'custo inválido'; end if;
  update public.companies
     set credits = credits - p_cost
   where id = v_company and credits >= p_cost
   returning credits into v_balance;
  if v_balance is null then raise exception 'saldo insuficiente'; end if;
  insert into public.lead_unlocks (company_id, lead_id, cost)
  values (v_company, p_lead_id, p_cost);
  insert into public.audit_logs (user_id, company_id, action, details)
  values (auth.uid(), v_company, 'unlock_lead',
          jsonb_build_object('lead_id', p_lead_id, 'cost', p_cost));
  return v_balance;
end $$;
revoke all on function public.unlock_lead(uuid, integer) from public, anon;
grant execute on function public.unlock_lead(uuid, integer) to authenticated;
