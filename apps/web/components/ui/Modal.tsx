'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: string;
  tone?: 'dark' | 'playful';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  tone = 'dark',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isPlayful = tone === 'playful';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className={
              isPlayful
                ? 'fixed inset-0 bg-[#26324A]/45 backdrop-blur-sm'
                : 'fixed inset-0 bg-background/80 backdrop-blur-md'
            }
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className={`relative w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden rounded-3xl z-10 ${
              isPlayful
                ? 'bg-white text-[#26324A] border-2 border-[#C7D8F4] shadow-[0_24px_60px_-12px_rgba(38,50,74,0.28),0_6px_0_0_#D5E3FA]'
                : 'bg-surface border border-slate-700/60 shadow-2xl'
            }`}
          >
            {isPlayful ? (
              <div className="h-2 w-full bg-gradient-to-r from-[#287BFA] via-[#A855F7] to-[#FF8A26] shrink-0" />
            ) : (
              <>
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
              </>
            )}

            {/* Header */}
            <div
              className={`relative z-10 shrink-0 flex items-center justify-between px-4 pt-4 pb-3.5 sm:px-6 sm:pt-5 sm:pb-4 border-b ${
                isPlayful ? 'bg-[#F4F8FF] border-[#E1ECFC]' : 'border-slate-800/90'
              }`}
            >
              {title ? (
                <h3
                  className={`text-lg sm:text-xl font-black tracking-tight flex items-center gap-2 pr-2 font-display ${
                    isPlayful ? 'text-[#26324A]' : 'text-white'
                  }`}
                >
                  {title}
                </h3>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                  isPlayful
                    ? 'bg-white text-[#566582] hover:text-[#26324A] border border-[#D5E3FA] hover:border-[#287BFA] shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-surface-elevated'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
