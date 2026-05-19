import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  PenLine, 
  MessageSquare, 
  Settings, 
  FileText, 
  Zap, 
  ArrowRight, 
  Check,
  X,
  ChevronRight
} from 'lucide-react';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  features: string[];
}

const onboardingSteps: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Magic Writer',
    description: 'Your AI-powered writing assistant that helps you create better content, faster.',
    icon: <Sparkles className="w-8 h-8" />,
    features: [
      'AI-powered content generation',
      'Real-time writing suggestions',
      'Grammar and style checking',
      'Multiple export formats'
    ]
  },
  {
    id: 'editor',
    title: 'Smart Editor',
    description: 'A powerful editor that understands your writing style and helps you improve it.',
    icon: <PenLine className="w-8 h-8" />,
    features: [
      'Auto-save your work',
      'Undo/Redo support',
      'Keyboard shortcuts',
      'Rich text formatting'
    ]
  },
  {
    id: 'assistant',
    title: 'AI Assistant',
    description: 'Chat with AI to get help, ideas, or improvements for your writing.',
    icon: <MessageSquare className="w-8 h-8" />,
    features: [
      'Ask questions anytime',
      'Get writing suggestions',
      'Generate new ideas',
      'Improve existing content'
    ]
  },
  {
    id: 'templates',
    title: 'Templates',
    description: 'Start with professionally designed templates for any writing need.',
    icon: <FileText className="w-8 h-8" />,
    features: [
      'Blog posts',
      'Business emails',
      'Academic papers',
      'And much more...'
    ]
  }
];

export function EnhancedOnboarding() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem('onboarding-complete');
    if (!seen) {
      const timer = setTimeout(() => setIsOpen(true), 1500);
      return () => clearTimeout(timer);
    }
    setHasSeenOnboarding(true);
  }, []);

  const handleNext = () => {
    if (currentStep < onboardingSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setIsComplete(true);
      localStorage.setItem('onboarding-complete', 'true');
      setTimeout(() => setIsOpen(false), 2000);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('onboarding-complete', 'true');
    setIsOpen(false);
  };

  const handleRestart = () => {
    localStorage.removeItem('onboarding-complete');
    setHasSeenOnboarding(false);
    setCurrentStep(0);
    setIsComplete(false);
    setIsOpen(true);
  };

  if (hasSeenOnboarding && !isOpen) {
    return (
      <button
        onClick={handleRestart}
        className="fixed bottom-4 left-4 z-40 p-2 bg-white dark:bg-gray-800 rounded-full shadow-lg border border-gray-200 dark:border-gray-700 hover:shadow-xl transition-[box-shadow,color,background-color] group"
        title="Restart onboarding"
      >
        <Zap className="w-5 h-5 text-gray-500 group-hover:text-blue-600 transition-colors" />
      </button>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Background */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={handleSkip}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg bg-white dark:bg-gray-900 rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Progress */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gray-100 dark:bg-gray-800">
              <motion.div 
                className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"
                initial={{ width: '0%' }}
                animate={{ width: `${((currentStep + 1) / onboardingSteps.length) * 100}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>

            {/* Steps indicator */}
            <div className="flex items-center justify-center gap-2 pt-6">
              {onboardingSteps.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentStep(index)}
                  className="relative"
                >
                  <div 
                    className={`w-2.5 h-2.5 rounded-full transition-[transform,background-color] duration-300 ${
                      index === currentStep 
                        ? 'bg-blue-600 scale-125' 
                        : index < currentStep 
                          ? 'bg-emerald-500' 
                          : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  />
                  {index === currentStep && (
                    <motion.div
                      layoutId="active-dot"
                      className="absolute inset-0 rounded-full bg-blue-400"
                      initial={false}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="p-8"
              >
                {isComplete ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-8"
                  >
                    <motion.div 
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', delay: 0.2 }}
                      className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6"
                    >
                      <Check className="w-10 h-10 text-white" />
                    </motion.div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      You're All Set!
                    </h2>
                    <p className="text-gray-600 dark:text-gray-400">
                      Start writing amazing content with Magic Writer
                    </p>
                  </motion.div>
                ) : (
                  <>
                    {/* Icon */}
                    <motion.div
                      key={onboardingSteps[currentStep].id}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg"
                    >
                      <div className="text-white">
                        {onboardingSteps[currentStep].icon}
                      </div>
                    </motion.div>

                    {/* Text */}
                    <h2 className="text-2xl font-bold text-center text-gray-900 dark:text-white mb-2">
                      {onboardingSteps[currentStep].title}
                    </h2>
                    <p className="text-center text-gray-600 dark:text-gray-400 mb-6">
                      {onboardingSteps[currentStep].description}
                    </p>

                    {/* Features */}
                    <div className="space-y-3 mb-8">
                      {onboardingSteps[currentStep].features.map((feature, index) => (
                        <motion.div
                          key={feature}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 + index * 0.1 }}
                          className="flex items-center gap-3"
                        >
                          <div className="w-5 h-5 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <span className="text-sm text-gray-700 dark:text-gray-300">{feature}</span>
                        </motion.div>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Actions */}
            {!isComplete && (
              <div className="flex items-center justify-between px-8 pb-8">
                <button
                  onClick={handleSkip}
                  className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                >
                  Skip
                </button>
                <div className="flex gap-3">
                  {currentStep > 0 && (
                    <button
                      onClick={handlePrev}
                      className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                    >
                      Back
                    </button>
                  )}
                  <button
                    onClick={handleNext}
                    className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium rounded-xl transition-[box-shadow,transform,background-color] shadow-lg hover:shadow-xl active:scale-[0.98]"
                  >
                    {currentStep === onboardingSteps.length - 1 ? 'Get Started' : 'Continue'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function useOnboarding() {
  const [showTour, setShowTour] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    const completed = localStorage.getItem('onboarding-complete');
    setIsComplete(!!completed);
  }, []);

  const startTour = () => {
    localStorage.removeItem('onboarding-complete');
    setIsComplete(false);
    setShowTour(true);
  };

  return { showTour: showTour && !isComplete, setShowTour, startTour, isComplete };
}
