import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

// Integradoras próximas ao cliente (máx. 5), ordenadas por distância das
// coordenadas marcadas no mapa; sem coordenadas, mesma cidade primeiro.
interface Company { id: string; name: string; city?: string; uf?: string; latitude?: number; longitude?: number }
const distKm = (a: { lat: number; lon: number }, b: Company) => {
  if (b.latitude == null || b.longitude == null) return null;
  const R = 6371, dLat = (b.latitude - a.lat) * Math.PI / 180, dLon = (b.longitude - a.lon) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.latitude * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const IntegratorPicker: React.FC<{ city?: string; point?: { lat: number; lon: number } | null; onChoose: (t: string) => void }> = ({ city, point, onChoose }) => {
  const [list, setList] = useState<(Company & { km: number | null })[] | null>(null);
  useEffect(() => {
    supabase.from('companies_public').select('*').limit(100).then(({ data }) => {
      const rows = (data ?? []) as Company[];
      const scored = rows.map(c => ({ ...c, km: point ? distKm(point, c) : null }));
      scored.sort((a, b) => {
        if (a.km != null && b.km != null) return a.km - b.km;
        if (a.km != null) return -1; if (b.km != null) return 1;
        const ac = city && a.city?.toLowerCase() === city.toLowerCase() ? 0 : 1;
        const bc = city && b.city?.toLowerCase() === city.toLowerCase() ? 0 : 1;
        return ac - bc;
      });
      setList(scored.slice(0, 5));
    });
  }, [city, point]);

  return (
    <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 my-2 text-slate-100">
      <p className="font-semibold mb-1">☀️ Integradoras perto de você</p>
      {list === null && <p className="text-sm text-slate-300">Buscando integradoras na sua região…</p>}
      {list !== null && list.length === 0 && (
        <>
          <p className="text-sm text-slate-300 mb-3">Ainda não há integradoras cadastradas na sua região. Buscamos uma para você e encaminhamos seu anteprojeto; se em 24 horas não houver retorno, chamamos você no WhatsApp para escolher outra — ou enviamos uma que já esteja disposta a ir ao local.</p>
          <button onClick={() => onChoose('Quero que vocês busquem uma integradora perto de mim.')}
            className="bg-amber-400 text-slate-900 font-semibold rounded-lg px-4 py-2 text-sm">Buscar uma integradora para mim</button>
        </>
      )}
      {list !== null && list.length > 0 && (
        <>
          <p className="text-sm text-slate-300 mb-3">Escolha quem você quer que faça seu orçamento. Encaminhamos seu anteprojeto a ela; se em 24 horas ela não retornar, chamamos você no WhatsApp para escolher outra — ou enviamos uma que já esteja disposta a ir ao local.</p>
          <div className="space-y-2">
            {list.map(c => (
              <button key={c.id} onClick={() => onChoose(`Escolhi a integradora ${c.name}${c.city ? ` (${c.city}${c.uf ? '/' + c.uf : ''})` : ''} para fazer meu orçamento.`)}
                className="w-full text-left bg-slate-900 hover:bg-indigo-600 border border-slate-600 rounded-xl px-4 py-3 transition-colors">
                <span className="font-semibold block">{c.name}</span>
                <span className="text-sm text-slate-300">{[c.city && `${c.city}${c.uf ? '/' + c.uf : ''}`, c.km != null && `a ${c.km < 1 ? 'menos de 1' : Math.round(c.km)} km de você`].filter(Boolean).join(' · ') || 'Região de atendimento a confirmar'}</span>
              </button>
            ))}
          </div>
          <button onClick={() => onChoose('Prefiro que vocês escolham a integradora mais próxima para mim.')}
            className="text-slate-300 underline text-sm mt-3">Escolham por mim a mais próxima</button>
        </>
      )}
    </div>
  );
};
export default IntegratorPicker;
