import React from 'react';
import { Logo } from './Logo';

const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-800/50 border-t border-slate-700">
      <div className="container mx-auto px-6 py-8 text-center text-gray-400">
        <div className="flex justify-center mb-4">
          <Logo className="h-10 w-auto" />
        </div>
        <p>&copy; {new Date().getFullYear()} SolarLink. Todos os direitos reservados.</p>
        <p>Conectando o futuro da energia solar.</p>
        <p className="text-sm mt-2">Privacidade (LGPD): coletamos apenas os dados necessários para conectar consumidores e integradoras; o contato do consumidor só é compartilhado com empresas que desbloqueiam o lead, e a Solara usa IA de terceiro (Google). Titular: para acesso, correção ou exclusão, contate a equipe SolarLink. Leads e conversas são mantidos enquanto durar a finalidade comercial e excluídos a pedido do titular.</p>
      </div>
    </footer>
  );
};

export default Footer;
