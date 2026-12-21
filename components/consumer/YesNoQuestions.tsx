import React, { useState } from 'react';

// Caixas de seleção para as duas perguntas finais do levantamento.
const YesNoQuestions: React.FC<{ onDone: (t: string) => void }> = ({ onDone }) => {
  const [own, setOwn] = useState<boolean | null>(null);
  const [shade, setShade] = useState<boolean | null>(null);
  const group = (label: string, value: boolean | null, set: (v: boolean) => void) => (
    <div className="mb-4">
      <p className="font-semibold mb-2">{label}</p>
      <div className="flex gap-2">
        {[{ v: true, t: 'Sim' }, { v: false, t: 'Não' }].map(o => (
          <button key={o.t} onClick={() => set(o.v)}
            className={`flex-1 rounded-xl py-3 font-semibold border transition-colors ${value === o.v ? 'bg-amber-400 text-slate-900 border-amber-400' : 'bg-slate-900 border-slate-600 hover:border-amber-400'}`}>
            {value === o.v ? '☑ ' : '☐ '}{o.t}</button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 my-2 text-slate-100">
      {group('O imóvel é próprio?', own, setOwn)}
      {group('Há sombreamento sobre o telhado (árvores ou prédios vizinhos)?', shade, setShade)}
      <button disabled={own === null || shade === null}
        onClick={() => onDone(`O imóvel ${own ? 'é próprio' : 'não é próprio'} e ${shade ? 'há sombreamento sobre o telhado' : 'não há sombreamento sobre o telhado'}.`)}
        className="w-full bg-emerald-500 disabled:opacity-40 text-white font-semibold rounded-lg py-3">
        Confirmar e ver o resumo</button>
    </div>
  );
};
export default YesNoQuestions;
