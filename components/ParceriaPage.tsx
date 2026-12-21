import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

// Página do link do e-mail de convite: o que a SolarLink faz, vantagens para
// a integradora e botão de aprovação do cadastro.
const ParceriaPage: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [form, setForm] = useState({
    name: params.get('empresa') ?? '', city: params.get('cidade') ?? 'Cuiabá',
    uf: 'MT', phone: '', email: params.get('email') ?? '',
  });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const approve = async () => {
    if (!form.name.trim() || !form.phone.trim()) { setError('Informe o nome da empresa e o WhatsApp.'); return; }
    setBusy(true); setError('');
    const { error } = await supabase.from('prospect_companies').insert({
      name: form.name.trim(), city: form.city.trim(), uf: form.uf.trim().toUpperCase(),
      phone: form.phone.trim(), email: form.email.trim() || null, status: 'aceitou',
    });
    setBusy(false);
    if (error && !/duplicate|unique/i.test(error.message)) { setError('Não consegui registrar agora. Tente de novo ou responda o e-mail do convite.'); return; }
    setDone(true);
  };

  const advantages = [
    ['Cliente já qualificado', 'Você recebe o anteprojeto pronto: conta média, tipo de telhado, endereço com o telhado apontado no mapa de satélite e a estimativa de painéis. Nada de lead frio.'],
    ['Perto de você', 'Os clientes são oferecidos às integradoras mais próximas — bairro, cidade e região. Menos deslocamento, visita mais rápida.'],
    ['Sem mensalidade, sem comissão', 'A SolarLink não cobra mensalidade nem percentual da sua venda. Você usa créditos pré-pagos só para desbloquear o contato do cliente que quiser atender.'],
    ['Contato protegido', 'Nome e WhatsApp do cliente só são liberados para a integradora que aceita o atendimento. Se não houver retorno em 24 horas, oferecemos a outra empresa da região.'],
    ['Você escolhe', 'Receba os convites por e-mail e aprove só os clientes que fizerem sentido para a sua agenda e a sua área de atendimento.'],
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 px-4 py-10">
      <div className="max-w-3xl mx-auto">
        <p className="text-amber-400 font-bold text-lg">☀️ SOLARLINK</p>
        <h1 className="text-3xl md:text-4xl font-bold mt-2">Clientes de energia solar, já qualificados, perto da sua empresa</h1>
        <p className="text-slate-300 text-lg mt-4">
          A SolarLink é a ponte entre quem quer instalar energia solar e as integradoras da região.
          Nossa assistente, a Solara, conversa com o cliente, levanta a conta de luz, o tipo de telhado,
          o endereço no mapa de satélite e desenha a estimativa de painéis sobre o telhado dele.
          Você recebe esse anteprojeto pronto e entra direto no orçamento.
        </p>
        <div className="space-y-3 mt-8">
          {advantages.map(([t, d]) => (
            <div key={t} className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4">
              <p className="font-bold text-amber-300">{t}</p>
              <p className="text-slate-300 mt-1">{d}</p>
            </div>
          ))}
        </div>

        {!done ? (
          <div className="bg-slate-800 border border-amber-400/40 rounded-2xl p-5 mt-8">
            <h2 className="text-xl font-bold">Aprovar meu cadastro</h2>
            <p className="text-slate-300 text-sm mt-1">Confirme os dados da empresa para começar a receber clientes da sua região.</p>
            <div className="grid md:grid-cols-2 gap-3 mt-4">
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nome da empresa"
                className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-3" />
              <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="WhatsApp (65) 9...."
                className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-3" />
              <input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Cidade"
                className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-3" />
              <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="E-mail da empresa"
                className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-3" />
            </div>
            {error && <p className="text-red-300 text-sm mt-3">{error}</p>}
            <button disabled={busy} onClick={approve}
              className="w-full bg-amber-400 disabled:opacity-50 text-slate-900 font-bold text-lg rounded-xl py-4 mt-4">
              {busy ? 'Registrando…' : '✅ Aprovo o cadastro da minha empresa'}</button>
            <p className="text-slate-400 text-xs mt-3">Sem mensalidade e sem comissão. Dúvidas: parcerias@solarlink.com.br</p>
          </div>
        ) : (
          <div className="bg-emerald-900/50 border border-emerald-500/50 rounded-2xl p-6 mt-8 text-center">
            <p className="text-2xl font-bold">Cadastro aprovado! 🎉</p>
            <p className="text-slate-200 mt-2">Sua empresa entrou na base da SolarLink. Quando um cliente da sua região concluir o levantamento, você recebe o convite por e-mail com o anteprojeto pronto.</p>
          </div>
        )}
      </div>
    </div>
  );
};
export default ParceriaPage;
