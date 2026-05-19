import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, 
  Clock, 
  MoreVertical, 
  Trash2, 
  Copy, 
  Download,
  Share2,
  Star,
  StarOff,
  Check
} from 'lucide-react';
import { Document } from '../services/store';

interface DocumentCardProps {
  document: Document;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate?: () => void;
  onExport?: () => void;
  onShare?: () => void;
  onToggleFavorite?: () => void;
}

export function DocumentCard({
  document,
  isActive,
  onSelect,
  onDelete,
  onDuplicate,
  onExport,
  onShare,
  onToggleFavorite
}: DocumentCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [menuPosition, setMenuPosition] = useState<'left' | 'right'>('right');

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      return 'Today';
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  const getPreview = (content: string) => {
    const text = content.replace(/<[^>]*>/g, '').trim();
    return text.length > 60 ? text.substring(0, 60) + '...' : text || 'Empty document';
  };

  const handleMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    setMenuPosition(rect.left > viewportWidth - 200 ? 'left' : 'right');
    setShowMenu(!showMenu);
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      whileHover={{ x: 2 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setShowMenu(false);
      }}
      className={`relative group ${
        isActive 
          ? 'bg-blue-50 dark:bg-blue-900/20' 
          : 'hover:bg-gray-100 dark:hover:bg-gray-800'
      } rounded-xl transition-colors cursor-pointer`}
      onClick={onSelect}
    >
      <div className="p-3 flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
          isActive 
            ? 'bg-blue-600 text-white' 
            : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 group-hover:bg-gray-200 dark:group-hover:bg-gray-700'
        }`}>
          <FileText className="w-5 h-5" />
        </div>
        
        <div className="flex-1 min-w-0">
          <h4 className={`font-medium text-sm truncate ${
            isActive 
              ? 'text-blue-700 dark:text-blue-300' 
              : 'text-gray-900 dark:text-gray-100'
          }`}>
            {document.title || 'Untitled'}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
            {getPreview(document.content)}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <Clock className="w-3 h-3 text-gray-400" />
            <span className="text-xs text-gray-400">{formatDate(document.updatedAt)}</span>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={handleMenuClick}
            aria-label="Open document actions"
            className={`p-1.5 rounded-lg transition-[opacity,background-color] ${
              isHovered || showMenu 
                ? 'opacity-100 bg-gray-200 dark:bg-gray-700' 
                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            }`}
          >
            <MoreVertical className="w-4 h-4 text-gray-500" />
          </button>

          <AnimatePresence>
            {showMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                transition={{ duration: 0.1 }}
                className={`absolute ${
                  menuPosition === 'right' ? 'left-full' : 'right-full'
                } top-0 ${
                  menuPosition === 'right' ? 'ml-2' : 'mr-2'
                } w-48 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1 z-50`}
                onClick={(e) => e.stopPropagation()}
              >
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleFavorite();
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Star className="w-4 h-4" />
                    <span>Add to favorites</span>
                  </button>
                )}
                {onDuplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicate();
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Duplicate</span>
                  </button>
                )}
                {onExport && (
                  <button
                    type="button"
                    onClick={() => {
                      onExport();
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export</span>
                  </button>
                )}
                {onShare && (
                  <button
                    type="button"
                    onClick={() => {
                      onShare();
                      setShowMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </button>
                )}
                <div className="my-1 border-t border-gray-200 dark:border-gray-700" />
                <button
                  type="button"
                  onClick={() => {
                    onDelete();
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

interface DocumentListProps {
  documents: Document[];
  activeId?: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function DocumentList({ documents, activeId, onSelect, onDelete }: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center mb-4">
          <FileText className="w-8 h-8 text-gray-400" />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No documents yet
        </p>
        <p className="text-xs text-gray-400 mt-1">
          Create your first document to get started
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {documents.map((doc, index) => (
        <motion.div
          key={doc.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <DocumentCard
            document={doc}
            isActive={activeId === doc.id}
            onSelect={() => onSelect(doc.id)}
            onDelete={() => onDelete(doc.id)}
          />
        </motion.div>
      ))}
    </div>
  );
}
