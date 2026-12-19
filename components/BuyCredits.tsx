import React from 'react';
import Button from './common/Button';

// Compra de créditos ainda NÃO está aberta. Nenhum dado de pagamento é
// coletado nesta tela. Quando abrir, será via checkout hospedado do
// provedor de pagamento, com crédito liberado só após webhook confirmado.
const BuyCredits: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <section className="min-h-screen pt-24 pb-20 bg-transparent text-white animate-fadeIn">
    <div className="container mx-auto px-6 max-w-xl text-center">
      <h1 className="text-3xl font-bold mb-4">Compra de créditos em breve</h1>
      <p className="text-gray-400 mb-8">
        Estamos finalizando a integração com o provedor de pagamento.
        Por segurança, não coletamos dados de cartão neste site.
        Empresas em teste fechado: fale com a equipe SolarLink para recarga assistida.
      </p>
      <Button onClick={onBack}>Voltar</Button>
    </div>
  </section>
);
export default BuyCredits;
