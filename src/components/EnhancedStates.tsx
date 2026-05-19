import { motion } from 'framer-motion';
import { 
  FileText, 
  Search, 
  Upload, 
  Sparkles, 
  MessageSquare,
  Clock,
  Star,
  Zap
} from 'lucide-react';

interface EmptyStateProps {
  type: 'documents' | 'search' | 'upload' | 'suggestions' | 'chat';
  onAction?: () => void;
}

const emptyStates = {
  documents: {
    icon: <FileText className="w-12 h-12" />,
    title: 'No documents yet',
    description: 'Create your first document to start writing with AI assistance.',
    actionLabel: 'Create Document',
  },
  search: {
    icon: <Search className="w-12 h-12" />,
    title: 'No results found',
    description: 'Try adjusting your search terms or create a new document.',
    actionLabel: undefined,
  },
  upload: {
    icon: <Upload className="w-12 h-12" />,
    title: 'No files attached',
    description: 'Upload files to help AI understand your context better.',
    actionLabel: 'Attach Files',
  },
  suggestions: {
    icon: <Sparkles className="w-12 h-12" />,
    title: 'No suggestions yet',
    description: 'Keep writing! AI will suggest improvements as you work.',
    actionLabel: undefined,
  },
  chat: {
    icon: <MessageSquare className="w-12 h-12" />,
    title: 'Start a conversation',
    description: 'Ask the AI assistant anything about your writing.',
    actionLabel: undefined,
  },
};

export function EnhancedEmptyState({ type, onAction }: EmptyStateProps) {
  const state = emptyStates[type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-col items-center justify-center py-12 px-6 text-center"
    >
      <motion.div
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', delay: 0.1 }}
        className="w-24 h-24 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-3xl flex items-center justify-center mb-6"
      >
        <div className="text-blue-500 dark:text-blue-400">
          {state.icon}
        </div>
      </motion.div>
      
      <motion.h3
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="text-lg font-semibold text-gray-900 dark:text-white mb-2"
      >
        {state.title}
      </motion.h3>
      
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mb-6"
      >
        {state.description}
      </motion.p>
      
      {state.actionLabel && onAction && (
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          onClick={onAction}
          className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium rounded-xl transition-[box-shadow,transform,background-color] shadow-lg hover:shadow-xl active:scale-[0.98]"
        >
          {state.actionLabel}
        </motion.button>
      )}
    </motion.div>
  );
}

interface LoadingStateProps {
  type: 'documents' | 'editor' | 'suggestions' | 'chat';
}

const loadingStates = {
  documents: {
    icon: <FileText className="w-6 h-6" />,
    message: 'Loading documents...',
  },
  editor: {
    icon: <Sparkles className="w-6 h-6 animate-pulse" />,
    message: 'Preparing editor...',
  },
  suggestions: {
    icon: <Zap className="w-6 h-6 animate-pulse" />,
    message: 'Analyzing your writing...',
  },
  chat: {
    icon: <MessageSquare className="w-6 h-6 animate-pulse" />,
    message: 'AI is thinking...',
  },
};

export function EnhancedLoadingState({ type }: LoadingStateProps) {
  const state = loadingStates[type];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-col items-center justify-center py-12 gap-4"
    >
      <div className="relative">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-2 border-blue-200 border-t-blue-600 rounded-full"
        />
        <div className="absolute inset-0 flex items-center justify-center text-blue-600">
          {state.icon}
        </div>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 animate-pulse">
        {state.message}
      </p>
    </motion.div>
  );
}

interface WelcomeBannerProps {
  onCreateDocument: () => void;
  onUseTemplate: () => void;
}

export function WelcomeBanner({ onCreateDocument, onUseTemplate }: WelcomeBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 rounded-3xl p-8 mb-8"
    >
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }} />
      </div>

      <div className="relative z-10">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl md:text-4xl font-bold text-white mb-3"
        >
          Welcome to Magic Writer
        </motion.h1>
        
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-white/80 text-lg mb-6 max-w-xl"
        >
          Create beautiful documents with the power of AI. Start from scratch or use a template.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex flex-wrap gap-3"
        >
          <button
            onClick={onCreateDocument}
            className="inline-flex items-center gap-2 px-6 py-3 bg-white text-blue-700 font-semibold rounded-xl hover:bg-blue-50 transition-colors shadow-lg hover:shadow-xl active:scale-[0.98]"
          >
            <Sparkles className="w-5 h-5" />
            Start Writing
          </button>
          <button
            onClick={onUseTemplate}
            className="inline-flex items-center gap-2 px-6 py-3 bg-white/20 text-white font-semibold rounded-xl hover:bg-white/30 transition-colors backdrop-blur-sm"
          >
            <Star className="w-5 h-5" />
            Use Template
          </button>
        </motion.div>
      </div>

      {/* Decorative elements */}
      <motion.div
        animate={{ 
          x: [0, 10, 0],
          y: [0, -10, 0],
        }}
        transition={{ duration: 4, repeat: Infinity }}
        className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-2xl"
      />
      <motion.div
        animate={{ 
          x: [0, -10, 0],
          y: [0, 10, 0],
        }}
        transition={{ duration: 5, repeat: Infinity }}
        className="absolute -left-4 top-1/2 w-24 h-24 bg-white/10 rounded-full blur-2xl"
      />
    </motion.div>
  );
}

export function MiniLoadingSpinner({ className }: { className?: string }) {
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          animate={{ scale: [0.8, 1.2, 0.8] }}
          transition={{ 
            duration: 0.6, 
            repeat: Infinity, 
            delay: i * 0.1 
          }}
          className="w-2 h-2 bg-blue-500 rounded-full"
        />
      ))}
    </div>
  );
}
