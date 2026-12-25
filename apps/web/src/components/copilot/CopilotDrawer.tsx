'use client';

import {
  AlertCircle,
  ExternalLink,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { useCopilot } from '@/context/CopilotContext';
import { isAiEnabled } from '@/lib/api-client';

const QUICK_PROMPTS = [
  'Summarize stalled deals',
  'Draft follow-up email',
  'Score my top leads',
];

export function CopilotDrawer() {
  const {
    isOpen,
    close,
    messages,
    isStreaming,
    error,
    sendMessage,
    cancel,
    setFeedback,
    clearHistory,
  } = useCopilot();
  const [input, setInput] = useState('');
  const aiEnabled = isAiEnabled();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  return (
    <aside
      aria-label="AI Sales Copilot"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">AI Sales Copilot</h2>
            <p className="text-xs text-slate-300">
              {aiEnabled ? 'Grounded in your CRM records' : 'Offline fallback mode'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={clearHistory}
            title="Reset conversation"
            aria-label="Reset conversation"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Close Copilot"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isStreaming}
            onClick={() => void sendMessage(prompt)}
            className="text-xs px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : msg.isError
                    ? 'bg-rose-50 border border-rose-200 text-rose-800'
                    : 'bg-slate-100 text-slate-800'
              }`}
            >
              {msg.content}
            </div>

            {/* Grounded Source Citations */}
            {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {msg.citations.map((c) => (
                  <Link
                    key={c.recordId}
                    href={c.href}
                    onClick={close}
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200"
                  >
                    <span>{c.title}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            )}

            {/* Feedback & Timestamp */}
            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
              <span>{msg.timestamp}</span>
              {msg.role === 'assistant' && msg.id !== 'msg-welcome' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Thumbs up"
                    onClick={() => setFeedback(msg.id, 'up')}
                    className={`p-1 rounded hover:bg-slate-100 ${
                      msg.feedback === 'up' ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Thumbs down"
                    onClick={() => setFeedback(msg.id, 'down')}
                    className={`p-1 rounded hover:bg-slate-100 ${
                      msg.feedback === 'down' ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {isStreaming && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
            <span>Synthesizing grounded response...</span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about deals, leads, or draft an email..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={cancel}
              aria-label="Cancel generation"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-2 text-sm font-medium"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white p-2.5"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
