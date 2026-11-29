'use client';

import { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useLesson } from '@/context/LessonContext';
import { Inline, parseTutorReply } from './tutorFormat';

function InlineText({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'code' ? (
          <code key={i} className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[13px] text-brand-200">{p.text}</code>
        ) : p.kind === 'bold' ? (
          <strong key={i} className="font-semibold">{p.text}</strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

// The tutor answers in light Markdown; show it as paragraphs, lists and code, not raw symbols
function TutorReply({ text }: { text: string }) {
  return (
    <div className="space-y-2.5 leading-relaxed">
      {parseTutorReply(text).map((b, i) =>
        b.kind === 'code' ? (
          <pre key={i} className="overflow-x-auto rounded-md bg-black/40 p-3 font-mono text-[13px] leading-snug text-neutral-100"><code>{b.text}</code></pre>
        ) : b.kind === 'list' ? (
          (() => {
            const List = b.ordered ? 'ol' : 'ul';
            return (
              <List key={i} className={`space-y-1 pl-5 ${b.ordered ? 'list-decimal' : 'list-disc'}`}>
                {b.items.map((item, j) => <li key={j}><InlineText parts={item} /></li>)}
              </List>
            );
          })()
        ) : (
          <p key={i}><InlineText parts={b.parts} /></p>
        ),
      )}
    </div>
  );
}

export function AITutor() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [chat, setChat] = useState<{ role: 'user' | 'ai'; content: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { steps, completedSteps, lessonTitle, getTerminalOutput } = useLesson();

  const handleSend = async () => {
    if (!message.trim()) return;

    const userMsg = message;
    setMessage('');
    const newChat = [...chat, { role: 'user', content: userMsg } as const];
    setChat(newChat);
    setIsLoading(true);

    try {
      const currentTask = steps.find(s => !completedSteps.includes(s.id))?.title;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: userMsg,
          history: chat,
          context: {
            lessonTitle,
            currentTask: currentTask || 'Mission Complete',
            terminalOutput: getTerminalOutput(),
          }
        }),
      });
      const data = await res.json();
      setChat((prev) => [...prev, { role: 'ai', content: data.response || data.error || 'Sorry, I could not answer that.' }]);
    } catch (e) {
      setChat((prev) => [...prev, { role: 'ai', content: 'Sorry, I am having trouble connecting right now.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <div className="flex h-[560px] max-h-[80svh] w-[calc(100vw-3rem)] sm:w-[26rem] flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 md:w-96">
          <div className="flex items-center justify-between bg-brand-600 p-4 text-white">
            <div className="flex items-center gap-2">
              <Bot size={20} />
              <span className="font-bold">AI Tutor</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="rounded-full p-1 hover:bg-brand-700">
              <X size={18} />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-start gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 dark:bg-neutral-800">
                <Bot size={16} className="text-brand-600" />
              </div>
              <div className="rounded-lg bg-neutral-100 p-3 text-sm dark:bg-neutral-800">
                Hi! I’m your tutor. Stuck on a command, an error or an idea in this lesson? Ask me anything.
              </div>
            </div>

            {chat.map((msg, i) => (
              <div key={i} className={`flex items-start gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  msg.role === 'user' ? 'bg-brand-600 text-white' : 'bg-neutral-100 dark:bg-neutral-800'
                }`}>
                  {msg.role === 'user' ? <span className="text-[13px] font-bold">YOU</span> : <Bot size={16} className="text-brand-600" />}
                </div>
                <div className={`max-w-[85%] min-w-0 rounded-lg p-3 text-sm ${
                  msg.role === 'user' 
                    ? 'bg-brand-600 text-white' 
                    : 'bg-neutral-100 dark:bg-neutral-800'
                }`}>
                  {msg.role === 'user' ? msg.content : <TutorReply text={msg.content} />}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-neutral-400">
                <Sparkles size={14} className="animate-spin" />
                <span className="text-xs">Tutor is thinking...</span>
              </div>
            )}
          </div>

          <div className="border-t border-neutral-200 p-4 dark:border-neutral-800">
            <div className="flex gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask a question..."
                className="flex-1 rounded-full border border-neutral-200 px-4 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900"
              />
              <button 
                onClick={handleSend}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white transition-transform hover:scale-105 active:scale-95"
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-2 rounded-full bg-brand-600 p-4 font-bold text-white transition-all hover:bg-brand-700 hover:px-6 active:scale-95"
        >
          <Bot size={24} />
          <span className="hidden overflow-hidden text-sm transition-all group-hover:block">Ask Tutor</span>
        </button>
      )}
    </div>
  );
}
