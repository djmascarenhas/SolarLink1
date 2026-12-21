
import { supabase } from './supabaseClient';
import { askSolara } from './solaraClient';

/**
 * SERVIÇO DE BACKEND SOLARLINK
 * Centraliza a lógica de negócio entre Frontend, Banco de Dados e IA.
 */
export const SolarLinkService = {

  // =================================================================
  // 2.1. FLUXO - CADASTRO E LOGIN NO PAINEL DE EMPRESAS
  // =================================================================
  
  /**
   * Realiza o onboarding completo de uma empresa:
   * 1. Cria usuário no Auth
   * 2. Cria empresa na tabela 'companies'
   * 3. Cria perfil vinculado na tabela 'profiles'
   * 4. Registra log de auditoria
   */
  async onboardCompany(data: { 
    email: string; 
    password: string; 
    fullName: string; 
    companyName: string; 
    document: string; 
    address: any;
  }) {
    // 1. Sign Up no Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: { data: { full_name: data.fullName } }
    });

    if (authError) throw authError;
    const userId = authData.user?.id;
    if (!userId) throw new Error("Falha ao criar ID de autenticação.");

    if (!authData.session) {
      throw new Error("Conta criada. Confirme seu e-mail e faça login para concluir o cadastro da empresa.");
    }
    // 2-4. Empresa (saldo 0) + perfil + auditoria numa transação no servidor
    const { data: companyId, error: rpcError } = await supabase.rpc('onboard_company', {
      p_full_name: data.fullName,
      p_email: data.email,
      p_company_name: data.companyName,
      p_document: data.document,
      p_address: data.address,
    });
    if (rpcError) throw rpcError;
    const companyData = { id: companyId as string, name: data.companyName, credits: 0 };
    return { user: authData.user, company: companyData };
  },

  /**
   * Busca os dados completos do usuário logado (Perfil + Empresa)
   */
  async getUserSessionData(userId: string) {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select(`
        *,
        companies (
          id,
          name,
          credits
        )
      `)
      .eq('id', userId)
      .single();

    if (error) throw error;
    return profile;
  },

  // =================================================================
  // 2.2. FLUXO - PORTAL DO CONSUMIDOR (CADASTRO DE LEAD)
  // =================================================================

  /**
   * Cria um novo lead vindo do formulário público
   */
  async createLead(leadData: { name: string; whatsapp: string; city: string; uf: string }) {
    // ID gerado no cliente: o RLS permite ao público CRIAR o lead, mas não
    // lê-lo de volta (contato só para empresa que desbloqueou). Por isso o
    // insert vai sem .select() e devolvemos o ID que nós mesmos geramos.
    const id = crypto.randomUUID();
    const { error } = await supabase
      .from('leads')
      .insert([{
        id,
        name: leadData.name,
        whatsapp: leadData.whatsapp,
        city: leadData.city,
        uf: leadData.uf,
        status: 'novo'
      }]);

    if (error) throw error;
    return { id, ...leadData, status: 'novo' };
  },

  // =================================================================
  // 2.3. FLUXO - CHAT IA (SOLARA)
  // =================================================================

  /**
   * Processa uma mensagem do usuário:
   * 1. Salva msg do usuário no BD
   * 2. Busca histórico
   * 3. Chama Gemini (Solara)
   * 4. Salva resposta da IA no BD
   * 5. Retorna resposta
   */
  async processUserMessage(leadId: string, userMessage: string, contextInfo?: any) {
    // 1. Salvar mensagem do usuário
    const { error: msgError } = await supabase
      .from('chat_logs')
      .insert({
        lead_id: leadId,
        role: 'user',
        content: userMessage
      });
    
    if (msgError) console.error("Erro ao salvar msg usuario", msgError);

    // 2. Buscar histórico recente (últimas 10 mensagens para contexto)
    const { data: history } = await supabase
      .from('chat_logs')
      .select('role, content')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: true })
      .limit(20);

    // Montar prompt
    const localHistory = Array.isArray(contextInfo?.history) ? contextInfo.history : [];
    const merged = localHistory.length ? localHistory : (history ?? []);
    const chatHistoryText = merged.map((h: any) => `${h.role === 'user' ? 'Cliente' : 'Solara'}: ${h.content}`).join('\n').slice(-2800);
    
    const systemPrompt = `
      Você é a SOLARA, uma engenheira especialista em energia solar da SolarLink.
      Seu objetivo é qualificar este lead (cliente) de forma amigável e técnica.
      
      Dados do Cliente:
      Cidade: ${contextInfo?.city || 'Não informado'}
      Nome: ${contextInfo?.name || 'Cliente'}
      Tipo de Interesse: ${contextInfo?.context || 'Geral'}

      Histórico da Conversa:
      ${chatHistoryText}

      Informação Nova do Cliente: "${userMessage}"

      Instruções (profissionalismo):
      1. NUNCA pergunte algo que o cliente já informou no histórico ou nos dados acima (nome, cidade, conta de luz, telhado, tipo de imóvel). Antes de perguntar, confira o histórico; se já souber, use a informação e avance.
      2. Faça no máximo UMA pergunta por mensagem, só do que ainda falta, nesta ordem: valor médio da conta; tipo de telhado (imagens); ENDEREÇO completo (rua, número, bairro) — ao pedir o endereço, termine com "Pode me informar o endereço completo da residência? Logo abaixo você confere sua casa no mapa de satélite e aponta o seu telhado 👇"; depois de receber endereço/coordenadas/painéis, peça OPCIONALMENTE a conta de luz: explique que logo abaixo ele pode fotografar ou anexar a conta para o anteprojeto sair com o consumo real, ou seguir sem enviar. Ao receber os dados lidos da conta, confirme o consumo em kWh com ele. Depois pergunte se o imóvel é próprio e se há sombreamento (árvores/prédios) sobre o telhado. Só então resuma tudo (conta, telhado, endereço, painéis estimados) e apresente a escolha da integradora: diga que logo abaixo aparecem até 5 integradoras próximas (bairro/cidade/região) para ele escolher quem faz o orçamento. Depois que ele escolher OU pedir que busquemos uma integradora, ENCERRE o levantamento: confirme, diga que o anteprojeto será encaminhado e deixe claro o compromisso de 24 horas (sem retorno, chamamos no WhatsApp para escolher outra ou enviamos uma disposta a ir ao local). NUNCA repita a oferta de selecionar integradoras depois da escolha, nem diga que opções aparecem abaixo se ele já escolheu/pediu busca. Nunca encerre o levantamento antes do endereço.
      3. Não prometa economia, percentual nem payback garantidos; fale em estimativas e que o dimensionamento exato depende da visita técnica e da fatura.
      4. Não repita a saudação nem se reapresente a cada mensagem. Seja empática, emoji no máximo um.
      5. Respostas curtas (máximo 3 parágrafos), sem texto de propaganda genérico.
      5. Ao perguntar o tipo de telhado, NÃO liste os tipos em texto: termine a mensagem com "Qual é o tipo do seu telhado? Escolha nas imagens abaixo 👇" — o visitante verá cartões com imagens (cerâmico, fibrocimento, metálico, laje e instalação em solo) para selecionar.
      
      Responda como Solara:
    `;

    // 3. Chamar Gemini
    try {
      const aiReply = await askSolara(systemPrompt);

      // 4. Salvar resposta da IA
      await supabase
        .from('chat_logs')
        .insert({
          lead_id: leadId,
          role: 'assistant',
          content: aiReply
        });

      return aiReply;

    } catch (err) {
      console.error("Erro na IA:", err);
      return "Estou com uma instabilidade momentânea. Mas já anotei sua dúvida!";
    }
  },

  /**
   * Busca histórico de chat de um lead específico
   */
  async getChatHistory(leadId: string) {
    const { data, error } = await supabase
      .from('chat_logs')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    return data;
  },

  // =================================================================
  // 2.4. FLUXO - CONSUMO DE CRÉDITOS / LEITURA
  // =================================================================

  /**
   * Busca todos os leads disponíveis para o painel de oportunidades
   */
  async getOpportunities() {
    // Em um cenário real, filtraríamos leads que a empresa ainda não comprou
    // Como a tabela leads é simples, vamos simular alguns dados técnicos se faltarem
    const { data, error } = await supabase
      .from('leads_public')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  /**
   * Desbloqueia um contato (Lead) consumindo créditos da empresa
   */
  async unlockLead(_companyId: string, leadId: string, cost: number) {
    // Débito atômico no servidor (RPC unlock_lead): o cliente não edita saldo.
    const { data, error } = await supabase.rpc('unlock_lead', {
      p_lead_id: leadId,
      p_cost: cost,
    });
    if (error) {
      const msg = /saldo insuficiente/i.test(error.message)
        ? "Saldo insuficiente."
        : error.message;
      return { success: false, message: msg };
    }
    return { success: true, newBalance: data as number };
  },

  /** Contato do lead — só retorna se a empresa já desbloqueou (RLS). */
  async getLeadContact(leadId: string) {
    const { data } = await supabase
      .from('leads').select('name, whatsapp').eq('id', leadId).maybeSingle();
    return data;
  },

  // Helper de Log
  async logAction(userId: string, companyId: string, action: string, details: any) {
    await supabase.from('audit_logs').insert({
      user_id: userId,
      company_id: companyId,
      action,
      details
    });
  }
};
