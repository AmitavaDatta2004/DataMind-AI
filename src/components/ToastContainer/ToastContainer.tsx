'use client';

import React, { useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from 'lucide-react';

interface ToastItemProps {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  onRemove: (id: string) => void;
}

function ToastItem({ id, type, message, onRemove }: ToastItemProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onRemove(id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [id, onRemove]);

  const typeConfig = {
    success: {
      bg: 'bg-[#A1E887]', // Green
      icon: <CheckCircle2 className="w-5 h-5 text-black shrink-0" strokeWidth={3} />
    },
    error: {
      bg: 'bg-[#FF5E5B]', // Red
      icon: <AlertCircle className="w-5 h-5 text-black shrink-0" strokeWidth={3} />
    },
    warning: {
      bg: 'bg-[#FFED66]', // Yellow
      icon: <AlertTriangle className="w-5 h-5 text-black shrink-0" strokeWidth={3} />
    },
    info: {
      bg: 'bg-[#00CECB]', // Cyan
      icon: <Info className="w-5 h-5 text-black shrink-0" strokeWidth={3} />
    }
  };

  const config = typeConfig[type] || typeConfig.info;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -20, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
      className={`flex items-start gap-4 p-4 border-4 border-black text-black font-black uppercase text-xs ${config.bg} shadow-[4px_4px_0_0_#000] w-full max-w-sm pointer-events-auto`}
    >
      {config.icon}
      <div className="flex-grow font-black text-black leading-snug">
        {message}
      </div>
      <button
        onClick={() => onRemove(id)}
        className="p-0.5 hover:bg-black/10 border border-transparent hover:border-black transition-all shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4 text-black" strokeWidth={3} />
      </button>
    </motion.div>
  );
}

export default function ToastContainer() {
  const { state, dispatch } = useAppContext();

  const handleRemove = (id: string) => {
    dispatch({ type: 'REMOVE_TOAST', payload: id });
  };

  // Prevent background blocking by using pointer-events-none on container
  return (
    <div className="fixed top-24 right-6 z-[9999] flex flex-col gap-4 pointer-events-none w-full max-w-sm">
      <AnimatePresence>
        {state.toasts.map(toast => (
          <ToastItem
            key={toast.id}
            id={toast.id}
            type={toast.type}
            message={toast.message}
            onRemove={handleRemove}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
