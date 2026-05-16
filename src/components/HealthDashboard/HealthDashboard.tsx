import React from 'react';
import { useAppContext } from '@/context/AppContext';
import { CheckCircle2, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function HealthDashboard() {
  const { state, dispatch } = useAppContext();
  const ds = state.dataset;
  const score = ds.healthScore || 0;

  let healthColor = 'text-green-500';
  if (score < 60) healthColor = 'text-red-500';
  else if (score < 85) healthColor = 'text-yellow-500';

  const handleFixAll = () => {
    // Dummy fix all logic
    dispatch({
      type: 'SET_DATASET',
      payload: {
        healthScore: 100,
        issues: [],
        cleaned: ds.raw // In reality, apply imputation/fixes
      }
    });
  };

  const proceedToSetup = () => {
    // Proceed to Screen 3
    // Simulate setting a default task to bypass setup for demo, but we want Screen 3
    dispatch({
      type: 'SET_PROBLEM',
      payload: { userDescription: '' } // triggers transition
    });
  };

  return (
    <div className="flex flex-col gap-6 w-full py-4">
      <div className="flex justify-between items-center bg-white p-6 brutal-border brutal-shadow">
        <div>
          <h2 className="text-4xl font-black text-black uppercase tracking-tight">Dataset Health</h2>
          <p className="text-gray-800 font-bold mt-1">Found {ds.identityCard?.rows} rows and {ds.identityCard?.columns} columns.</p>
        </div>
        <button 
          onClick={proceedToSetup}
          className="flex items-center gap-2 bg-primary text-black px-8 py-4 brutal-btn hover:bg-accent text-lg"
        >
          Proceed to Analysis <ArrowRight className="w-6 h-6" strokeWidth={3} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Score Card */}
        <div className="brutal-card p-6 flex flex-col items-center justify-center text-center bg-white">
          <div className="relative mb-6">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle cx="64" cy="64" r="56" stroke="#000" strokeWidth="8" fill="transparent" />
              <motion.circle 
                initial={{ strokeDasharray: "0 1000" }}
                animate={{ strokeDasharray: `${(score / 100) * 351} 1000` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" 
                className={healthColor} 
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className={`text-4xl font-black ${healthColor} drop-shadow-[2px_2px_0_rgba(0,0,0,1)]`}>{score}</span>
              <span className="text-xs text-black font-bold uppercase tracking-widest mt-1">Score</span>
            </div>
          </div>
          <h3 className="text-xl font-black text-black uppercase">Overall Data Quality</h3>
          <p className="text-sm font-bold text-gray-800 mt-2 border-t-2 border-black pt-2 w-full">
            {score === 100 ? "Perfect! Ready for modeling." : "Some issues detected. Consider fixing them."}
          </p>
        </div>

        {/* Issues List */}
        <div className="col-span-2 brutal-card p-6 flex flex-col bg-accent">
          <div className="flex justify-between items-center mb-6 border-b-4 border-black pb-4">
            <h3 className="text-2xl font-black text-black uppercase">Detected Issues</h3>
            {ds.issues.length > 0 && (
              <button 
                onClick={handleFixAll}
                className="px-6 py-2 bg-primary text-black brutal-btn hover:bg-white"
              >
                Auto-Fix All
              </button>
            )}
          </div>
          
          <div className="space-y-4 overflow-y-auto max-h-[250px] pr-2">
            {ds.issues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-black font-bold bg-white brutal-border p-4">
                <CheckCircle2 className="w-12 h-12 text-green-500 mb-3" strokeWidth={3} />
                <p className="uppercase text-lg">No issues detected.</p>
              </div>
            ) : (
              ds.issues.map((issue: any) => (
                <div key={issue.id} className="flex items-start gap-4 p-4 bg-white brutal-border shadow-[2px_2px_0_0_#000]">
                  {issue.severity === 'high' ? (
                    <XCircle className="w-6 h-6 text-red-500 mt-0.5 shrink-0" strokeWidth={3} />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-yellow-500 mt-0.5 shrink-0" strokeWidth={3} />
                  )}
                  <div className="flex-grow">
                    <p className="text-md font-bold text-black uppercase">{issue.description}</p>
                  </div>
                  <button className="px-4 py-1 bg-secondary text-black brutal-btn hover:bg-primary whitespace-nowrap">
                    Fix
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      
      {/* Column Explorer */}
      <div className="brutal-card p-6 bg-secondary mt-4">
        <h3 className="text-2xl font-black text-black uppercase mb-6 bg-white inline-block px-4 py-2 brutal-border shadow-[4px_4px_0_0_#000]">Column Explorer</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {ds.identityCard?.columns && Object.entries(ds.identityCard.types).map(([col, type]) => (
            <div key={col} className="p-4 bg-white brutal-border shadow-[2px_2px_0_0_#000] hover:-translate-y-1 hover:shadow-[4px_4px_0_0_#000] transition-all">
              <div className="text-xs text-gray-600 font-bold uppercase truncate mb-2 border-b-2 border-black pb-1" title={type as string}>{type as string}</div>
              <div className="text-lg font-black text-black truncate" title={col}>{col}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
