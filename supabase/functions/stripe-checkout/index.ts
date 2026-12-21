// Aproveitado do Solar-Plan (Replit): pacotes e checkout Stripe hospedado,
// adaptado para Edge Function + Supabase. Preço/créditos só no servidor.
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
const PACKAGES: Record<string, { name: string; credits: number; amount_cents: number }> = {
  iniciante: { name: 'Iniciante', credits: 5, amount_cents: 4990 },
  profissional: { name: 'Profissional', credits: 25, amount_cents: 19950 },
  empresarial: { name: 'Empresarial', credits: 50, amount_cents: 34900 },
};
const cors = { 'Access-Control-Allow-Origin': 'https://solarlink.com.br',
  'Access-Control-Allow-Headers': 'authorization, content-type', 'Content-Type': 'application/json' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) return new Response(JSON.stringify({ error: 'pagamento_nao_configurado' }), { status: 503, headers: cors });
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
  const stripe = new Stripe(key);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment', payment_method_types: ['card'],
    line_items: [{ quantity: 1, price_data: { currency: 'brl', unit_amount: pkg.amount_cents,
      product_data: { name: `SolarLink — ${pkg.credits} créditos (${pkg.name})` } } }],
    success_url: 'https://solarlink.com.br/?pagamento=ok', cancel_url: 'https://solarlink.com.br/?pagamento=cancelado',
    metadata: { company_id: profile.company_id, package_key },
  });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  await admin.from('payments').insert({ company_id: profile.company_id, provider_session_id: session.id,
    package_key, credits: pkg.credits, amount_cents: pkg.amount_cents });
  return new Response(JSON.stringify({ url: session.url }), { headers: cors });
});
