import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Mail, BookOpen, Sparkles, Heart, Search } from 'lucide-react';
import { Template, templates } from '../data/templates';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { sanitizeSearchTerm } from '../lib/security';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (content: string) => void;
}

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  blog: FileText,
  business: Mail,
  academic: BookOpen,
  creative: Sparkles,
  personal: Heart,
};

const categories = [
  { id: 'all', label: 'All' },
  { id: 'blog', label: 'Blog' },
  { id: 'business', label: 'Business' },
  { id: 'academic', label: 'Academic' },
  { id: 'creative', label: 'Creative' },
  { id: 'personal', label: 'Personal' },
];

export function TemplatesModal({ isOpen, onClose, onSelect }: TemplatesModalProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = 'templates-modal-title';
  const searchInputId = 'templates-search-input';

  useDialogA11y({
    isOpen,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    onClose,
  });

  const filteredTemplates = templates.filter(t => {
    const matchesSearch = !search || 
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === 'all' || t.category === category;
    return matchesSearch && matchesCategory;
  });

  const handleSelect = (template: Template) => {
    onSelect(template.content);
    onClose();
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
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl max-h-[80vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 id={titleId} className="text-lg font-semibold text-gray-900 dark:text-white">
                  Choose a Template
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <label htmlFor={searchInputId} className="sr-only">
                  Search templates
                </label>
                <input
                  ref={inputRef}
                  id={searchInputId}
                  name="search_templates"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(sanitizeSearchTerm(e.target.value))}
                  placeholder="Search templates..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-gray-700 border-transparent focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-900 rounded-lg text-sm focus-visible:outline-none"
                  autoComplete="off"
                />
              </div>

              <div className="flex gap-2 mt-4 overflow-x-auto pb-1">
                {categories.map(cat => (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                      category === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 overflow-y-auto max-h-[50vh]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredTemplates.map(template => {
                  const Icon = categoryIcons[template.category] || FileText;
                  return (
                    <button
                      type="button"
                      key={template.id}
                      onClick={() => handleSelect(template)}
                      className="flex items-start gap-3 p-4 text-left bg-gray-50 dark:bg-gray-700/50 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-xl transition-colors group"
                    >
                      <div className="w-10 h-10 bg-white dark:bg-gray-800 rounded-lg flex items-center justify-center shrink-0 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 transition-colors">
                        <Icon className="w-5 h-5 text-gray-500 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                      </div>
                      <div>
                        <h3 className="font-medium text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                          {template.name}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                          {template.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              
              {filteredTemplates.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-gray-500">No templates found</p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
