import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, Sparkles, PenLine, MessageSquare, Settings } from 'lucide-react';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface TourStep {
  target: string;
  title: string;
  content: string;
  position: 'top' | 'bottom' | 'left' | 'right';
}

const tourSteps: TourStep[] = [
  {
    target: 'header',
    title: 'Welcome to Magic Writer',
    content: 'Your AI-powered writing assistant. Let\'s take a quick tour!',
    position: 'bottom'
  },
  {
    target: 'editor',
    title: 'Smart Editor',
    content: 'Write and edit with AI suggestions. Select text to see formatting and AI options.',
    position: 'top'
  },
  {
    target: 'toolbar',
    title: 'AI Toolbar',
    content: 'Select any text to access AI-powered improvements, grammar fixes, and tone changes.',
    position: 'bottom'
  },
  {
    target: 'assistant',
    title: 'AI Assistant',
    content: 'Chat with AI for ideas, questions, or help with your document.',
    position: 'left'
  },
  {
    target: 'sidebar',
    title: 'Document Management',
    content: 'Access all your documents from the sidebar. Click to open or delete.',
    position: 'right'
  }
];

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OnboardingTour({ isOpen, onClose }: OnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const skipButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = 'onboarding-tour-title';

  useEffect(() => {
    const completed = localStorage.getItem('onboarding-completed');
    if (completed) {
      setIsCompleted(true);
    }
  }, []);

  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      localStorage.setItem('onboarding-completed', 'true');
      setIsCompleted(true);
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('onboarding-completed', 'true');
    onClose();
  };

  useDialogA11y({
    isOpen: isOpen && !isCompleted,
    containerRef: dialogRef,
    initialFocusRef: skipButtonRef,
    onClose: handleSkip,
  });

  if (!isOpen || isCompleted) return null;

  const step = tourSteps[currentStep];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50"
        onClick={handleSkip}
      >
        <motion.div
          ref={dialogRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="absolute bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-6 w-96"
          style={{
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)'
          }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <button
            ref={skipButtonRef}
            type="button"
            onClick={handleSkip}
            className="absolute top-3 right-3 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            aria-label="Skip tour"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>

          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Step {currentStep + 1} of {tourSteps.length}
            </span>
          </div>

          <h2 id={titleId} className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {step.title}
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            {step.content}
          </p>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStep === 0}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {currentStep === tourSteps.length - 1 ? 'Finish' : 'Next'}
              {currentStep < tourSteps.length - 1 && <ChevronRight className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex justify-center gap-1 mt-4">
            {tourSteps.map((_, index) => (
              <div
                key={index}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentStep ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'
                }`}
              />
            ))}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export function useOnboarding() {
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    const completed = localStorage.getItem('onboarding-completed');
    if (!completed) {
      const timer = setTimeout(() => setShowTour(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const startTour = () => {
    localStorage.removeItem('onboarding-completed');
    setShowTour(true);
  };

  return { showTour, setShowTour, startTour };
}
