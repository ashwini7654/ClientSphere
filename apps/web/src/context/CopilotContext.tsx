'use client';

import React, { createContext, useContext, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { crmApi } from '@/lib/api-client';
import type { CopilotMessage } from '@/types/crm';

interface CopilotContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  messages: CopilotMessage[];
  isStreaming: boolean;
  error: string | null;
  sendMessage: (prompt: string) => Promise<void>;
  cancel: () => void;
  setFeedback: (messageId: string, feedback: 'up' | 'down') => void;
  clearHistory: () => void;
}

const CopilotContext = createContext<CopilotContextValue | undefined>(undefined);

const INITIAL_MESSAGES: CopilotMessage[] = [
  {
    id: 'msg-welcome',
    role: 'assistant',
    content:
      'Hello! I am the ClientSphere Sales Copilot. Ask me about stalled deals, lead priorities, or ask me to draft a grounded follow-up email.',
    timestamp: 'Just now',
    citations: [
      {
        recordType: 'opportunity',
        recordId: 'opp-101',
        title: 'Northstar Enterprise Renewal',
        href: '/pipeline',
      },
    ],
  },
];

export function CopilotProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>(INITIAL_MESSAGES);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimers = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const cancel = () => {
    stopTimers();
    setIsStreaming(false);
  };

  const sendMessage = async (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const assistantId = `ast-${Date.now()}`;
    setMessages((prev) => [...prev, userMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await crmApi.queryCopilot(
        trimmed,
        user?.role ?? 'Sales Representative',
        controller.signal,
      );

      if (controller.signal.aborted) return;

      const fullText = response.answer;
      const chunks = fullText.split(' ');
      let index = 0;

      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          citations: response.citations,
          feedback: null,
        },
      ]);

      await new Promise<void>((resolve) => {
        streamTimerRef.current = setInterval(() => {
          if (controller.signal.aborted) {
            stopTimers();
            resolve();
            return;
          }
          index = Math.min(index + 4, chunks.length);
          const partial = chunks.slice(0, index).join(' ');
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m)),
          );
          if (index >= chunks.length) {
            stopTimers();
            resolve();
          }
        }, 20);
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: 'assistant',
            content: 'Generation cancelled.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else {
        setError('Unable to reach the intelligence service. Core CRM workflows remain active.');
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: 'assistant',
            content: 'Copilot is temporarily unavailable. Please retry in a moment.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isError: true,
          },
        ]);
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const setFeedback = (messageId: string, feedback: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback } : m)),
    );
  };

  const clearHistory = () => {
    cancel();
    setError(null);
    setMessages(INITIAL_MESSAGES);
  };

  return (
    <CopilotContext.Provider
      value={{
        isOpen,
        open: () => setIsOpen(true),
        close: () => setIsOpen(false),
        toggle: () => setIsOpen((v) => !v),
        messages,
        isStreaming,
        error,
        sendMessage,
        cancel,
        setFeedback,
        clearHistory,
      }}
    >
      {children}
    </CopilotContext.Provider>
  );
}

export function useCopilot(): CopilotContextValue {
  const ctx = useContext(CopilotContext);
  if (!ctx) {
    throw new Error('useCopilot must be used within CopilotProvider');
  }
  return ctx;
}
