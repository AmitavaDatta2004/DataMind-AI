import React, { useState, useRef, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { Send, Bot, User, Loader2 } from 'lucide-react';

export default function ChatPanel() {
  const { state, dispatch } = useAppContext();
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messages = state.conversation.messages;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput('');
    
    dispatch({
      type: 'ADD_MESSAGE',
      payload: { role: 'user', content: userMessage }
    });

    setIsTyping(true);

    try {
      // Build context for the AI
      const contextStr = `
        Task: ${state.problem.taskType}
        Target: ${state.problem.targetColumn}
        Domain: ${state.problem.domain || 'general'}
        Winner: ${state.battleArena.winner?.name} (Score: ${state.battleArena.winner?.score})
        User Level: ${state.user.expertiseLevel}
        Previous Chat: ${JSON.stringify(messages.slice(-4))}
      `;

      const prompt = `
        You are DataMind AI, a helpful data science co-pilot specializing in the ${state.problem.domain || 'general'} domain.
        Context: ${contextStr}
        User says: "${userMessage}"
        
        Answer clearly and concisely, adapting your explanation and terminology to a ${state.user.expertiseLevel} level in the ${state.problem.domain || 'general'} industry.
      `;

      const response = await routeAITask('chat_response', prompt);
      
      dispatch({
        type: 'ADD_MESSAGE',
        payload: { role: 'ai', content: response }
      });
    } catch (e) {
      dispatch({
        type: 'ADD_MESSAGE',
        payload: { role: 'system', content: 'Connection to AI failed. Please check your API configuration.' }
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Suggested questions
  const suggestions = [
    "Explain this confusion matrix to my manager",
    "Which customers are most at risk?",
    "How can we improve this model further?"
  ];

  return (
    <div className="flex flex-col h-[600px] brutal-card bg-white">
      <div className="bg-accent p-4 border-b-4 border-black flex justify-between items-center z-10">
        <h3 className="text-xl font-black text-black uppercase flex items-center gap-2">
          <Bot className="w-6 h-6 text-black" strokeWidth={3} /> DataMind Assistant
        </h3>
        <span className="text-xs bg-white text-black font-bold uppercase px-2 py-1 brutal-border shadow-[2px_2px_0_0_#000]">Session Active</span>
      </div>

      <div className="flex-grow overflow-y-auto p-6 space-y-6 bg-gray-50">
        {messages.length === 0 && (
          <div className="text-center text-black font-bold mt-10">
            <Bot className="w-16 h-16 mx-auto mb-4 text-primary" strokeWidth={2} />
            <p className="text-xl uppercase">I'm familiar with your entire analysis session.</p>
            <p className="mt-2 text-gray-600">Ask me anything about your data, the models, or the results!</p>
            
            <div className="mt-8 flex flex-col items-center gap-3">
              {suggestions.map((s, i) => (
                <button 
                  key={i}
                  onClick={() => setInput(s)}
                  className="bg-white text-black font-bold border-2 border-black px-4 py-2 hover:bg-primary hover:shadow-[4px_4px_0_0_#000] transition-all w-max"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex gap-4 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-10 h-10 border-2 border-black flex items-center justify-center shrink-0 shadow-[2px_2px_0_0_#000] ${m.role === 'user' ? 'bg-primary text-black' : m.role === 'system' ? 'bg-red-500 text-black' : 'bg-secondary text-black'}`}>
              {m.role === 'user' ? <User className="w-6 h-6" strokeWidth={2} /> : <Bot className="w-6 h-6" strokeWidth={2} />}
            </div>
            <div className={`max-w-[80%] p-4 brutal-border shadow-[4px_4px_0_0_#000] ${m.role === 'user' ? 'bg-primary text-black font-bold' : m.role === 'system' ? 'bg-red-500 text-black font-bold' : 'bg-white text-black font-medium'}`}>
              <div className="text-md whitespace-pre-wrap">{m.content}</div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-4">
            <div className="w-10 h-10 border-2 border-black flex items-center justify-center shrink-0 bg-secondary shadow-[2px_2px_0_0_#000]">
              <Bot className="w-6 h-6 text-black" strokeWidth={2} />
            </div>
            <div className="bg-white p-4 brutal-border shadow-[4px_4px_0_0_#000] flex items-center gap-3 text-black font-bold uppercase">
              <Loader2 className="w-5 h-5 animate-spin text-primary" strokeWidth={3} /> Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-white border-t-4 border-black z-10">
        <div className="relative flex items-center gap-4">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your analysis..."
            className="flex-grow bg-white border-4 border-black p-4 text-md font-bold focus:outline-none shadow-[inset_4px_4px_0_0_rgba(0,0,0,0.05)] text-black resize-none h-[60px] overflow-hidden"
            rows={1}
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="p-4 bg-primary text-black border-4 border-black shadow-[4px_4px_0_0_#000] hover:translate-y-1 hover:shadow-none disabled:opacity-50 transition-all flex items-center justify-center h-[60px]"
          >
            <Send className="w-6 h-6" strokeWidth={3} />
          </button>
        </div>
      </div>
    </div>
  );
}
