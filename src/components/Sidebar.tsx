import React, { useEffect, useState } from 'react';
import { Document, getDocuments, deleteDocument } from '../services/store';
import { FileText, Plus, Trash2, Settings, ChevronLeft, ChevronRight, CreditCard, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from './ConfirmDialog';
import { sanitizeRouteId } from '../lib/security';
import { analytics } from '../lib/analytics';

export function Sidebar({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const loadDocs = async () => {
    const docs = await getDocuments();
    setDocuments(docs);
  };

  useEffect(() => {
    loadDocs();
    // Simple event listener for when a document is saved
    window.addEventListener('document-saved', loadDocs);
    return () => window.removeEventListener('document-saved', loadDocs);
  }, []);

  const handleDeleteRequest = (e: React.MouseEvent, doc: Document) => {
    e.preventDefault();
    e.stopPropagation();
    setPendingDelete(doc);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;

    const safePendingDeleteId = sanitizeRouteId(pendingDelete.id);
    if (!safePendingDeleteId) {
      setPendingDelete(null);
      return;
    }

    await deleteDocument(safePendingDeleteId);
    loadDocs();
    if (location.pathname === `/doc/${safePendingDeleteId}`) {
      navigate('/');
    }

    setPendingDelete(null);
  };

  return (
    <>
      <motion.div
        initial={false}
        animate={{ width: isOpen ? 280 : 0 }}
        className="h-screen bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden relative"
      >
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between min-w-[280px]">
          <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4" />
            My Documents
          </h2>
          <Link
            to="/"
            className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
            title="New Document"
            aria-label="Create new document"
          >
            <Plus className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto min-w-[280px] p-2 space-y-1">
          {documents.map((doc) => {
            const safeDocId = sanitizeRouteId(doc.id);
            if (!safeDocId) {
              return null;
            }

            return (
              <Link
                key={doc.id}
                to={`/doc/${safeDocId}`}
                className={`flex items-center justify-between p-3 rounded-xl group transition-colors ${
                  location.pathname === `/doc/${safeDocId}`
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}
              >
                <div className="flex-1 min-w-0 pr-2">
                  <div className="font-medium text-sm truncate">{doc.title}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                    {new Date(doc.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteRequest(e, doc)}
                  aria-label={`Delete ${doc.title}`}
                  className="p-1.5 text-gray-400 dark:text-gray-500 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-[opacity,color,background-color] focus-visible:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </Link>
            );
          })}
          {documents.length === 0 && (
            <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400 italic">
              No documents yet.
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-gray-700 min-w-[280px]">
          <div className="space-y-2">
            <Link
              to="/settings"
              className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Link>
            <Link
              to="/pricing"
              className="flex items-center gap-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              onClick={() =>
                analytics.track({
                  category: 'engagement',
                  action: 'open_pricing_from_sidebar',
                })
              }
            >
              <CreditCard className="w-4 h-4" />
              Pricing
            </Link>
            <Link
              to="/business"
              className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              onClick={() =>
                analytics.track({
                  category: 'engagement',
                  action: 'open_business_from_sidebar',
                })
              }
            >
              <BarChart3 className="w-4 h-4" />
              Business
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="absolute top-1/2 -right-3 -translate-y-1/2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full p-1 shadow-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white z-50"
        >
          {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </motion.div>

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Delete document"
        description={`This will permanently delete "${pendingDelete?.title ?? 'this document'}".`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
