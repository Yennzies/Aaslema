import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, X, Award, Sparkles } from 'lucide-react';

interface Toast {
  id: string;
  title: string;
  description: string;
  type?: 'achievement' | 'success' | 'info';
}

interface ToastContextType {
  showToast: (title: string, description: string, type?: 'achievement' | 'success' | 'info') => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((title: string, description: string, type: 'achievement' | 'success' | 'info' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, title, description, type }]);
    
    // Automatically dismiss after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5000);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {/* Toast Portal/Container */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none no-print">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, y: -20 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className="pointer-events-auto bg-deep-ink dark:bg-neutral-900 text-white rounded-[2rem] border border-white/10 shadow-2xl p-6 flex gap-4 items-start relative overflow-hidden"
            >
              {/* Highlight Background Effect */}
              {toast.type === 'achievement' && (
                <div className="absolute top-0 right-0 w-32 h-32 bg-sahara-sand/10 rounded-full blur-2xl -mr-16 -mt-16" />
              )}
              
              {/* Icon */}
              <div className="shrink-0 p-3 rounded-2xl bg-white/5 border border-white/10 text-sahara-sand">
                {toast.type === 'achievement' ? (
                  <Trophy className="animate-bounce" size={20} />
                ) : toast.type === 'success' ? (
                  <Sparkles size={20} />
                ) : (
                  <Award size={20} />
                )}
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0 pr-4">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-sahara-sand block mb-1">
                  {toast.type === 'achievement' ? '🏆 Achievement Earned!' : '✨ Notice'}
                </span>
                <h4 className="font-serif italic text-lg leading-snug text-white mb-1">
                  {toast.title}
                </h4>
                <p className="text-xs text-white/60 leading-relaxed">
                  {toast.description}
                </p>
              </div>

              {/* Dismiss Button */}
              <button
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 p-1 rounded-full hover:bg-white/5 text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
