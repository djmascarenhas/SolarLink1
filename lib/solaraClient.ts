import { supabase } from './supabaseClient';

/**
 * Cliente da Solara (IA) — a chave do Gemini NUNCA vai para o navegador.
 * Toda chamada passa pela Edge Function `solara-agent` no Supabase,
 * onde a chave fica como segredo do servidor (GEMINI_API_KEY).
 */
export async function askSolara(prompt: string, image?: { mime: string; data: string }): Promise<string> {
  const { data, error } = await supabase.functions.invoke('solara-agent', {
    body: image ? { prompt, image } : { prompt },
  });
  if (error) throw error;
  const reply = (data as { reply?: string })?.reply;
  if (!reply) throw new Error('Resposta vazia da Solara.');
  return reply;
}
