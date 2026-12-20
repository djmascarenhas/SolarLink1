import React, { useRef, useState } from 'react';
import { askSolara } from '../../lib/solaraClient';

// Envio opcional da conta de luz (foto da câmera ou arquivo/PDF) após o mapa.
// A leitura é feita pela Solara (Gemini) no servidor; só os dados extraídos
// entram na conversa — a imagem não é salva no banco.
const BillUpload: React.FC<{ onDone: (text: string) => void; onSkip: () => void }> = ({ onDone, onSkip }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const handle = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 4_000_000) { setError('Arquivo grande demais (máx. 4 MB). Tente uma foto mais leve.'); return; }
    setBusy(true); setError('');
    try {
      const data = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(',')[1] ?? '');
        r.onerror = rej; r.readAsDataURL(file);
      });
      const reply = await askSolara(
        'Leia esta conta de energia elétrica brasileira e responda SOMENTE com os dados encontrados, neste formato: "consumo do mês: X kWh; valor total: R$ Y; classe/tipo de ligação: Z; distribuidora: W". Se algum dado não estiver legível, escreva "não legível" naquele item. Não invente números.',
        { mime: file.type || 'image/jpeg', data });
      onDone(`Enviei minha conta de luz para leitura. Dados lidos: ${reply}`);
    } catch { setError('Não consegui ler a conta agora. Você pode tentar outra foto ou seguir sem enviar.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 my-2 text-slate-100">
      <p className="font-semibold mb-1">🧾 Conta de luz (opcional)</p>
      <p className="text-sm text-slate-300 mb-3">Com a foto ou o PDF da conta, o anteprojeto sai com seu consumo real. A conta vai só para a integradora que fizer seu orçamento.</p>
      <div className="flex gap-2 flex-wrap">
        <button disabled={busy} onClick={() => camRef.current?.click()} className="bg-amber-400 text-slate-900 font-semibold rounded-lg px-4 py-2 text-sm">📷 Fotografar a conta</button>
        <button disabled={busy} onClick={() => fileRef.current?.click()} className="bg-slate-700 font-semibold rounded-lg px-4 py-2 text-sm">Anexar arquivo ou PDF</button>
        <button disabled={busy} onClick={onSkip} className="text-slate-300 underline text-sm px-2 py-2">Seguir sem enviar</button>
      </div>
      {busy && <p className="text-sm text-slate-300 mt-2">Lendo sua conta…</p>}
      {error && <p className="text-red-300 text-sm mt-2">{error}</p>}
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handle(e.target.files?.[0])} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={e => handle(e.target.files?.[0])} />
    </div>
  );
};
export default BillUpload;
