import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import { Suggestion, getSuggestions, rewriteText, continueWriting, deepAnalyze, checkGrammar } from '../services/ai';
import { getBillingEntitlements } from '../services/billing';
import { FloatingToolbar } from './FloatingToolbar';
import { Sparkles, Check, X, Loader2, PenLine, BrainCircuit, Info, SpellCheck, Undo, Redo } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import DOMPurify from 'dompurify';

const EDITOR_SANITIZE_CONFIG = {
  ALLOWED_TAGS: ['br', 'p', 'strong', 'em', 'u', 'ul', 'ol', 'li'], // Removed 'div' to reduce attack surface
  ALLOWED_ATTR: [],
  KEEP_CONTENT: true,
  FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'link', 'meta', 'base'],
  FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
  ALLOW_DATA_ATTR: false,
  ALLOW_UNKNOWN_PROTOCOLS: false,
  SAFE_FOR_TEMPLATES: true,
};

function sanitizeEditorHtml(html: string): string {
  return DOMPurify.sanitize(html, EDITOR_SANITIZE_CONFIG);
}

function sanitizePlainEditorText(text: string): string {
  return DOMPurify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [], KEEP_CONTENT: true });
}

export const Editor = memo(function Editor({ initialText = '', onTextChange, onSave }: { initialText?: string, onTextChange?: (text: string) => void, onSave?: () => void }) {
  const [text, setText] = useState(() => sanitizeEditorHtml(initialText));
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const [isDeepAnalyzing, setIsDeepAnalyzing] = useState(false);
  const [isGrammarChecking, setIsGrammarChecking] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [canUseDeepAnalyze, setCanUseDeepAnalyze] = useState(false);
  const [isEntitlementsLoading, setIsEntitlementsLoading] = useState(true);
  const editorRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ text: string; rect: DOMRect | null }>({ text: '', rect: null });
  
  const historyRef = useRef<string[]>([sanitizeEditorHtml(initialText)]);
  const historyIndexRef = useRef(0);

  useEffect(() => {
    const safeInitialText = sanitizeEditorHtml(initialText);
    setText(safeInitialText);
    setSuggestions([]);
    setAnalysisResult(null);
    setSelection({ text: '', rect: null });
    historyRef.current = [safeInitialText];
    historyIndexRef.current = 0;

    if (editorRef.current && editorRef.current.innerHTML !== safeInitialText) {
      editorRef.current.innerHTML = safeInitialText;
    }
  }, [initialText]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setIsEntitlementsLoading(true);
      try {
        const entitlements = await getBillingEntitlements();
        if (!cancelled) {
          setCanUseDeepAnalyze(entitlements.canUseProFeatures);
        }
      } catch {
        if (!cancelled) {
          setCanUseDeepAnalyze(false);
        }
      } finally {
        if (!cancelled) {
          setIsEntitlementsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounce suggestions
  useEffect(() => {
    const autoSuggest = localStorage.getItem('magic-writer-autosuggest') !== 'false';
    if (!autoSuggest) {
      setIsAnalyzing(false);
      return;
    }
    if (text.length <= 50) {
      setIsAnalyzing(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        setIsAnalyzing(true);
        try {
          const tone = localStorage.getItem('magic-writer-tone') || 'Professional';
          const sugs = await getSuggestions(text, tone);
          if (!cancelled) {
            setSuggestions(sugs);
          }
        } finally {
          if (!cancelled) {
            setIsAnalyzing(false);
          }
        }
      })();
    }, 3000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    const sanitizedText = sanitizeEditorHtml(e.currentTarget.innerHTML);

    if (sanitizedText !== e.currentTarget.innerHTML) {
      e.currentTarget.innerHTML = sanitizedText;
    }

    setText(sanitizedText);
    onTextChange?.(sanitizedText);
    onSave?.();
    pushHistory(sanitizedText);
  };

  const pushHistory = useCallback((newText: string) => {
    const safeText = sanitizeEditorHtml(newText);
    const newHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
    newHistory.push(safeText);
    if (newHistory.length > 50) newHistory.shift();
    historyRef.current = newHistory;
    historyIndexRef.current = newHistory.length - 1;
  }, []);

  const undo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current--;
      const prevText = historyRef.current[historyIndexRef.current];
      if (editorRef.current) {
        editorRef.current.innerHTML = prevText;
      }
      setText(prevText);
      onTextChange?.(prevText);
    }
  }, [onTextChange]);

  const redo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current++;
      const nextText = historyRef.current[historyIndexRef.current];
      if (editorRef.current) {
        editorRef.current.innerHTML = nextText;
      }
      setText(nextText);
      onTextChange?.(nextText);
    }
  }, [onTextChange]);

  const canUndo = historyIndexRef.current > 0;
  const canRedo = historyIndexRef.current < historyRef.current.length - 1;

  const handleSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelection({ text: sel.toString(), rect });
    } else {
      setSelection({ text: '', rect: null });
    }
  };

  const acceptSuggestion = (sug: Suggestion) => {
    if (!editorRef.current) return;
    
    const currentHtml = editorRef.current.innerHTML;
    const newHtml = sanitizeEditorHtml(currentHtml.replace(sug.originalText, sug.suggestedText));
    
    editorRef.current.innerHTML = newHtml;
    setText(newHtml);
    onTextChange?.(newHtml);
    setSuggestions(suggestions.filter(s => s.id !== sug.id));
  };

  const rejectSuggestion = (id: string) => {
    setSuggestions(suggestions.filter(s => s.id !== id));
  };

  const handleRewrite = async (instruction: string) => {
    if (!selection.text || !editorRef.current) return;
    
    const tone = localStorage.getItem('magic-writer-tone') || 'Professional';
    const newText = await rewriteText(selection.text, instruction, text, tone);
    
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(newText));
      
      const updatedHtml = editorRef.current.innerHTML;
      setText(updatedHtml);
      onTextChange?.(updatedHtml);
      setSelection({ text: '', rect: null });
    }
  };

  const handleContinueWriting = async () => {
    if (!editorRef.current || !text.trim()) return;
    setIsContinuing(true);
    try {
      const tone = localStorage.getItem('magic-writer-tone') || 'Professional';
      const continuation = await continueWriting(text, tone);
      if (continuation) {
        const safeContinuation = sanitizePlainEditorText(continuation).replace(/\n/g, '<br>');
        const newHtml = sanitizeEditorHtml(
          text + (text.endsWith('<br>') || text.endsWith('</div>') ? '' : '<br><br>') + safeContinuation,
        );
        editorRef.current.innerHTML = newHtml;
        setText(newHtml);
        onTextChange?.(newHtml);
        
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.scrollTop = editorRef.current.scrollHeight;
          }
        }, 100);
      }
    } finally {
      setIsContinuing(false);
    }
  };

  const handleDeepAnalyze = async () => {
    if (!text.trim()) return;
    if (!canUseDeepAnalyze) {
      setAnalysisResult('Deep Analyze requires an active Pro or Team plan. Upgrade in Pricing and sign in with the billing account.');
      return;
    }
    setIsDeepAnalyzing(true);
    setAnalysisResult(null);
    try {
      const result = await deepAnalyze(text, "Analyze the overall structure, tone, and arguments of this document. Provide a detailed critique and suggestions for major improvements. Focus on the big picture.");
      setAnalysisResult(result);
    } catch (error) {
      console.error("Deep analysis failed", error);
      setAnalysisResult(error instanceof Error ? error.message : "Failed to perform deep analysis.");
    } finally {
      setIsDeepAnalyzing(false);
    }
  };

  const handleGrammarCheck = async () => {
    if (!text.trim()) return;
    setIsGrammarChecking(true);
    try {
      const grammarSuggestions = await checkGrammar(text);
      setSuggestions(grammarSuggestions);
    } catch (error) {
      console.error("Grammar check failed", error);
    } finally {
      setIsGrammarChecking(false);
    }
  };

  const applyFormat = (command: string, value?: string) => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (range.collapsed) return;

    let wrapper: HTMLElement | null = null;

    switch (command) {
      case 'bold':
        wrapper = document.createElement('strong');
        break;
      case 'italic':
        wrapper = document.createElement('em');
        break;
      case 'underline':
        wrapper = document.createElement('u');
        break;
      default:
        return;
    }

    if (wrapper) {
      wrapper.appendChild(range.extractContents());
      range.insertNode(wrapper);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 'b':
          e.preventDefault();
          applyFormat('bold');
          break;
        case 'i':
          e.preventDefault();
          applyFormat('italic');
          break;
        case 'u':
          e.preventDefault();
          applyFormat('underline');
          break;
        case 'z':
          e.preventDefault();
          if (e.shiftKey) {
            redo();
          } else {
            undo();
          }
          break;
        case 'y':
          e.preventDefault();
          redo();
          break;
      }
    }
  };

  return (
    <div className="flex w-full max-w-6xl mx-auto h-auto lg:h-[calc(100vh-100px)] gap-6 lg:gap-8 flex-col lg:flex-row">
      {/* Main Editor Area */}
      <div className="flex-1 relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col min-h-[60vh] lg:min-h-0">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center text-sm text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1" role="group" aria-label="Undo/Redo">
              <button
                onClick={undo}
                disabled={!canUndo}
                className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo className="w-4 h-4" />
              </button>
              <button
                onClick={redo}
                disabled={!canRedo}
                className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo className="w-4 h-4" />
              </button>
            </div>
            <div className="w-px h-4 bg-gray-200 dark:bg-gray-700" aria-hidden="true" />
            {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
            {isAnalyzing ? 'AI is analyzing...' : 'AI is ready'}
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={handleGrammarCheck}
              disabled={isGrammarChecking || !text.trim()}
              className="flex items-center gap-1.5 text-xs font-medium bg-green-50 dark:bg-green-900/30 hover:bg-green-100 dark:hover:bg-green-900/50 text-green-700 dark:text-green-400 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              title="Check grammar and spelling"
              aria-label="Check grammar and spelling"
            >
              {isGrammarChecking ? <Loader2 className="w-3 h-3 animate-spin" /> : <SpellCheck className="w-3 h-3" />}
              Check Grammar
            </button>
            <div aria-live="polite" aria-atomic="true">
              {text.split(/\s+/).filter(w => w.length > 0).length} words
            </div>
          </div>
        </div>
        
        <div className="relative flex-1 overflow-y-auto p-8 lg:p-12">
          {/* Editor Layer */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onMouseUp={handleSelection}
            onKeyUp={handleSelection}
            onKeyDown={handleKeyDown}
            className="relative z-10 w-full min-h-full whitespace-pre-wrap font-serif text-xl leading-loose text-gray-800 dark:text-gray-100 bg-transparent caret-blue-500 pb-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:rounded-md"
            role="textbox"
            aria-multiline="true"
            aria-label="Document editor"
            dangerouslySetInnerHTML={{ __html: sanitizeEditorHtml(initialText) }}
          />
          
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20">
            <button
              onClick={handleContinueWriting}
              disabled={isContinuing || !text.trim()}
              className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 shadow-sm hover:shadow hover:border-gray-300 dark:hover:border-gray-500 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-full text-sm font-medium transition-[box-shadow,border-color,opacity] disabled:opacity-50"
            >
              {isContinuing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  Writing...
                </>
              ) : (
                <>
                  <PenLine className="w-4 h-4 text-blue-500" />
                  Continue Writing
                </>
              )}
            </button>
          </div>
        </div>

        {/* Floating Toolbar */}
        <AnimatePresence>
          {selection.rect && (
            <FloatingToolbar
              rect={selection.rect}
              selectedText={selection.text}
              onRewrite={handleRewrite}
              onClose={() => setSelection({ text: '', rect: null })}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Suggestions Sidebar */}
      <div className="w-full lg:w-80 flex flex-col gap-4 overflow-y-auto pb-8">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-500" />
            AI Suggestions
          </h3>
          <button
            onClick={handleDeepAnalyze}
            disabled={isDeepAnalyzing || !text.trim() || isEntitlementsLoading}
            className="flex items-center gap-1.5 text-xs font-medium bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-400 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            title={canUseDeepAnalyze ? 'Perform deep analysis of the entire document' : 'Deep Analyze is available on Pro and Team plans'}
          >
            {isDeepAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <BrainCircuit className="w-3 h-3" />}
            Deep Analyze
          </button>
        </div>
        
        <AnimatePresence>
          {analysisResult && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-xl shadow-sm border border-purple-200 dark:border-purple-800 relative"
            >
              <button 
                onClick={() => setAnalysisResult(null)}
                className="absolute top-2 right-2 text-purple-400 hover:text-purple-600 dark:hover:text-purple-300"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="text-xs font-semibold text-purple-700 dark:text-purple-400 mb-2 uppercase tracking-wider flex items-center gap-1">
                <BrainCircuit className="w-3 h-3" /> Deep Analysis
              </div>
              <div className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed">
                {analysisResult}
              </div>
            </motion.div>
          )}

          {suggestions.length === 0 && !isAnalyzing && !analysisResult && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-gray-500 dark:text-gray-400 italic p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-700"
            >
              Keep writing. AI will proactively suggest improvements here.
            </motion.div>
          )}
          
          {suggestions.map((sug) => (
            <motion.div
              key={sug.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-blue-100 dark:border-blue-900 hover:border-blue-300 dark:hover:border-blue-700 transition-colors group relative"
            >
              <div className="flex justify-between items-start mb-2">
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Suggestion</div>
                <div className="relative group/tooltip cursor-help">
                  <Info className="w-4 h-4 text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 transition-colors" />
                  <div className="absolute right-0 top-full mt-2 w-56 p-3 text-xs text-white bg-gray-800 dark:bg-gray-700 rounded-lg shadow-xl opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-[opacity,visibility] z-50">
                    <div className="font-semibold mb-1 text-gray-300 dark:text-gray-200">Why this change?</div>
                    <div className="leading-relaxed">{sug.reason}</div>
                    <div className="absolute -top-1 right-1.5 w-2 h-2 bg-gray-800 dark:bg-gray-700 transform rotate-45"></div>
                  </div>
                </div>
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-3 line-through decoration-red-300">{sug.originalText}</div>
              <div className="text-sm text-gray-900 dark:text-gray-100 font-medium mb-4">{sug.suggestedText}</div>
              
              <div className="flex gap-2">
                <button
                  onClick={() => acceptSuggestion(sug)}
                  className="flex-1 flex items-center justify-center gap-1 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-400 py-1.5 rounded-lg text-sm font-medium transition-colors"
                >
                  <Check className="w-4 h-4" /> Accept
                </button>
                <button
                  onClick={() => rejectSuggestion(sug.id)}
                  className="flex-1 flex items-center justify-center gap-1 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 py-1.5 rounded-lg text-sm font-medium transition-colors"
                >
                  <X className="w-4 h-4" /> Dismiss
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
});
