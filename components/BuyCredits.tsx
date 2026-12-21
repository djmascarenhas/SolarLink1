import React, { useState } from 'react';
import Button from './common/Button';
import { supabase } from '../lib/supabaseClient';

// Pacotes aproveitados do Solar-Plan; preço/créditos conferidos no servidor.
// Checkout hospedado Stripe: nenhum dado de cartão passa por este site.
const PACKAGES = [
  { key: 'iniciante', name: 'Iniciante', credits: 5, price: 'R$ 49,90' },
  { key: 'profissional', name: 'Profissional', credits: 25, price: 'R$ 199,50' },
  { key: 'empresarial', name: 'Empresarial', credits: 50, price: 'R$ 349,00' },
];
const BuyCredits: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [msg, setMsg] = useState('');
  const buy = async (key: string) => {
    setMsg('Abrindo o checkout seguro…');
    const { data, error } = await supabase.functions.invoke('stripe-checkout', { body: { package_key: key } });
    if (data?.url) { window.location.href = data.url; return; }
    setMsg(error || data?.error === 'pagamento_nao_configurado'
      ? 'Compra de créditos ainda não aberta. Fale com a equipe SolarLink para recarga assistida.'
      : 'Entre com a conta da empresa para comprar créditos.');
  };
  return (
    <section className="min-h-screen pt-24 pb-20 bg-transparent text-white animate-fadeIn">
      <div className="container mx-auto px-6 max-w-3xl text-center">
        <h1 className="text-3xl font-bold mb-4">Comprar créditos</h1>
        <p className="text-gray-400 mb-8">Créditos desbloqueiam o contato de clientes qualificados. Pagamento no checkout seguro do provedor; os créditos entram após a confirmação.</p>
        <div className="grid md:grid-cols-3 gap-4">
          {PACKAGES.map(p => (
            <div key={p.key} className="bg-slate-800/80 border border-slate-700 rounded-2xl p-6">
              <p className="font-bold text-amber-300">{p.name}</p>
              <p className="text-4xl font-bold mt-2">{p.credits}</p>
              <p className="text-gray-400">créditos</p>
              <p className="text-xl font-bold mt-3">{p.price}</p>
              <button onClick={() => buy(p.key)} className="w-full bg-amber-400 text-slate-900 font-bold rounded-xl py-3 mt-4">Comprar</button>
            </div>
          ))}
        </div>
        {msg && <p className="text-amber-200 mt-6">{msg}</p>}
        <div className="mt-8"><Button onClick={onBack}>Voltar</Button></div>
      </div>
    </section>
  );
};
export default BuyCredits;
