import { memo, useCallback, useMemo } from 'react';

interface Suggestion {
  id: string;
  originalText: string;
  suggestedText: string;
  reason: string;
}

interface UseEditorReturn {
  wordCount: number;
  charCount: number;
  isEmpty: boolean;
  readingTime: number;
}

export function useEditor(text: string): UseEditorReturn {
  const wordCount = useMemo(() => {
    return text.replace(/<[^>]*>/g, '').split(/\s+/).filter(w => w.length > 0).length;
  }, [text]);

  const charCount = useMemo(() => {
    return text.replace(/<[^>]*>/g, '').length;
  }, [text]);

  const isEmpty = useMemo(() => {
    return text.replace(/<[^>]*>/g, '').trim().length === 0;
  }, [text]);

  const readingTime = useMemo(() => {
    const wordsPerMinute = 200;
    return Math.ceil(wordCount / wordsPerMinute);
  }, [wordCount]);

  return { wordCount, charCount, isEmpty, readingTime };
}

export function useDocumentStats(text: string) {
  return useEditor(text);
}

export const EditorStats = memo(function EditorStats({ 
  wordCount, 
  charCount, 
  readingTime 
}: { 
  wordCount: number; 
  charCount: number; 
  readingTime: number;
}) {
  return (
    <div className="flex items-center gap-4 text-sm text-gray-500">
      <span>{wordCount} words</span>
      <span className="hidden sm:inline">·</span>
      <span className="hidden sm:inline">{charCount} chars</span>
      <span className="hidden md:inline">·</span>
      <span className="hidden md:inline">{readingTime} min read</span>
    </div>
  );
});

export function useSelection() {
  const getSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return null;
    
    const text = sel.toString();
    if (!text.trim()) return null;
    
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    
    return { text, rect };
  }, []);

  return { getSelection };
}

export function useKeyboardShortcut(key: string, callback: () => void, deps: unknown[] = []) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key.toLowerCase() === key.toLowerCase() && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      callback();
    }
  }, [key, callback, ...deps]);

  return handleKeyDown;
}
