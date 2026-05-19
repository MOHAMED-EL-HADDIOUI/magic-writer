import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { Editor } from './components/Editor';
import { generateDraft } from './services/ai';
import { Sparkles, Upload, Loader2, ArrowRight, Copy, Sun, Moon, Keyboard, Search, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrowserRouter as Router, Routes, Route, useNavigate, useParams, Link } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { saveDocument, getDocument } from './services/store';
import { ThemeProvider, useTheme } from './components/ThemeProvider';
import { OnboardingTour, useOnboarding } from './components/OnboardingTour';
import { DocumentSkeleton } from './components/Skeleton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { sanitizeRouteId, sanitizeUserText } from './lib/security';
import toast from 'react-hot-toast';
import { analytics } from './lib/analytics';
import {
  SETTINGS_UPDATED_EVENT,
  buildFocusedPrompt,
  getFocusProfile,
  getStoredFocusProfileId,
} from './data/focusProfiles';

const AssistantPanel = lazy(async () => {
  const module = await import('./components/Assistant');
  return { default: module.Assistant };
});

const KeyboardShortcutsModal = lazy(async () => {
  const module = await import('./components/KeyboardShortcuts');
  return { default: module.KeyboardShortcutsModal };
});

const ExportMenu = lazy(async () => {
  const module = await import('./components/ExportMenu');
  return { default: module.ExportMenu };
});

const SettingsPage = lazy(async () => {
  const module = await import('./pages/Settings');
  return { default: module.Settings };
});

const PricingPage = lazy(async () => {
  const module = await import('./pages/Pricing');
  return { default: module.Pricing };
});

const BusinessPage = lazy(async () => {
  const module = await import('./pages/Business');
  return { default: module.Business };
});

const SearchModalPanel = lazy(async () => {
  const module = await import('./components/SearchModal');
  return { default: module.SearchModal };
});

const TemplatesModalPanel = lazy(async () => {
  const module = await import('./components/TemplatesModal');
  return { default: module.TemplatesModal };
});

const ShareModalPanel = lazy(async () => {
  const module = await import('./components/ShareModal');
  return { default: module.ShareModal };
});

const MAX_PROMPT_LENGTH = 10_000;
const MAX_ATTACHMENTS = 2;
const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024;
const ALLOWED_FILE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'text/plain', 'application/pdf']);

function Home({ onOpenSearch }: { onOpenSearch: () => void }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [focusProfileId, setFocusProfileId] = useState(() => getStoredFocusProfileId());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { showTour, setShowTour } = useOnboarding();
  const focusProfile = getFocusProfile(focusProfileId);

  useEffect(() => {
    document.title = 'Magic Writer - AI Writing Assistant';
    analytics.trackPageView('home');
  }, []);

  useEffect(() => {
    const syncFocusProfile = () => setFocusProfileId(getStoredFocusProfileId());
    window.addEventListener('storage', syncFocusProfile);
    window.addEventListener(SETTINGS_UPDATED_EVENT, syncFocusProfile as EventListener);
    return () => {
      window.removeEventListener('storage', syncFocusProfile);
      window.removeEventListener(SETTINGS_UPDATED_EVENT, syncFocusProfile as EventListener);
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const safePrompt = sanitizeUserText(prompt, MAX_PROMPT_LENGTH);
    if (!safePrompt.trim() && files.length === 0) return;
    
    setIsGenerating(true);
    try {
      const focusedPrompt = buildFocusedPrompt(focusProfile, safePrompt);
      const draft = await generateDraft(focusedPrompt, files);
      analytics.track({
        category: 'ai',
        action: 'generate_draft',
        label: focusProfile.id,
        metadata: { hasAttachments: files.length > 0, promptLength: safePrompt.length },
      });
      const newDoc = await saveDocument({ content: draft });
      window.dispatchEvent(new Event('document-saved'));
      navigate(`/doc/${newDoc.id}`);
    } catch (error) {
      console.error("Generation failed", error);
      analytics.trackError('generate_draft_failed', error instanceof Error ? error.message : 'Unknown error');
      toast.error("Failed to generate draft. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const processFiles = (pickedFiles: File[]) => {
    if (pickedFiles.length > MAX_ATTACHMENTS) {
      toast.error(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    }

    const limitedFiles = pickedFiles.slice(0, MAX_ATTACHMENTS);

    const validFiles = limitedFiles.filter((file) => {
      const isAllowedType = ALLOWED_FILE_MIME_TYPES.has(file.type);
      const isAllowedSize = file.size <= MAX_FILE_SIZE_BYTES;

      if (!isAllowedType) {
        toast.error(`Unsupported file type: ${file.name}`);
        return false;
      }

      if (!isAllowedSize) {
        toast.error(`File too large (max 3MB): ${file.name}`);
        return false;
      }

      return true;
    });

    setFiles(validFiles);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(Array.from(e.target.files));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleStartBlank = async () => {
    const newDoc = await saveDocument({ content: 'Start typing here...' });
    analytics.track({
      category: 'engagement',
      action: 'create_blank_document',
      label: focusProfile.id,
    });
    window.dispatchEvent(new Event('document-saved'));
    navigate(`/doc/${newDoc.id}`);
  };

  const handleTemplateSelect = async (content: string) => {
    const newDoc = await saveDocument({ content });
    analytics.track({
      category: 'engagement',
      action: 'create_from_template',
      label: focusProfile.id,
    });
    window.dispatchEvent(new Event('document-saved'));
    navigate(`/doc/${newDoc.id}`);
    setShowTemplates(false);
  };

  return (
    <div className="flex-1 min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 font-sans selection:bg-blue-200 selection:text-blue-900 flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-lg tracking-tight">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            Magic Writer
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Search documents (Ctrl+K)"
              aria-label="Search documents"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto px-4 py-8 w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key="start"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-2xl mx-auto mt-20"
          >
            <div className="text-center mb-10">
              <h1 className="text-4xl font-bold tracking-tight mb-4 text-gray-900">
                What do you want to write?
              </h1>
              <p className="text-lg text-gray-600 dark:text-gray-300">
                {focusProfile.description} Describe your topic, paste notes, or upload files and AI will draft a strong first version.
              </p>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-blue-50 dark:bg-blue-900/30 px-3 py-1 text-xs font-medium text-blue-700 dark:text-blue-300">
                Active focus: {focusProfile.name}
                <Link to="/settings" className="underline underline-offset-2 hover:text-blue-900 dark:hover:text-blue-100">
                  Change
                </Link>
              </div>
            </div>

            <form 
              onSubmit={handleGenerate} 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`bg-white dark:bg-gray-800 rounded-2xl shadow-sm border overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent transition-[border-color,box-shadow,background-color] relative ${isDragging ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/20 ring-2 ring-blue-500/50' : 'border-gray-200 dark:border-gray-700'}`}
            >
              {isDragging && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-blue-50/80 dark:bg-blue-900/80 backdrop-blur-[2px] rounded-2xl pointer-events-none">
                  <div className="flex flex-col items-center gap-3 text-blue-600 dark:text-blue-400">
                    <div className="p-4 bg-white dark:bg-gray-800 rounded-full shadow-sm animate-bounce">
                      <Upload className="w-8 h-8" />
                    </div>
                    <p className="font-semibold text-lg drop-shadow-sm">Drop files to attach</p>
                  </div>
                </div>
              )}
              <label htmlFor="draft-prompt" className="sr-only">
                Writing prompt
              </label>
              <textarea
                id="draft-prompt"
                name="prompt"
                value={prompt}
                onChange={(e) => setPrompt(sanitizeUserText(e.target.value, MAX_PROMPT_LENGTH))}
                placeholder={focusProfile.placeholder}
                className="w-full h-40 p-6 text-lg bg-transparent border-none resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/40"
                disabled={isGenerating}
                autoComplete="off"
              />
              
              <div className="bg-gray-50 p-4 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    multiple
                    className="hidden"
                    accept="image/png,image/jpeg,image/webp,text/plain,application/pdf"
                    name="attachments"
                    aria-label="Attach files"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isGenerating}
                    className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    Attach Files
                  </button>
                  
                  {files.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">{files.length} file(s) attached</span>
                      <button
                        type="button"
                        onClick={() => setFiles([])}
                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
                
                <div className="flex items-center gap-4">
                  {prompt.length > 0 && (
                    <div className="hidden sm:flex flex-col items-end mr-2">
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        ~{Math.ceil(prompt.length / 4).toLocaleString()} tokens
                      </span>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500">
                        Estimated cost
                      </span>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isGenerating || (!prompt.trim() && files.length === 0)}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating Draft...
                    </>
                  ) : (
                    <>
                      Start Writing
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                </div>
              </div>
            </form>
            
            <div className="mt-8 text-center space-x-3">
              <button
                type="button"
                onClick={handleStartBlank}
                className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors underline underline-offset-4"
              >
                Or start with a blank document
              </button>
              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors underline underline-offset-4"
              >
                Use a template
              </button>
              <Link
                to="/pricing"
                className="text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors underline underline-offset-4"
                onClick={() =>
                  analytics.track({
                    category: 'engagement',
                    action: 'open_pricing_from_home',
                  })
                }
              >
                View pricing
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </main>
      <Suspense fallback={null}>
        <AssistantPanel documentText={prompt} />
      </Suspense>
      <Suspense fallback={null}>
        <KeyboardShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />
      </Suspense>
      <Suspense fallback={null}>
        <TemplatesModalPanel isOpen={showTemplates} onClose={() => setShowTemplates(false)} onSelect={handleTemplateSelect} />
      </Suspense>
      <OnboardingTour isOpen={showTour} onClose={() => setShowTour(false)} />
    </div>
  );
}

function DocumentView({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { id: routeId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [documentText, setDocumentText] = useState('');
  const [editorInitialText, setEditorInitialText] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { theme, toggleTheme } = useTheme();
  const id = sanitizeRouteId(routeId);

  useEffect(() => {
    analytics.trackPageView('document');
    const loadDoc = async () => {
      if (!id) {
        navigate('/');
        setIsLoading(false);
        return;
      }

      const doc = await getDocument(id);
      if (doc) {
        setDocumentText(doc.content);
        setEditorInitialText(doc.content);
        setDocumentTitle(doc.title);
        document.title = `${doc.title} - Magic Writer`;
      } else {
        navigate('/');
      }
      setIsLoading(false);
    };
    loadDoc();
  }, [id, navigate]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const handleTextChange = (text: string) => {
    setDocumentText(text);
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(async () => {
      if (id) {
        const savedDoc = await saveDocument({ id, content: text });
        setDocumentTitle(savedDoc.title);
        document.title = `${savedDoc.title} - Magic Writer`;
        window.dispatchEvent(new Event('document-saved'));
      }
    }, 1000);
  };

  const handleCopy = async () => {
    const plainText = documentText.replace(/<[^>]*>/g, '');
    await navigator.clipboard.writeText(plainText);
    analytics.track({
      category: 'engagement',
      action: 'copy_document',
      metadata: { length: plainText.length },
    });
    toast.success('Copied to clipboard!');
  };

  if (isLoading) {
    return (
      <div className="flex-1 min-h-screen bg-gray-50 dark:bg-gray-900">
        <DocumentSkeleton />
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 font-sans selection:bg-blue-200 selection:text-blue-900 flex flex-col">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-lg tracking-tight">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            Magic Writer
          </div>
          
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onOpenSearch}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Search documents (Ctrl+K)"
              aria-label="Search documents"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              title="Copy to clipboard"
              aria-label="Copy document to clipboard"
            >
              <Copy className="w-4 h-4" />
              <span className="hidden sm:inline">Copy</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              title="Share document"
              aria-label="Share document"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <Suspense fallback={null}>
              <ExportMenu content={documentText} title={documentTitle || documentText.split('\n')[0].replace(/<[^>]*>/g, '')} />
            </Suspense>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-7xl mx-auto px-4 py-8 w-full">
        <motion.div
          key={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <Editor initialText={editorInitialText} onTextChange={handleTextChange} />
        </motion.div>
      </main>
      <Suspense fallback={null}>
        <AssistantPanel documentText={documentText} />
      </Suspense>
      <Suspense fallback={null}>
        <KeyboardShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />
      </Suspense>
      <Suspense fallback={null}>
        <ShareModalPanel
          isOpen={showShare}
          onClose={() => setShowShare(false)}
          title={documentTitle || 'Untitled Document'}
          content={documentText}
        />
      </Suspense>
    </div>
  );
}

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsSearchOpen(true);
      }
    };

    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, []);

  return (
    <ThemeProvider>
      <Router>
        <OfflineIndicator />
        <a
          href="#main-content"
          onClick={() => {
            requestAnimationFrame(() => {
              const main = document.getElementById('main-content');
              if (main instanceof HTMLElement) {
                main.focus();
              }
            });
          }}
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-600 focus:text-white focus:rounded-lg focus:outline-none"
        >
          Skip to main content
        </a>
        <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900">
          <Sidebar isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((open) => !open)} />
          <div className="flex-1 overflow-y-auto relative">
            <Routes>
              <Route path="/" element={<Home onOpenSearch={() => setIsSearchOpen(true)} />} />
              <Route path="/doc/:id" element={<DocumentView onOpenSearch={() => setIsSearchOpen(true)} />} />
              <Route
                path="/settings"
                element={
                  <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading settings...</div>}>
                    <SettingsPage />
                  </Suspense>
                }
              />
              <Route
                path="/pricing"
                element={
                  <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading pricing...</div>}>
                    <PricingPage />
                  </Suspense>
                }
              />
              <Route
                path="/business"
                element={
                  <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading business dashboard...</div>}>
                    <BusinessPage />
                  </Suspense>
                }
              />
            </Routes>
          </div>
        </div>
        <Suspense fallback={null}>
          <SearchModalPanel isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
        </Suspense>
      </Router>
    </ThemeProvider>
  );
}
