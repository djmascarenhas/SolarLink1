import React, { useEffect, useRef, useState } from 'react';

// Mapa de satélite (Esri World Imagery) + geocodificação (OpenStreetMap/Nominatim),
// sem chave de API. O cliente aponta a casa, ajusta a quantidade de painéis e
// confirma: endereço, coordenadas e distribuição vão para a conversa da Solara.
const tileUrl = (z: number, x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const lon2tile = (lon: number, Z: number) => ((lon + 180) / 360) * 2 ** Z;
const lat2tile = (lat: number, Z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z;
};
const tile2lon = (x: number, Z: number) => (x / 2 ** Z) * 360 - 180;
const tile2lat = (y: number, Z: number) => {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** Z;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};

interface Props {
  city?: string;
  billValue?: number | null;
  onConfirm: (text: string) => void;
}

const RoofMap: React.FC<Props> = ({ city, billValue, onConfirm }) => {
  const [address, setAddress] = useState('');
  const [center, setCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const estPanels = billValue ? Math.max(4, Math.ceil(((billValue / 0.9) / 130) / 0.55)) : 10;
  const [panels, setPanels] = useState(estPanels);
  const [rotated, setRotated] = useState(false);
  const [zoom, setZoom] = useState(18);
  const [fullscreen, setFullscreen] = useState(false);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const W = fullscreen ? Math.min(1400, window.innerWidth - 32) : 640;
  const H = fullscreen ? Math.max(420, window.innerHeight - 260) : 420;

  useEffect(() => { setPanels(estPanels); }, [estPanels]);

  const geocode = async (q: string) => {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`);
    const data = await r.json();
    return data.length ? { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) } : null;
  };

  const search = async () => {
    if (!address.trim()) return;
    setLoading(true); setError('');
    try {
      // Tentativas progressivas: endereço completo; sem o bairro (que pode
      // vir com erro de digitação); só rua + cidade; por fim o Photon.
      const parts = address.split(/[-,]/).map(x => x.trim()).filter(Boolean);
      const street = parts[0] ?? address;
      const tries = [
        `${address}${city ? ', ' + city : ''}, Brasil`,
        `${street}${city ? ', ' + city : ''}, Brasil`,
        `${street.replace(/\d+\s*$/, '').trim()}${city ? ', ' + city : ''}, Brasil`,
      ];
      let found: { lat: number; lon: number } | null = null;
      for (const t of tries) { found = await geocode(t); if (found) break; }
      if (!found) {
        const r = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(`${street} ${city ?? ''} Brasil`)}`);
        const data = await r.json();
        const c = data?.features?.[0]?.geometry?.coordinates;
        if (c) found = { lat: c[1], lon: c[0] };
      }
      if (!found) { setError('Não achei esse endereço. Confira rua, número e bairro — ou tente só rua e cidade.'); return; }
      setCenter(found); setPoint(found); setFullscreen(true); setZoom(19);
    } catch { setError('Falha ao buscar o endereço. Tente de novo.'); }
    finally { setLoading(false); }
  };

  // Desenha tiles + grade de painéis sobre o ponto marcado
  useEffect(() => {
    if (!center || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d'); if (!ctx) return;
    const Z = zoom;
    const cx = lon2tile(center.lon, Z) * 256, cy = lat2tile(center.lat, Z) * 256;
    const x0 = Math.floor((cx - W / 2) / 256), x1 = Math.floor((cx + W / 2) / 256);
    const y0 = Math.floor((cy - H / 2) / 256), y1 = Math.floor((cy + H / 2) / 256);
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => { ctx.drawImage(img, tx * 256 - (cx - W / 2), ty * 256 - (cy - H / 2)); drawPanels(); };
      img.src = tileUrl(Z, tx, ty);
    }
    const drawPanels = () => {
      if (!point) return;
      const px = lon2tile(point.lon, Z) * 256 - (cx - W / 2);
      const py = lat2tile(point.lat, Z) * 256 - (cy - H / 2);
      const mPerPx = (156543.03392 * Math.cos((point.lat * Math.PI) / 180)) / 2 ** Z;
      const pw = (rotated ? 2.28 : 1.13) / mPerPx, ph = (rotated ? 1.13 : 2.28) / mPerPx;
      const cols = Math.ceil(Math.sqrt(panels * (rotated ? 0.6 : 1.8)));
      const rows = Math.ceil(panels / cols);
      ctx.fillStyle = 'rgba(37,99,235,0.75)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
      let n = 0;
      for (let rI = 0; rI < rows; rI++) for (let cI = 0; cI < cols && n < panels; cI++, n++) {
        const x = px - (cols * pw) / 2 + cI * pw, y = py - (rows * ph) / 2 + rI * ph;
        ctx.fillRect(x, y, pw - 1, ph - 1); ctx.strokeRect(x, y, pw - 1, ph - 1);
      }
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill();
    };
  }, [center, point, panels, rotated, zoom, fullscreen]);

  const toLatLon = (clientX: number, clientY: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    const dx = ((clientX - rect.left) / rect.width) * W - W / 2;
    const dy = ((clientY - rect.top) / rect.height) * H - H / 2;
    const tx = (lon2tile(center!.lon, zoom) * 256 + dx) / 256;
    const ty = (lat2tile(center!.lat, zoom) * 256 + dy) / 256;
    return { lat: tile2lat(ty, zoom), lon: tile2lon(tx, zoom) };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current; if (!d || !center) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / rect.width) * W;
    const dy = ((e.clientY - d.y) / rect.height) * H;
    if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) d.moved = true;
    if (!d.moved) return;
    const tx = (lon2tile(center.lon, zoom) * 256 - dx) / 256;
    const ty = (lat2tile(center.lat, zoom) * 256 - dy) / 256;
    setCenter({ lat: tile2lat(ty, zoom), lon: tile2lon(tx, zoom) });
    dragRef.current = { x: e.clientX, y: e.clientY, moved: true };
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current; dragRef.current = null;
    if (!center || d?.moved) return;
    setPoint(toLatLon(e.clientX, e.clientY, e.currentTarget));
  };

  const confirm = () => {
    if (!point) return;
    const kwp = (panels * 0.55).toFixed(2).replace('.', ',');
    onConfirm(`Meu endereço é ${address}. Marquei minha casa no mapa (coordenadas ${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}). Na simulação couberam ${panels} painéis de 550 W (cerca de ${kwp} kWp) sobre o telhado.`);
  };

  return (
    <div className={fullscreen
      ? 'fixed inset-0 z-50 bg-slate-900 overflow-y-auto p-4 text-slate-100'
      : 'bg-slate-800/80 border border-slate-700 rounded-2xl p-4 my-2 text-slate-100'}>
      {fullscreen && (
        <button onClick={() => setFullscreen(false)}
          className="float-right bg-slate-700 hover:bg-slate-600 font-semibold rounded-lg px-4 py-2 text-sm">✕ Voltar à conversa</button>
      )}
      <p className="font-semibold mb-1">📍 Onde fica a sua casa?</p>
      <p className="text-sm text-slate-300 mb-3">Informe o endereço, confira no mapa de satélite e toque exatamente sobre o seu telhado. Aí desenhamos a distribuição dos painéis.</p>
      <div className="flex gap-2">
        <input value={address} onChange={e => setAddress(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()}
          placeholder="Rua, número, bairro" className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm" />
        <button onClick={search} disabled={loading} className="bg-amber-400 text-slate-900 font-semibold rounded-lg px-4 py-2 text-sm">
          {loading ? 'Buscando…' : 'Ver no mapa'}</button>
      </div>
      {error && <p className="text-red-300 text-sm mt-2">{error}</p>}
      {center && (
        <>
          <div className="relative mt-3">
            <canvas ref={canvasRef} width={W} height={H}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
              onWheel={(e) => setZoom(z => Math.min(20, Math.max(15, z + (e.deltaY < 0 ? 1 : -1))))}
              className="w-full rounded-xl cursor-grab active:cursor-grabbing border border-slate-600 touch-none" />
            <div className="absolute right-2 top-2 flex flex-col gap-1">
              <button onClick={() => setZoom(z => Math.min(20, z + 1))} className="bg-slate-900/85 text-white text-lg font-bold rounded-lg w-9 h-9">+</button>
              <button onClick={() => setZoom(z => Math.max(15, z - 1))} className="bg-slate-900/85 text-white text-lg font-bold rounded-lg w-9 h-9">−</button>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-1">Arraste para mover o mapa e procurar sua casa · botões +/− ou roda do mouse para aproximar · toque (sem arrastar) sobre o telhado para marcar. Imagem Esri; endereço OpenStreetMap.</p>
          <div className="flex items-center gap-3 mt-3 text-sm flex-wrap">
            <span>Painéis: <strong>{panels}</strong> ({(panels * 0.55).toFixed(2).replace('.', ',')} kWp)</span>
            <button onClick={() => setPanels(Math.max(1, panels - 1))} className="bg-slate-700 rounded px-2 py-1">−</button>
            <button onClick={() => setPanels(panels + 1)} className="bg-slate-700 rounded px-2 py-1">+</button>
            <button onClick={() => setRotated(!rotated)} className="bg-slate-700 rounded px-3 py-1">Girar painéis</button>
          </div>
          {!fullscreen && (
            <button onClick={() => setFullscreen(true)} className="w-full bg-slate-700 font-semibold rounded-lg py-2 mt-3">
              ⛶ Abrir o mapa em tela inteira</button>
          )}
          <button onClick={() => { setFullscreen(false); confirm(); }} className="w-full bg-emerald-500 text-white font-semibold rounded-lg py-2 mt-3">
            Confirmar minha casa e os {panels} painéis</button>
        </>
      )}
    </div>
  );
};

export default RoofMap;
