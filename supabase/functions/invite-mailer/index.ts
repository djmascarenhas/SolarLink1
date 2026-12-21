// Convite automático às integradoras — envia de parcerias@solarlink.com.br
// via SMTP da Hostinger. Senha só como segredo SMTP_PASS do Supabase.
// Uso interno: exige header x-invite-key igual ao segredo INVITE_KEY.
declare const Deno: any;
import nodemailer from 'npm:nodemailer@6.9.16';

Deno.serve(async (req: Request) => {
  try {
    if (req.headers.get('x-invite-key') !== Deno.env.get('INVITE_KEY'))
      return new Response(JSON.stringify({ error: 'não autorizado' }), { status: 401 });
    const { to, subject, text } = await req.json();
    if (!to || !subject || !text) return new Response(JSON.stringify({ error: 'faltam campos' }), { status: 400 });
    const transporter = nodemailer.createTransport({
      host: 'smtp.hostinger.com', port: 465, secure: true,
      auth: { user: 'parcerias@solarlink.com.br', pass: Deno.env.get('SMTP_PASS') },
    });
    await transporter.sendMail({
      from: 'SolarLink Parcerias <parcerias@solarlink.com.br>',
      to, subject, text,
    });
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('invite-mailer falhou', err instanceof Error ? err.message : 'erro');
    return new Response(JSON.stringify({ error: 'falha no envio' }), { status: 502 });
  }
});
