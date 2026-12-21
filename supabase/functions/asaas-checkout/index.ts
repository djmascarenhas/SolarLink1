// Checkout Asaas (conta existente do Djalma): link de pagamento Pix/boleto/cartão.
// Preço/créditos só no servidor; crédito entra só pelo webhook confirmado.
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
const PACKAGES: Record<string, { name: string; credits: number; value: number }> = {
  iniciante: { name: 'Iniciante', credits: 5, value: 49.90 },
  profissional: { name: 'Profissional', credits: 25, value: 199.50 },
  empresarial: { name: 'Empresarial', credits: 50, value: 349.00 },
};
const cors = { 'Access-Control-Allow-Origin': 'https://solarlink.com.br',
  'Access-Control-Allow-Headers': 'authorization, content-type', 'Content-Type': 'application/json' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('ASAAS_API_KEY');
  if (!key) return new Response(JSON.stringify({ error: 'pagamento_nao_configurado' }), { status: 503, headers: cors });
  const base = Deno.env.get('ASAAS_BASE_URL') ?? 'https://api.asaas.com/v3';
  const auth = req.headers.get('Authorization') ?? '';
  const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return new Response(JSON.stringify({ error: 'login_necessario' }), { status: 401, headers: cors });
  const { data: profile } = await supa.from('profiles').select('company_id').eq('id', user.id).single();
  if (!profile?.company_id) return new Response(JSON.stringify({ error: 'empresa_necessaria' }), { status: 403, headers: cors });
  const { package_key } = await req.json().catch(() => ({}));
  const pkg = PACKAGES[package_key];
  if (!pkg) return new Response(JSON.stringify({ error: 'pacote_invalido' }), { status: 400, headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: payment } = await admin.from('payments').insert({
    company_id: profile.company_id, provider: 'asaas', package_key,
    credits: pkg.credits, amount_cents: Math.round(pkg.value * 100),
  }).select('id').single();
  const res = await fetch(`${base}/paymentLinks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', access_token: key },
    body: JSON.stringify({
      name: `SolarLink — ${pkg.credits} créditos (${pkg.name})`,
      description: 'Créditos para desbloquear contatos de clientes qualificados na SolarLink.',
      value: pkg.value, billingType: 'UNDEFINED', chargeType: 'DETACHED',
      externalReference: payment.id,
      callback: { successUrl: 'https://solarlink.com.br/?pagamento=ok', autoRedirect: true },
    }),
  });
  const link = await res.json().catch(() => ({}));
  if (!res.ok || !link.url) {
    await admin.from('payments').update({ status: 'falhou' }).eq('id', payment.id);
    return new Response(JSON.stringify({ error: 'asaas_recusou' }), { status: 502, headers: cors });
  }
  await admin.from('payments').update({ provider_session_id: link.id }).eq('id', payment.id);
  return new Response(JSON.stringify({ url: link.url }), { headers: cors });
});
