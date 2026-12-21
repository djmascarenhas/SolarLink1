// Webhook Asaas: valida o token configurado e credita uma única vez
// (apply_paid_payment é idempotente). externalReference = id do pagamento.
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
Deno.serve(async (req) => {
  const token = Deno.env.get('ASAAS_WEBHOOK_TOKEN');
  if (!token) return new Response('nao configurado', { status: 503 });
  if (req.headers.get('asaas-access-token') !== token) return new Response('token invalido', { status: 401 });
  const body = await req.json().catch(() => ({}));
  const paid = ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(body.event);
  const ref = body.payment?.externalReference;
  if (paid && ref) {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: payment } = await admin.from('payments').select('provider_session_id').eq('id', ref).single();
    if (payment?.provider_session_id)
      await admin.rpc('apply_paid_payment', { p_session_id: payment.provider_session_id });
  }
  return new Response('ok');
});
