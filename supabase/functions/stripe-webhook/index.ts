// Webhook Stripe: no Solar-Plan era um stub desativado; aqui verifica a
// assinatura e credita uma única vez via RPC apply_paid_payment.
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
Deno.serve(async (req) => {
  const key = Deno.env.get('STRIPE_SECRET_KEY'), secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!key || !secret) return new Response('nao configurado', { status: 503 });
  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(),
      req.headers.get('stripe-signature') ?? '', secret);
  } catch { return new Response('assinatura invalida', { status: 400 }); }
  if (event.type === 'checkout.session.completed') {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await admin.rpc('apply_paid_payment', { p_session_id: (event.data.object as Stripe.Checkout.Session).id });
  }
  return new Response('ok');
});
