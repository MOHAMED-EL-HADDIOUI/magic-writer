import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Wand2, Minimize2, Maximize2, Loader2, X, Bold, Italic, Underline, List } from 'lucide-react';
import { sanitizeRequiredUserText, sanitizeUserText } from '../lib/security';

interface FloatingToolbarProps {
  rect: DOMRect;
  selectedText: string;
  onRewrite: (instruction: string) => Promise<void>;
  onClose: () => void;
}

const MAX_INSTRUCTION_LENGTH = 500;

export function FloatingToolbar({ rect, selectedText: _selectedText, onRewrite, onClose }: FloatingToolbarProps) {
  const [instruction, setInstruction] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    // Calculate position relative to viewport
    // We want it slightly above the selection
    const top = rect.top - 60;
    const left = rect.left + (rect.width / 2) - 150; // Center it, assuming 300px width
    
    // Ensure it stays within viewport
    const safeTop = Math.max(10, top);
    const safeLeft = Math.max(10, Math.min(window.innerWidth - 310, left));
    
    setPosition({ top: safeTop, left: safeLeft });
  }, [rect]);

  const handleAction = async (actionInstruction: string) => {
    const safeInstruction = sanitizeRequiredUserText(actionInstruction, MAX_INSTRUCTION_LENGTH);
    if (!safeInstruction) {
      return;
    }

    setIsProcessing(true);
    try {
      await onRewrite(safeInstruction);
    } finally {
      setIsProcessing(false);
      onClose();
    }
  };

  const handleFormat = (command: string) => {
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
      case 'insertUnorderedList':
        const list = document.createElement('ul');
        const li = document.createElement('li');
        li.appendChild(range.extractContents());
        list.appendChild(li);
        range.insertNode(list);
        return;
      default:
        return;
    }

    if (wrapper) {
      wrapper.appendChild(range.extractContents());
      range.insertNode(wrapper);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      style={{ top: position.top, left: position.left }}
      className="fixed z-50 w-[300px] bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col"
    >
      <div className="p-2 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-900">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => handleFormat('bold')} aria-label="Bold" className="p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md transition-colors" title="Bold (Ctrl+B)">
            <span className="sr-only">Bold</span>
            <Bold className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => handleFormat('italic')} aria-label="Italic" className="p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md transition-colors" title="Italic (Ctrl+I)">
            <span className="sr-only">Italic</span>
            <Italic className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => handleFormat('underline')} aria-label="Underline" className="p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md transition-colors" title="Underline (Ctrl+U)">
            <span className="sr-only">Underline</span>
            <Underline className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1"></div>
          <button type="button" onClick={() => handleFormat('insertUnorderedList')} aria-label="Insert bullet list" className="p-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md transition-colors" title="Bullet List">
            <span className="sr-only">Bullet list</span>
            <List className="w-4 h-4" />
          </button>
        </div>
        <button type="button" onClick={onClose} aria-label="Close formatting toolbar" className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      
      <div className="p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
          <Sparkles className="w-3 h-3 text-blue-500" />
          AI Edit
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleAction("Improve the writing, make it more professional and clear.")}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Wand2 className="w-4 h-4" /> Improve
          </button>
          <button
            type="button"
            onClick={() => handleAction("Fix any grammar, spelling, or punctuation errors.")}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" /> Fix Grammar
          </button>
        </div>
        
        <div className="flex gap-2 mt-1">
          <button
            type="button"
            onClick={() => handleAction("Make this shorter and more concise.")}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Minimize2 className="w-4 h-4" /> Shorter
          </button>
          <button
            type="button"
            onClick={() => handleAction("Expand on this, make it longer and more detailed.")}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Maximize2 className="w-4 h-4" /> Longer
          </button>
        </div>

        <div className="flex gap-2 mt-1">
          <button
            type="button"
            onClick={() => handleAction("Change the tone to be more professional and formal.")}
            disabled={isProcessing}
            className="flex-1 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
          >
            Professional
          </button>
          <button
            type="button"
            onClick={() => handleAction("Change the tone to be more casual and friendly.")}
            disabled={isProcessing}
            className="flex-1 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
          >
            Casual
          </button>
          <button
            type="button"
            onClick={() => handleAction("Change the tone to be more enthusiastic and engaging.")}
            disabled={isProcessing}
            className="flex-1 bg-gray-50 dark:bg-gray-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-200 hover:text-blue-700 dark:hover:text-blue-400 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
          >
            Enthusiastic
          </button>
        </div>
        
        <div className="relative mt-1">
          <label htmlFor="custom-rewrite-instruction" className="sr-only">
            Custom rewrite instruction
          </label>
          <input
            id="custom-rewrite-instruction"
            name="custom_rewrite_instruction"
            type="text"
            value={instruction}
            onChange={(e) => setInstruction(sanitizeUserText(e.target.value, MAX_INSTRUCTION_LENGTH))}
            onKeyDown={(e) => {
              const safeInstruction = sanitizeRequiredUserText(instruction, MAX_INSTRUCTION_LENGTH);
              if (e.key === 'Enter' && safeInstruction) {
                handleAction(safeInstruction);
              }
            }}
            placeholder="Or type custom instruction..."
            disabled={isProcessing}
            className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg py-2 px-3 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
            autoComplete="off"
          />
          {isProcessing && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
