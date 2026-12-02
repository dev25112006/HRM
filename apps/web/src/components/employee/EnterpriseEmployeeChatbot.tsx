'use client';

import { useState } from 'react';
import { Bot, Loader2, Minus, Send, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { useAuth } from '@/lib/use-auth';

type ChatMessage = { id: number; role: 'assistant' | 'user'; content: string; timestamp: string; source?: string };
type PendingAction = { type: string; summary: Record<string, string>; confirmationToken: string; question: string };

async function apiError(response: Response): Promise<Error> {
  const fallback = 'I could not send that message. Please try again.';
  try {
    const body = await response.json() as { code?: unknown; message?: unknown };
    const message = Array.isArray(body.message) ? body.message.join(', ') : typeof body.message === 'string' ? body.message : '';
    if (response.status === 503 || body.code === 'AI_PROVIDER_NOT_CONFIGURED') return new Error('AI assistance is currently unavailable because no AI provider is configured for this workspace. Please contact your administrator.');
    if (response.status === 403) return new Error(message || 'Your account is not currently authorized to use the Enterprise employee assistant.');
    return new Error(message || fallback);
  } catch {
    if (response.status === 503) return new Error('AI assistance is currently unavailable because no AI provider is configured for this workspace. Please contact your administrator.');
    if (response.status === 403) return new Error('Your account is not currently authorized to use the Enterprise employee assistant.');
    return new Error(fallback);
  }
}

export function EnterpriseEmployeeChatbot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false); const [minimized, setMinimized] = useState(false); const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [lastQuestion, setLastQuestion] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 0, role: 'assistant', content: "Hi! I'm your PeoplePilot Assistant. Ask me about attendance, leave, payroll, assets, training, helpdesk or HR policies.", timestamp: new Date().toISOString() }]);

  const submit = async (question: string, confirmed = false, confirmationToken?: string) => {
    if (!question || loading) return;
    setInput(''); setError(''); setLoading(true); setLastQuestion(question);
    if (!confirmed) setMessages((current) => [...current, { id: Date.now(), role: 'user', content: question, timestamp: new Date().toISOString() }]);
    try {
      const response = await apiFetch('/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, confirmed, confirmationToken }) });
      if (!response.ok) throw await apiError(response);
      const body = await response.json() as { answer?: string; retrievedAt?: string; source?: string; action?: PendingAction };
      if (typeof body.answer !== 'string' || !body.answer.trim()) throw new Error('The assistant returned an empty response. Please try again.');
      setMessages((current) => [...current, { id: Date.now() + 1, role: 'assistant', content: body.answer!, timestamp: body.retrievedAt ?? new Date().toISOString(), source: body.source }]);
      setPendingAction(body.action ? { ...body.action, question } : null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The assistant is temporarily unavailable.'); }
    finally { setLoading(false); }
  };

  const send = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); await submit(input.trim()); };
  const suggestions = user?.role === 'employee'
    ? ['My attendance today', 'My remaining leaves', 'Latest payslip', 'My training', 'My open tickets', 'My assigned assets']
    : ['Employee headcount', 'Attendance summary', 'Training status', 'Asset inventory', 'Helpdesk summary', 'HR policies'];

  return <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
    {!open ? <button type="button" aria-label="Open Enterprise employee assistant" onClick={() => { setOpen(true); setMinimized(false); }} className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-700 text-white shadow-xl transition hover:scale-105 hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 motion-safe:animate-pulse"><Bot className="h-6 w-6" /><span className="sr-only">Ask PeoplePilot</span></button> :
      <section aria-label="PeoplePilot assistant" className="flex w-[calc(100vw-1.5rem)] max-w-[370px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:w-[360px]">
        <header className="flex items-center gap-2 bg-blue-800 px-3 py-2.5 text-white"><span className="grid h-8 w-8 place-items-center rounded-full bg-white/15"><Bot className="h-4 w-4" /></span><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">PeoplePilot Assistant</h2><p className="text-[11px] text-blue-100">Authorized Enterprise workspace support</p></div><button type="button" onClick={() => setMinimized((value) => !value)} aria-label={minimized ? 'Expand assistant' : 'Minimize assistant'} className="rounded-lg p-1.5 hover:bg-white/15"><Minus className="h-3.5 w-3.5" /></button><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded-lg p-1.5 hover:bg-white/15"><X className="h-3.5 w-3.5" /></button></header>
        {!minimized && <>
          <div className="flex max-h-[min(75vh,34rem)] min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/30 p-3" aria-live="polite">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">{suggestions.map((suggestion) => <button key={suggestion} type="button" disabled={loading} onClick={() => void submit(suggestion)} className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] hover:bg-muted">{suggestion.replace('My ', '')}</button>)}</div>
            {messages.map((message) => <div key={message.id} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${message.role === 'user' ? 'ml-auto rounded-br-sm bg-blue-700 text-white' : 'mr-auto rounded-bl-sm border border-border bg-card text-foreground'}`}><p>{message.content}</p><time className="mt-1 block text-[10px] opacity-60" dateTime={message.timestamp}>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{message.source ? ` · Live ${message.source} data` : ''}</time></div>)}
            {pendingAction && <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100"><p className="font-semibold">Confirmation required</p><p className="mt-1">Submit this {pendingAction.type === 'ticket' ? 'helpdesk ticket' : pendingAction.type === 'leave' ? 'leave application' : 'asset return request'}?</p><p className="mt-1 truncate">{pendingAction.summary.description ?? pendingAction.summary.subject ?? `${pendingAction.summary.startDate} to ${pendingAction.summary.endDate}`}</p><div className="mt-2 flex gap-2"><button type="button" disabled={loading} onClick={() => void submit(pendingAction.question, true, pendingAction.confirmationToken)} className="rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white">Confirm and submit</button><button type="button" disabled={loading} onClick={() => setPendingAction(null)} className="rounded-lg border border-blue-300 px-3 py-1.5">Cancel</button></div></div>}
            {loading && <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Checking your workspace...</p>}
          </div>
          {error && <div className="px-3 pt-2 text-[11px] text-red-700 dark:text-red-300"><p role="alert">{error}</p>{lastQuestion && <button type="button" onClick={() => void submit(lastQuestion)} className="mt-1 font-semibold underline">Retry</button>}</div>}
          <form onSubmit={send} className="flex items-end gap-2 border-t border-border p-3"><label className="sr-only" htmlFor="employee-assistant-message">Ask a question</label><textarea id="employee-assistant-message" rows={1} maxLength={1200} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Ask about your HR workspace..." className="max-h-24 min-h-10 flex-1 resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" /><button type="submit" disabled={loading || !input.trim()} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-700 text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><Send className="h-4 w-4" /></button></form>
          <p className="px-3 pb-2.5 text-[9px] leading-3 text-muted-foreground">Live answers use your authorized HR records. Never share passwords or sensitive identifiers.</p>
        </>}
      </section>}
  </div>;
}
