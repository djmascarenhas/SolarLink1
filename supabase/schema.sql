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
language sql stable security definer set search_path = public set row_security = off as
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
-- insert direto removido: empresa só nasce via onboard_company() com saldo 0
drop policy if exists companies_insert_auth on public.companies;

-- profiles: lê o próprio; atualiza só campos pessoais (company_id/role
-- travados por privilégio de coluna abaixo). Insert só via onboard_company().
drop policy if exists profiles_own on public.profiles;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, email, whatsapp) on public.profiles to authenticated;
revoke insert, update, delete on public.companies from anon, authenticated;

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

-- chat_logs: leitura só para empresa que desbloqueou o lead
drop policy if exists chat_logs_auth on public.chat_logs;
drop policy if exists chat_logs_select_unlocked on public.chat_logs;
create policy chat_logs_select_unlocked on public.chat_logs
  for select to authenticated using (
    exists (select 1 from public.lead_unlocks u
            where u.lead_id = chat_logs.lead_id
              and u.company_id = public.my_company_id())
  );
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


-- Onboarding atômico: cria empresa (saldo 0) + perfil + auditoria.
-- O cliente não insere direto em companies/profiles (sem créditos inventados,
-- sem company_id trocado). Idempotente: se já tem perfil, devolve o existente.
create or replace function public.onboard_company(
  p_full_name text, p_email text, p_company_name text,
  p_document text, p_address jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_company uuid;
begin
  if v_user is null then raise exception 'sem sessão'; end if;
  select company_id into v_company from public.profiles where id = v_user;
  if v_company is not null then return v_company; end if;
  insert into public.companies (name, document, document_type, address, credits)
  values (p_company_name, p_document,
          case when length(coalesce(p_document,'')) > 11 then 'CNPJ' else 'CPF' end,
          p_address, 0)
  returning id into v_company;
  insert into public.profiles (id, company_id, full_name, email, role)
  values (v_user, v_company, p_full_name, p_email, 'admin');
  insert into public.audit_logs (user_id, company_id, action, details)
  values (v_user, v_company, 'create_company', jsonb_build_object('email', p_email));
  return v_company;
end $$;
revoke all on function public.onboard_company(text,text,text,text,jsonb) from public, anon;
grant execute on function public.onboard_company(text,text,text,text,jsonb) to authenticated;
-- Políticas legadas do banco original (anteriores ao schema versionado):
-- removidas porque vazavam contato/chat e causavam recursão em profiles.
drop policy if exists "Leads - authenticated select" on public.leads;
drop policy if exists "Leads - public insert" on public.leads;
drop policy if exists "Chat logs - authenticated select" on public.chat_logs;
drop policy if exists "Chat logs - public insert" on public.chat_logs;
drop policy if exists "Companies - select by company" on public.companies;
drop policy if exists "Companies - update by company" on public.companies;
drop policy if exists "Users can view own company" on public.companies;
drop policy if exists "Profiles - select self" on public.profiles;
drop policy if exists "Profiles - update self" on public.profiles;
drop policy if exists "Users can view profiles in same company" on public.profiles;
drop policy if exists "Audit logs - select by company or user" on public.audit_logs;

-- Auditoria 18/12/2026 (altos): escrita anônima/forjável fechada
drop policy if exists chat_logs_insert_public on public.chat_logs;
create policy chat_logs_insert_public on public.chat_logs
  for insert to anon with check (
    role = 'user' and char_length(content) <= 2000
    and exists (select 1 from public.leads l where l.id = chat_logs.lead_id));
drop policy if exists leads_insert_public on public.leads;
create policy leads_insert_public on public.leads
  for insert to anon, authenticated with check (
    status = 'novo' and char_length(name) between 2 and 120
    and char_length(whatsapp) between 8 and 20
    and (city is null or char_length(city) <= 80)
    and (uf is null or char_length(uf) = 2));
drop policy if exists audit_insert_auth on public.audit_logs;
create policy audit_insert_auth on public.audit_logs
  for insert to authenticated
  with check (user_id = auth.uid() and company_id = public.my_company_id());

-- Integradoras próximas ao cliente (20/12/2026): localização pública mínima
-- (nome/cidade/coordenadas), sem documento nem créditos.
alter table public.companies add column if not exists city text;
alter table public.companies add column if not exists uf text;
alter table public.companies add column if not exists latitude double precision;
alter table public.companies add column if not exists longitude double precision;
create or replace view public.companies_public as
  select id, name, city, uf, latitude, longitude from public.companies;
grant select on public.companies_public to anon, authenticated;

-- Pagamentos/ledger (aproveitamento Solar-Plan 21/12/2026): ver /tmp aplicado;
-- payments, credit_ledger, apply_paid_payment (idempotente, service role).
