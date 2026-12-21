
import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';

// Carregado sob demanda: traz as imagens dos tipos de telhado.
const RoofSelector = lazy(() => import('./RoofSelector'));
const RoofMap = lazy(() => import('./RoofMap'));
const BillUpload = lazy(() => import('./BillUpload'));
const IntegratorPicker = lazy(() => import('./IntegratorPicker'));
const YesNoQuestions = lazy(() => import('./YesNoQuestions'));
import { ConsumerData } from './ConsumerForm';
import { SolarLinkService } from '../../lib/solarLinkService'; // Import Service
import { SendIcon } from '../icons/SendIcon';
import { UserCircleIcon } from '../icons/UserCircleIcon';
import { SparklesIcon } from '../icons/SparklesIcon';

interface Message {
    id: number;
    text: string;
    sender: 'user' | 'ai';
    timestamp: Date;
}

interface ConsumerChatProps {
    userData: ConsumerData;
    initialContext?: string;
}

const ConsumerChat: React.FC<ConsumerChatProps> = ({ userData, initialContext }) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const hasInitialized = useRef(false);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
        // De novo após as imagens do seletor de telhado carregarem.
        const t = setTimeout(scrollToBottom, 600);
        return () => clearTimeout(t);
    }, [messages, isTyping]);

    // Inicialização da Solara
    useEffect(() => {
        if (!hasInitialized.current) {
            hasInitialized.current = true;
            setIsTyping(true);
            
            const contextMsg = initialContext ? ` Vi que você tem interesse em: ${initialContext}.` : '';

            setTimeout(async () => {
                const welcomeText = `Olá, ${userData.name}! Sou a Solara, engenheira da SolarLink.${contextMsg} Como posso te ajudar hoje?`;
                
                const initialMessage: Message = {
                    id: Date.now(),
                    text: welcomeText,
                    sender: 'ai',
                    timestamp: new Date()
                };
                setMessages([initialMessage]);
                setIsTyping(false);

                // Salva a mensagem inicial no BD via Service se tiver ID real
                if (userData.id && !userData.id.startsWith('temp-')) {
                   // O service atual não expõe "salvar mensagem solta", 
                   // mas a lógica está no processUserMessage. 
                   // Como é msg inicial, podemos deixar apenas no frontend ou implementar no service.
                }
            }, 1500);
        }
    }, [userData, initialContext]);

    const handleSendMessage = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!inputValue.trim()) return;
        const text = inputValue;
        setInputValue('');
        await sendMessage(text);
    };

    const sendMessage = async (userText: string) => {
        const userMsg: Message = {
            id: Date.now(),
            text: userText,
            sender: 'user',
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMsg]);
        setIsTyping(true);

        try {
            if (userData.id && !userData.id.startsWith('temp-')) {
                // Chama o Serviço: Salva User Msg -> Roda Solara -> Salva AI Msg
                const aiResponseText = await SolarLinkService.processUserMessage(
                    userData.id, 
                    userText, 
                    {
                        name: userData.name,
                        city: userData.city,
                        context: initialContext,
                        // Histórico da tela: o visitante anônimo não lê o
                        // chat_logs (RLS), então a memória vai daqui.
                        history: messages.map(m => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }))
                    }
                );

                const aiMsg: Message = {
                    id: Date.now() + 1,
                    text: aiResponseText,
                    sender: 'ai',
                    timestamp: new Date()
                };
                setMessages(prev => [...prev, aiMsg]);
            } else {
                // Modo offline / Demo sem BD
                setTimeout(() => {
                    setMessages(prev => [...prev, {
                        id: Date.now() + 1,
                        text: "Estou operando em modo offline, mas estou ouvindo! (Conecte ao BD para respostas reais)",
                        sender: 'ai',
                        timestamp: new Date()
                    }]);
                }, 1000);
            }
        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, {
                id: Date.now() + 1,
                text: "Ops, perdi a conexão com a central. Pode repetir?",
                sender: 'ai',
                timestamp: new Date()
            }]);
        } finally {
            setIsTyping(false);
        }
    };

    // Caixa de seleção do telhado: aparece quando a última mensagem da
    // Solara pergunta o tipo de telhado e o visitante ainda não respondeu.
    const lastMessage = messages[messages.length - 1];
    const roofAlreadyAnswered = messages.some(
        (m) => m.sender === 'user' && /cer[âa]mic|fibrocimento|met[áa]lic|\blaje\b|em solo|no solo|telha de barro/i.test(m.text)
    );
    const addressAnswered = messages.some(m => m.sender === 'user' && /coordenadas -?\d/.test(m.text));
    const showRoofMap = !isTyping && !addressAnswered && lastMessage?.sender === 'ai' &&
        /endere[çc]o/i.test(lastMessage.text);
    const billMatch = messages.filter(m => m.sender === 'user').map(m => m.text.replace(/\./g,'').match(/(?:R\$\s*)?(\d{2,5})(?:,\d{2})?\s*(?:reais)?/)).find(Boolean);
    const billValue = billMatch ? parseInt(billMatch[1], 10) : null;
    const billAnswered = messages.some(m => m.sender === 'user' && /conta de luz para leitura|seguir sem enviar a conta/i.test(m.text));
    const showBillUpload = !isTyping && addressAnswered && !billAnswered && lastMessage?.sender === 'ai';
    const integratorChosen = messages.some(m => m.sender === 'user' && /escolhi a integradora|busquem uma integradora|escolham a integradora/i.test(m.text));
    const coordMatch = messages.map(m => m.text.match(/coordenadas (-?\d+\.\d+), (-?\d+\.\d+)/)).find(Boolean);
    const leadPoint = coordMatch ? { lat: parseFloat(coordMatch[1]), lon: parseFloat(coordMatch[2]) } : null;
    const showIntegrators = !isTyping && addressAnswered && billAnswered && !integratorChosen &&
        lastMessage?.sender === 'ai' && /integrador/i.test(lastMessage.text);
    const yesNoAnswered = messages.some(m => m.sender === 'user' && /im[óo]vel (é|não é) pr[óo]prio/i.test(m.text));
    const showYesNo = !isTyping && billAnswered && !yesNoAnswered && lastMessage?.sender === 'ai' &&
        /im[óo]vel é pr[óo]prio|sombreamento/i.test(lastMessage.text);
    const showRoofSelector =
        !isTyping &&
        !roofAlreadyAnswered &&
        lastMessage?.sender === 'ai' &&
        /telhado|cobertura/i.test(lastMessage.text) &&
        /qual|tipo|escolha|selecione|imagens abaixo/i.test(lastMessage.text);

    return (
        <div className="flex flex-col flex-1 min-h-0">
            {/* Header */}
            <div className="bg-slate-800 border-b border-slate-700 p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg relative">
                    <SparklesIcon className="w-6 h-6 text-white" />
                    <div className="absolute -bottom-1 -right-1 bg-slate-900 rounded-full p-0.5">
                        <div className="w-3 h-3 bg-green-500 rounded-full border-2 border-slate-900"></div>
                    </div>
                </div>
                <div>
                    <h3 className="font-bold text-white flex items-center gap-2">
                        Solara 
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">AI Agent</span>
                    </h3>
                    <p className="text-xs text-gray-400">Online agora</p>
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {messages.map((msg) => (
                    <div 
                        key={msg.id} 
                        className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div className={`flex items-end gap-2 max-w-[85%] md:max-w-[75%] ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                             <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center overflow-hidden">
                                {msg.sender === 'user' ? (
                                    <div className="w-full h-full bg-slate-700 flex items-center justify-center">
                                        <UserCircleIcon className="w-6 h-6 text-gray-400" />
                                    </div>
                                ) : (
                                    <div className="w-full h-full bg-indigo-600 flex items-center justify-center">
                                        <SparklesIcon className="w-5 h-5 text-white" />
                                    </div>
                                )}
                            </div>

                            <div className={`p-4 rounded-2xl shadow-md text-base leading-relaxed ${
                                msg.sender === 'user' 
                                ? 'bg-indigo-600 text-white rounded-br-none' 
                                : 'bg-slate-800 text-gray-200 border border-slate-700 rounded-bl-none'
                            }`}>
                                <p className="whitespace-pre-wrap">{msg.text}</p>
                                <span className={`text-[10px] block mt-1.5 opacity-60 text-right ${msg.sender === 'user' ? 'text-indigo-200' : 'text-gray-500'}`}>
                                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
                
                {showRoofSelector && (
                    <Suspense fallback={<div className="flex justify-start pl-10 text-xs text-gray-500">Carregando as imagens dos telhados…</div>}>
                        <RoofSelector
                            disabled={isTyping}
                            onSelect={(option) => sendMessage(option.message)}
                        />
                    </Suspense>
                )}

                {messages.length <= 1 && !isTyping && (
                    <div className="flex flex-wrap gap-2 pl-10">
                        {['Quero um anteprojeto grátis', 'Quanto custa instalar energia solar na minha casa?', 'Minha conta é de R$ 500, quanto eu economizaria?'].map(q => (
                            <button key={q} onClick={() => sendMessage(q)}
                                className="bg-slate-800 hover:bg-indigo-600 border border-indigo-500/40 text-indigo-200 hover:text-white text-sm rounded-full px-4 py-2 transition-colors">
                                {q}</button>
                        ))}
                    </div>
                )}

                {showRoofMap && (
                    <Suspense fallback={<div className="text-xs text-gray-500 pl-10">Carregando o mapa…</div>}>
                        <RoofMap city={userData.city} billValue={billValue} onConfirm={(t) => sendMessage(t)} />
                    </Suspense>
                )}

                {showBillUpload && (
                    <Suspense fallback={null}>
                        <BillUpload onDone={(t) => sendMessage(t)} onSkip={() => sendMessage('Prefiro seguir sem enviar a conta por enquanto.')} />
                    </Suspense>
                )}

                {showIntegrators && (
                    <Suspense fallback={null}>
                        <IntegratorPicker city={userData.city} point={leadPoint} onChoose={(t) => sendMessage(t)} />
                    </Suspense>
                )}

                {showYesNo && (
                    <Suspense fallback={null}>
                        <YesNoQuestions onDone={(t) => sendMessage(t)} />
                    </Suspense>
                )}

                {isTyping && (
                    <div className="flex justify-start pl-10">
                        <div className="bg-slate-800 border border-slate-700 p-3 rounded-2xl rounded-bl-none">
                            <div className="flex gap-1.5">
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce"></span>
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce delay-75"></span>
                                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce delay-150"></span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 bg-slate-800 border-t border-slate-700">
                <form onSubmit={handleSendMessage} className="flex gap-2 relative">
                    <input 
                        type="text" 
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        placeholder="Digite sua mensagem..." 
                        className="flex-grow bg-slate-900 border border-slate-600 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all placeholder-gray-500 pr-12"
                    />
                    <button 
                        type="submit" 
                        disabled={!inputValue.trim() || isTyping}
                        className="absolute right-2 top-2 bottom-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-transparent disabled:text-gray-600 text-white p-2 rounded-lg transition-colors flex items-center justify-center aspect-square"
                    >
                        <SendIcon className="w-5 h-5" />
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ConsumerChat;
