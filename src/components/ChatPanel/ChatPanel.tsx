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
    <div className="flex flex-col h-[600px] bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
      <div className="bg-secondary/50 p-4 border-b border-border flex justify-between items-center">
        <h3 className="font-semibold flex items-center gap-2 text-foreground">
          <Bot className="w-5 h-5 text-primary" /> DataMind Assistant
        </h3>
        <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded">Session Active</span>
      </div>

      <div className="flex-grow overflow-y-auto p-6 space-y-6">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-10">
            <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>I'm familiar with your entire analysis session.</p>
            <p className="text-sm mt-1">Ask me anything about your data, the models, or the results!</p>
            
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {suggestions.map((s, i) => (
                <button 
                  key={i}
                  onClick={() => setInput(s)}
                  className="text-xs bg-secondary hover:bg-secondary/80 border border-border px-3 py-1.5 rounded-full transition-colors text-gray-300"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex gap-4 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-accent/20 text-accent' : m.role === 'system' ? 'bg-red-500/20 text-red-500' : 'bg-primary/20 text-primary'}`}>
              {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div className={`max-w-[80%] rounded-2xl p-4 ${m.role === 'user' ? 'bg-primary/20 text-foreground rounded-tr-sm' : m.role === 'system' ? 'bg-red-500/10 text-red-400 border border-red-500/30' : 'bg-secondary text-gray-200 rounded-tl-sm border border-border'}`}>
              <div className="text-sm whitespace-pre-wrap">{m.content}</div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-secondary rounded-2xl rounded-tl-sm p-4 border border-border flex items-center gap-2 text-gray-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-secondary/30 border-t border-border">
        <div className="relative flex items-center">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your analysis..."
            className="w-full bg-card border border-border rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:border-primary/50 text-foreground resize-none h-[48px] overflow-hidden leading-relaxed"
            rows={1}
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="absolute right-2 p-1.5 bg-primary hover:bg-primary/90 text-white rounded-lg disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
