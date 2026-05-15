'use client';

import React, { useState } from 'react';
import { AppProvider, useAppContext } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';

// Mock imports for components (we will build these next)
import DataIntake from '@/components/DataIntake/DataIntake';
import HealthDashboard from '@/components/HealthDashboard/HealthDashboard';
import ProblemSetup from '@/components/ProblemSetup/ProblemSetup';
import BattleArena from '@/components/BattleArena/BattleArena';
import ResultsDashboard from '@/components/ResultsDashboard/ResultsDashboard';
import ChatPanel from '@/components/ChatPanel/ChatPanel';
import ExportLearn from '@/components/ExportLearn/ExportLearn';

function MainApp() {
  const { state } = useAppContext();

  // Define the current step based on state
  let currentStep = 0;
  if (state.dataset.raw.length === 0) {
    currentStep = 0; // Screen 1: Data Intake
  } else if (state.dataset.healthScore === 0) {
    currentStep = 1; // Screen 2: Health Dashboard
  } else if (!state.problem.taskType) {
    currentStep = 2; // Screen 3: Problem Setup
  } else if (state.battleArena.models.length === 0 || state.battleArena.isRunning) {
    currentStep = 3; // Screen 4: Battle Arena
  } else if (state.battleArena.winner) {
    currentStep = 4; // Screen 5: Results Dashboard
  }

  // Allow manual override for demo purposes or navigation
  const [activeTab, setActiveTab] = useState<'results' | 'chat' | 'export'>('results');

  return (
    <div className="min-h-screen flex flex-col text-foreground font-sans">
      <header className="px-6 py-4 border-b border-border bg-card/50 backdrop-blur-md sticky top-0 z-50 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-2">
          <div className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
            🧠 DataMind AI
          </div>
          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30">
            Hackathon Edition
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex flex-col text-right">
            <span className="text-gray-400 text-xs">Expertise Level</span>
            <span className="font-semibold capitalize text-primary">{state.user.expertiseLevel}</span>
          </div>
        </div>
      </header>

      <main className="flex-grow flex flex-col relative px-4 md:px-8 py-6 max-w-7xl w-full mx-auto">
        <AnimatePresence mode="wait">
          {currentStep === 0 && (
            <motion.div key="intake" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <DataIntake />
            </motion.div>
          )}
          {currentStep === 1 && (
            <motion.div key="health" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <HealthDashboard />
            </motion.div>
          )}
          {currentStep === 2 && (
            <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <ProblemSetup />
            </motion.div>
          )}
          {currentStep === 3 && (
            <motion.div key="arena" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <BattleArena />
            </motion.div>
          )}
          {currentStep === 4 && (
            <motion.div key="results" className="flex flex-col h-full gap-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <div className="flex space-x-2 border-b border-border pb-px">
                {['results', 'chat', 'export'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === tab ? 'bg-card border-t border-l border-r border-border text-primary' : 'text-gray-400 hover:text-gray-200'}`}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
              <div className="flex-grow mt-4">
                {activeTab === 'results' && <ResultsDashboard />}
                {activeTab === 'chat' && <ChatPanel />}
                {activeTab === 'export' && <ExportLearn />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
