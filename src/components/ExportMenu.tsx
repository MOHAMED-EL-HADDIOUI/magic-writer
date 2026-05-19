import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { Download, FileText, FileJson, FileCode, FileType, ChevronDown, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ExportMenuProps {
  content: string;
  title: string;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function stripHtml(html: string): string {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

async function generatePDF(title: string, text: string): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = 7;
  let y = margin;
  
  doc.setFontSize(18);
  doc.text(title, margin, y);
  y += 15;
  
  doc.setFontSize(11);
  const lines = doc.splitTextToSize(text, maxWidth);
  
  for (const line of lines) {
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += lineHeight;
  }
  
  doc.save(`${title.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'document'}.pdf`);
}

export function ExportMenu({ content, title }: ExportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setHighlightedIndex(-1);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const optionsCount = exportOptions.length;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setHighlightedIndex(prev => (prev + 1) % optionsCount);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setHighlightedIndex(prev => (prev - 1 + optionsCount) % optionsCount);
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          if (highlightedIndex >= 0) {
            exportOptions[highlightedIndex].action();
            setIsOpen(false);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setIsOpen(false);
          menuButtonRef.current?.focus();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, highlightedIndex]);

  const plainText = stripHtml(content);
  const sanitizedTitle = title.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'document';

  const exportOptions = [
    {
      label: 'Text (.txt)',
      icon: FileText,
      action: () => {
        setIsExporting('txt');
        downloadFile(plainText, `${sanitizedTitle}.txt`, 'text/plain');
        setTimeout(() => setIsExporting(null), 500);
      }
    },
    {
      label: 'Markdown (.md)',
      icon: FileCode,
      action: () => {
        setIsExporting('md');
        const md = plainText.split('\n\n').map(p => p.trim()).filter(p => p).join('\n\n');
        downloadFile(md, `${sanitizedTitle}.md`, 'text/markdown');
        setTimeout(() => setIsExporting(null), 500);
      }
    },
    {
      label: 'JSON',
      icon: FileJson,
      action: () => {
        setIsExporting('json');
        const json = JSON.stringify({ title, content: plainText, exportedAt: new Date().toISOString() }, null, 2);
        downloadFile(json, `${sanitizedTitle}.json`, 'application/json');
        setTimeout(() => setIsExporting(null), 500);
      }
    },
    {
      label: 'HTML',
      icon: FileCode,
      action: () => {
        setIsExporting('html');
        const html = `<!DOCTYPE html>
<html>
<head><title>${title}</title></head>
<body><pre>${plainText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></body>
</html>`;
        downloadFile(html, `${sanitizedTitle}.html`, 'text/html');
        setTimeout(() => setIsExporting(null), 500);
      }
    },
    {
      label: 'PDF',
      icon: FileType,
      action: async () => {
        setIsExporting('pdf');
        try {
          await generatePDF(title, plainText);
        } catch (error) {
          console.error('PDF export failed:', error);
        }
        setTimeout(() => setIsExporting(null), 500);
      }
    }
  ];

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={menuButtonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors disabled:opacity-50"
        title="Export document"
        aria-label="Export document"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        disabled={isExporting !== null}
      >
        {isExporting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        <span className="hidden sm:inline">{isExporting ? 'Exporting...' : 'Export'}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute right-0 mt-2 w-52 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-50"
            role="menu"
            aria-label="Export options"
          >
          {exportOptions.map((option, index) => (
              <button
                key={index}
                onClick={() => {
                  option.action();
                  setIsOpen(false);
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
                className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                  index === highlightedIndex
                    ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
                role="menuitem"
              >
                <option.icon className="w-4 h-4" />
                {option.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
