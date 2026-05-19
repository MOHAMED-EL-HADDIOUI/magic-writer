import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Loader2, Bot, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { chatWithAssistant } from '../services/ai';
import { sanitizeRequiredUserText, sanitizeUserText } from '../lib/security';

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface AssistantProps {
  documentText: string;
}

const MAX_CHAT_INPUT_LENGTH = 2000;
const MAX_CHAT_HISTORY = 10;
const MAX_CHAT_MESSAGE_LENGTH = 2000;
const MAX_CHAT_DOCUMENT_LENGTH = 20000;

export function Assistant({ documentText }: AssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useDialogA11y({
    isOpen,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    onClose: () => setIsOpen(false),
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeInput = sanitizeRequiredUserText(input, MAX_CHAT_INPUT_LENGTH);
    if (!safeInput || isTyping) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: safeInput };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const history = [...messages, userMsg]
        .slice(-MAX_CHAT_HISTORY)
        .map((m) => ({
          role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
          text: sanitizeRequiredUserText(m.text, MAX_CHAT_MESSAGE_LENGTH),
        }))
        .filter((m) => m.text.length > 0);

      const aiResponseText = await chatWithAssistant({
        message: safeInput,
        documentText: sanitizeUserText(documentText, MAX_CHAT_DOCUMENT_LENGTH),
        history,
      });
      
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: sanitizeRequiredUserText(aiResponseText, MAX_CHAT_MESSAGE_LENGTH) || 'Sorry, I could not generate a response.',
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error('Assistant error:', error);
      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), role: 'model', text: 'Sorry, an error occurred. Please try again.' },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 p-4 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-[transform,background-color] z-50 ${isOpen ? 'scale-0' : 'scale-100'}`}
        aria-label="Open AI Assistant"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls="assistant-dialog"
        tabIndex={isOpen ? -1 : 0}
        aria-hidden={isOpen}
      >
        <MessageSquare className="w-6 h-6" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="assistant-dialog"
            ref={dialogRef}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-4 right-2 sm:bottom-6 sm:right-6 w-[calc(100vw-1rem)] max-w-sm sm:w-96 h-[min(72vh,500px)] sm:h-[500px] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col z-50 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assistant-title"
            tabIndex={-1}
          >
            <div id="assistant-title" className="p-4 bg-blue-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2 font-medium">
                <Bot className="w-5 h-5" />
                AI Assistant
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white transition-colors"
                aria-label="Close AI Assistant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900"
              role="log"
              aria-live="polite"
              aria-atomic="false"
            >
              {messages.length === 0 && (
                <div className="text-center text-sm text-gray-500 dark:text-gray-400 mt-10">
                  Hi! I&apos;m your AI writing assistant. Ask me anything about your document or for ideas!
                </div>
              )}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      msg.role === 'user' ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400' : 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400'
                    }`}
                    aria-hidden="true"
                  >
                    {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div
                    className={`px-4 py-2 rounded-2xl max-w-[75%] text-sm ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-100 dark:border-gray-700 rounded-tl-none shadow-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0" aria-hidden="true">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="px-4 py-3 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-tl-none shadow-sm flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-gray-400 dark:text-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 bg-gray-400 dark:text-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 bg-gray-400 dark:text-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
              <div className="relative">
                <label htmlFor="assistant-message" className="sr-only">
                  Message input
                </label>
                <input
                  ref={inputRef}
                  id="assistant-message"
                  name="assistant_message"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(sanitizeUserText(e.target.value, MAX_CHAT_INPUT_LENGTH))}
                  placeholder="Ask the assistant..."
                  className="w-full pl-4 pr-12 py-3 bg-gray-100 dark:bg-gray-700 border-transparent focus:bg-white dark:focus:bg-gray-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-800 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-[background-color,border-color,box-shadow,color] focus-visible:outline-none"
                  aria-label="Message input"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
