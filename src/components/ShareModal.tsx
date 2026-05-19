import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Link2, Mail, Twitter, Facebook, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { sanitizePlainTextFromHtml, sanitizeUrl, sanitizeUserText } from '../lib/security';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
}

export function ShareModal({ isOpen, onClose, title, content }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = 'share-modal-title';
  const shareUrlInputId = 'share-url-input';

  useDialogA11y({
    isOpen,
    containerRef: dialogRef,
    initialFocusRef: closeButtonRef,
    onClose,
  });
  
  const shareUrl = typeof window !== 'undefined' ? sanitizeUrl(window.location.href) : '';
  const safeTitle = sanitizeUserText(title, 200).trim() || 'Untitled Document';
  
  const plainText = sanitizePlainTextFromHtml(content, 500);
  
  const handleCopyLink = async () => {
    if (!shareUrl) {
      toast.error('Invalid share URL');
      return;
    }

    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success('Link copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(plainText);
    toast.success('Content copied to clipboard!');
  };

  const handleEmailShare = () => {
    const subject = encodeURIComponent(safeTitle);
    const body = encodeURIComponent(`${plainText}\n\nWritten with Magic Writer`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  const handleTwitterShare = () => {
    if (!shareUrl) {
      toast.error('Invalid share URL');
      return;
    }

    const text = encodeURIComponent(`Check out my article: ${safeTitle}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(shareUrl)}`, '_blank', 'noopener,noreferrer');
  };

  const handleFacebookShare = () => {
    if (!shareUrl) {
      toast.error('Invalid share URL');
      return;
    }

    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank', 'noopener,noreferrer');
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
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h2 id={titleId} className="text-lg font-semibold text-gray-900 dark:text-white">
                Share Document
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label htmlFor={shareUrlInputId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Share Link
                </label>
                <div className="flex gap-2">
                  <input
                    id={shareUrlInputId}
                    name="share_url"
                    type="text"
                    value={shareUrl}
                    readOnly
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border border-transparent rounded-lg text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                      copied
                        ? 'bg-green-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                    aria-label={copied ? 'Link copied' : 'Copy share link'}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Share via
                </label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleEmailShare}
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl transition-colors"
                  >
                    <Mail className="w-5 h-5" />
                    <span className="text-sm font-medium">Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTwitterShare}
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl transition-colors"
                  >
                    <Twitter className="w-5 h-5" />
                    <span className="text-sm font-medium">Twitter</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFacebookShare}
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl transition-colors"
                  >
                    <Facebook className="w-5 h-5" />
                    <span className="text-sm font-medium">Facebook</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Copy Content
                </label>
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="w-full flex items-center justify-center gap-2 p-3 border-2 border-dashed border-gray-200 dark:border-gray-600 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  <span className="text-sm font-medium">Copy as plain text</span>
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
