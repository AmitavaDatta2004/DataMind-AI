'use client';

import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';

import DataIntake from '@/components/DataIntake/DataIntake';
import HealthDashboard from '@/components/HealthDashboard/HealthDashboard';
import EDAPanel from '@/components/EDAPanel/EDAPanel';
import MiningPanel from '@/components/MiningPanel/MiningPanel';
import FeatureExtraction from '@/components/FeatureExtraction/FeatureExtraction';
import ProblemSetup from '@/components/ProblemSetup/ProblemSetup';
import BracketBuilder from '@/components/BracketBuilder/BracketBuilder';
import BattleArena from '@/components/BattleArena/BattleArena';
import ResultsDashboard from '@/components/ResultsDashboard/ResultsDashboard';
import ChatPanel from '@/components/ChatPanel/ChatPanel';
import ExportLearn from '@/components/ExportLearn/ExportLearn';
import ToastContainer from '@/components/ToastContainer/ToastContainer';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppState } from '@/context/AppContext';

export default function MainApp() {
  const { state, dispatch } = useAppContext();

  // Map workflow steps to screen indices
  const stepMap: Record<AppState['workflowStep'], number> = {
    'intake': 0,
    'setup': 1,
    'cleaning': 2,
    'eda': 3,
    'mining': 4,
    'feature': 5,
    'bracket': 6,
    'arena': 7,
    'results': 8
  };
  
  const currentStep = stepMap[state.workflowStep];

  // Allow manual override for demo purposes or navigation
  const [activeTab, setActiveTab] = useState<'results' | 'chat' | 'export'>('results');

  return (
    <div className="min-h-screen flex flex-col text-foreground font-sans bg-background relative z-0">
      <ToastContainer />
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
          <div className="hidden lg:flex items-center gap-2 ml-8">
            {['intake', 'setup', 'cleaning', 'eda', 'mining', 'feature', 'bracket', 'arena', 'results'].map((step, idx) => {
              const accessible = (
                step === 'intake' ||
                (step === 'setup' && state.dataset.raw.length > 0) ||
                (step === 'cleaning' && state.dataset.raw.length > 0) ||
                (step === 'eda' && state.dataset.raw.length > 0) ||
                (step === 'mining' && state.dataset.raw.length > 0) ||
                (step === 'feature' && state.dataset.raw.length > 0) ||
                (step === 'bracket' && state.dataset.raw.length > 0 && state.problem.taskType !== null) ||
                (step === 'arena' && state.dataset.raw.length > 0 && state.problem.taskType !== null && state.battleArena.suggestedModels.length > 0) ||
                (step === 'results' && state.battleArena.winner !== null)
              );
              const isActive = state.workflowStep === step;
              const agentLabels: Record<string, string> = {
                'intake': 'Intake Agent',
                'setup': 'Task Architect',
                'cleaning': 'Auditor Agent',
                'eda': 'EDA Analyzer',
                'mining': 'Data Miner',
                'feature': 'Feature Agent',
                'bracket': 'Bracket Builder',
                'arena': 'Tournament Director',
                'results': 'DevOps Deployer'
              };

              return (
                <React.Fragment key={step}>
                  <button
                    disabled={!accessible}
                    onClick={() => dispatch({ type: 'SET_WORKFLOW_STEP', payload: step as any })}
                    className={`text-[10px] font-black uppercase px-2 py-1 border-2 border-black transition-all ${
                      isActive 
                        ? 'bg-accent text-black -translate-y-0.5 shadow-[2px_2px_0_0_#000]' 
                        : accessible 
                          ? 'bg-white text-black hover:bg-gray-100 hover:-translate-y-0.5 hover:shadow-[2px_2px_0_0_#000]' 
                          : 'bg-gray-100 text-gray-400 opacity-40 cursor-not-allowed'
                    }`}
                  >
                    {idx + 1}. {agentLabels[step] || step}
                  </button>
                  {idx < 8 && <div className="w-4 h-0.5 bg-black" />}
                </React.Fragment>
              );
            })}
          </div>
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
            <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <ProblemSetup />
            </motion.div>
          )}
          {currentStep === 2 && (
            <motion.div key="health" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <HealthDashboard />
            </motion.div>
          )}
          {currentStep === 3 && (
            <motion.div key="eda" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <EDAPanel />
            </motion.div>
          )}
          {currentStep === 4 && (
            <motion.div key="mining" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <MiningPanel />
            </motion.div>
          )}
          {currentStep === 5 && (
            <motion.div key="feature" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <FeatureExtraction />
            </motion.div>
          )}
          {currentStep === 6 && (
            <motion.div key="bracket" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <BracketBuilder />
            </motion.div>
          )}
          {currentStep === 7 && (
            <motion.div key="arena" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <BattleArena />
            </motion.div>
          )}
          {currentStep === 8 && (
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
