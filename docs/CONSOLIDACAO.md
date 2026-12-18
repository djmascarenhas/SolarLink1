# SolarLink — consolidação

Decisões de Djalma de Alcântara Mascarenhas em 17/12/2026, após análise dos
repositórios cdsolar, solara-fiob, SolarLink1, Solar-Portal, do projeto Replit
e do painel SolarLink MailOps (solarlink.com.br).

## Decisões

1. **SolarLink é a marca guarda-chuva de tudo**: portal de leads, MailOps
   (operação supervisionada de e-mails), Calculadora Fio B, propostas técnicas
   e academia.
2. **Este repositório (SolarLink1) é a casa**: os outros módulos entram aqui,
   em `apps/` e `packages/`, sem criar repositório novo.
3. **Proposta da 5S Transportes fora do público** — repositório cdsolar tornado
   privado em 17/12/2026.
4. **Depois do MailOps, a prioridade é a Calculadora Fio B**, antes do portal
   de leads.

## Estrutura alvo

- `apps/portal` — portal de leads (código atual deste repositório)
- `apps/mailops` — operação supervisionada de e-mails
- `packages/fiob-engine` — motor de cálculo Fio B único, com testes
- `packages/ui` — design system SolarLink
- `packages/data` — presets de distribuidoras e tarifas com fonte e vigência

## Segurança antes de lançamento

- Nenhuma chave secreta no navegador: IA só por Edge Function no servidor
  (hoje `VITE_GEMINI_API_KEY` vai no bundle — corrigir).
- Schema do Supabase versionado com políticas RLS (hoje `supabase/schema.sql`
  está ilegível).
- Créditos de desbloqueio de lead com transação no servidor.
- API do MailOps autenticada; webhook com segredo; dados pessoais mascarados.

## Ordem de execução

1. Segurança do MailOps e deste portal.
2. Estrutura de módulos aqui dentro + resgate do código do Replit.
3. Calculadora Fio B única e testada, presets com fonte/data (Energisa MT
   primeiro).
4. Portal de leads relançado sobre a base consolidada.
