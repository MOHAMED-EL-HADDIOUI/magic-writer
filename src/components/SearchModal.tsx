import { useState, useEffect, useRef } from 'react';
import { Search, X, FileText, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Document, searchDocuments } from '../services/store';
import { useNavigate } from 'react-router-dom';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { sanitizeRouteId, sanitizeSearchTerm } from '../lib/security';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Document[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const titleId = 'search-modal-title';
  const inputId = 'search-documents-input';

  useDialogA11y({
    isOpen,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    onClose,
  });

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const search = async () => {
      const safeQuery = sanitizeSearchTerm(query);
      if (!safeQuery) {
        setResults([]);
        return;
      }
      
      setIsSearching(true);
      try {
        const docs = await searchDocuments(safeQuery);
        setResults(docs);
        setActiveIndex(docs.length > 0 ? 0 : -1);
      } catch (error) {
        console.error('Search failed:', error);
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(search, 300);
    return () => clearTimeout(debounce);
  }, [query]);

  const handleSelect = (doc: Document) => {
    const safeDocId = sanitizeRouteId(doc.id);
    if (!safeDocId) {
      return;
    }

    navigate(`/doc/${safeDocId}`);
    onClose();
    setQuery('');
    setResults([]);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }

    if (results.length === 0) {
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const selectedDoc = results[activeIndex >= 0 ? activeIndex : 0];
      if (selectedDoc) {
        handleSelect(selectedDoc);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50"
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 w-full max-w-xl bg-white dark:bg-gray-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 id={titleId} className="sr-only">
                Search documents
              </h2>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <label htmlFor={inputId} className="sr-only">
                  Search documents
                </label>
                <input
                  ref={inputRef}
                  id={inputId}
                  name="search_documents"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(sanitizeSearchTerm(e.target.value))}
                  onKeyDown={handleKeyDown}
                  placeholder="Search documents..."
                  className="w-full pl-10 pr-10 py-3 bg-gray-100 dark:bg-gray-700 border-transparent focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-900 rounded-xl text-base focus-visible:outline-none"
                  autoComplete="off"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full transition-colors"
                    aria-label="Clear search query"
                  >
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {results.length > 0 ? (
                <div className="p-2">
                  {results.map((doc, index) => (
                    <button
                      type="button"
                      key={doc.id}
                      onClick={() => handleSelect(doc)}
                      onMouseEnter={() => setActiveIndex(index)}
                      className={`w-full flex items-start gap-3 p-3 text-left rounded-xl transition-colors ${
                        index === activeIndex
                          ? 'bg-gray-100 dark:bg-gray-700'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 dark:text-white truncate">
                          {doc.title}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                          {doc.content.replace(/<[^>]*>/g, '').substring(0, 100)}
                        </p>
                        <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                          <Clock className="w-3 h-3" />
                          {new Date(doc.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : query ? (
                <div className="p-8 text-center">
                  <p className="text-gray-500">{isSearching ? 'Searching...' : 'No documents found'}</p>
                </div>
              ) : (
                <div className="p-8 text-center">
                  <p className="text-gray-500">Start typing to search</p>
                </div>
              )}
            </div>

            <div className="p-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Press <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-600 rounded">Esc</kbd> to close</span>
                <span>Press <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-600 rounded">Enter</kbd> to open selected</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function useSearch() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return { isOpen, setIsOpen };
}
