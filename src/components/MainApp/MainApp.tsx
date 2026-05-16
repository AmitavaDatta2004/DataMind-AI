'use client';

import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';

import DataIntake from '@/components/DataIntake/DataIntake';
import HealthDashboard from '@/components/HealthDashboard/HealthDashboard';
import ProblemSetup from '@/components/ProblemSetup/ProblemSetup';
import BattleArena from '@/components/BattleArena/BattleArena';
import ResultsDashboard from '@/components/ResultsDashboard/ResultsDashboard';
import ChatPanel from '@/components/ChatPanel/ChatPanel';
import ExportLearn from '@/components/ExportLearn/ExportLearn';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function MainApp() {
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
    <div className="min-h-screen flex flex-col text-foreground font-sans bg-background relative z-0">
      <header className="px-6 py-4 border-b-4 border-black bg-white sticky top-0 z-50 flex justify-between items-center brutal-shadow">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-black hover:text-primary transition-colors brutal-btn px-2 py-1 bg-accent">
            <ArrowLeft className="w-5 h-5" strokeWidth={3} />
          </Link>
          <div className="text-3xl font-black uppercase tracking-tight text-black">
            🧠 DATAMIND AI
          </div>
          <span className="text-xs px-2 py-1 bg-primary text-black font-bold uppercase border-2 border-black hidden md:inline-block shadow-[2px_2px_0_0_#000]">
            Hackathon Edition
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex flex-col text-right">
            <span className="text-black font-bold uppercase text-xs">Expertise Level</span>
            <span className="font-black capitalize text-primary text-lg stroke-black">{state.user.expertiseLevel}</span>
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
              <div className="flex space-x-2 border-b-4 border-black pb-px">
                {['results', 'chat', 'export'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={`px-6 py-3 text-lg font-black uppercase transition-colors brutal-border border-b-0 translate-y-[3px] ${activeTab === tab ? 'bg-primary text-black' : 'bg-white text-gray-500 hover:bg-gray-100'}`}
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
