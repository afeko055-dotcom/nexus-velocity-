import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

interface CoachAssistantProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  activeSport: string;
  username: string | null;
  hideLauncher?: boolean;
}

const QUICK_REPLIES = [
  "I'm a beginner",
  "I'm experienced",
  'Football controls & clock',
  'Tennis serve rules',
  'Which game should I try?',
];

export function CoachAssistant({ open, onToggle, activeSport, username, hideLauncher }: CoachAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hey${username ? ` ${username}` : ''}! I'm Coach Nova, your AI sports assistant. Are you experienced with sports games, or is this your first time playing? Ask me about rules, controls, or which game to try!`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: clean };
    const nextHistory = [...messages.filter((m) => !m.isError), userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          activeSport,
          username: username ?? '',
          history: nextHistory.slice(-8),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: data.error || 'Sorry, I could not reach the AI Coach right now. Please try again.',
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: data.reply!,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'Network error reaching Coach Nova. Please check your connection and try again.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <>
      {!hideLauncher && !open && (
        <button
          type="button"
          data-testid="coach-ai-btn"
          data-ui-control="true"
          onClick={() => onToggle(true)}
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border-2 border-sky-300 bg-sky-600 px-3.5 py-2 text-xs font-black text-white shadow-xl transition hover:bg-sky-500 active:scale-95 cursor-pointer"
        >
          <Bot className="h-4 w-4" />
          <span>Coach AI</span>
        </button>
      )}

      {open && (
        <div
          data-testid="coach-ai-panel"
          data-ui-control="true"
          className="fixed bottom-4 right-4 z-50 flex h-[430px] max-h-[82vh] w-[340px] max-w-[92vw] flex-col overflow-hidden rounded-xl border-2 border-sky-400/70 bg-slate-900 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-700 bg-sky-600 px-3 py-2 text-white">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-sky-600 shadow">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-black tracking-wide">Coach Nova</div>
                <div className="text-[10px] font-medium text-sky-100">AI Sports Assistant</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggle(false)}
              className="rounded-md bg-sky-700 p-1 text-white hover:bg-sky-800 cursor-pointer"
              aria-label="Close AI Coach"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto bg-slate-950 p-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-sky-500 font-medium text-slate-950'
                      : m.isError
                        ? 'border border-rose-500/40 bg-rose-950/60 text-rose-200'
                        : 'border border-slate-700 bg-slate-800 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-[11px] font-semibold text-sky-300">
                  Coach Nova is thinking...
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1 border-t border-slate-800 bg-slate-900 px-2.5 pt-2 pb-1">
            {QUICK_REPLIES.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5 border-t border-slate-800 bg-slate-900 p-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Coach Nova anything..."
              maxLength={400}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 text-slate-950 transition hover:bg-sky-400 disabled:opacity-40 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
