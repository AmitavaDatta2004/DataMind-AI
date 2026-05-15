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
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-foreground">Dataset Health</h2>
          <p className="text-gray-400 mt-1">Found {ds.identityCard?.rows} rows and {ds.identityCard?.columns} columns.</p>
        </div>
        <button 
          onClick={proceedToSetup}
          className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-lg font-medium transition-all shadow-lg shadow-primary/20"
        >
          Proceed to Analysis <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Score Card */}
        <div className="bg-card border border-border rounded-2xl p-6 flex flex-col items-center justify-center text-center">
          <div className="relative mb-4">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-secondary" />
              <motion.circle 
                initial={{ strokeDasharray: "0 1000" }}
                animate={{ strokeDasharray: `${(score / 100) * 351} 1000` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="transparent" 
                className={healthColor} 
                strokeLinecap="round" 
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className={`text-3xl font-bold ${healthColor}`}>{score}</span>
              <span className="text-xs text-gray-400 uppercase tracking-widest">Score</span>
            </div>
          </div>
          <h3 className="text-lg font-medium text-foreground">Overall Data Quality</h3>
          <p className="text-sm text-gray-400 mt-2">
            {score === 100 ? "Perfect! Ready for modeling." : "Some issues detected. Consider fixing them."}
          </p>
        </div>

        {/* Issues List */}
        <div className="col-span-2 bg-card border border-border rounded-2xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-medium text-foreground">Detected Issues</h3>
            {ds.issues.length > 0 && (
              <button 
                onClick={handleFixAll}
                className="text-sm px-4 py-1.5 bg-accent/20 text-accent hover:bg-accent/30 rounded-md transition-colors font-medium"
              >
                Auto-Fix All
              </button>
            )}
          </div>
          
          <div className="space-y-3 overflow-y-auto max-h-[250px] pr-2">
            {ds.issues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                <CheckCircle2 className="w-12 h-12 text-green-500 mb-3 opacity-50" />
                <p>No issues detected.</p>
              </div>
            ) : (
              ds.issues.map((issue: any) => (
                <div key={issue.id} className="flex items-start gap-4 p-4 rounded-xl bg-secondary/50 border border-border">
                  {issue.severity === 'high' ? (
                    <XCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5 shrink-0" />
                  )}
                  <div className="flex-grow">
                    <p className="text-sm text-foreground">{issue.description}</p>
                  </div>
                  <button className="text-xs px-3 py-1 bg-white/5 hover:bg-white/10 border border-border rounded transition-colors whitespace-nowrap">
                    Fix
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      
      {/* Column Explorer */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <h3 className="text-lg font-medium text-foreground mb-4">Column Explorer</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {ds.identityCard?.columns && Object.entries(ds.identityCard.types).map(([col, type]) => (
            <div key={col} className="p-3 bg-secondary/50 border border-border rounded-lg">
              <div className="text-xs text-gray-400 truncate mb-1" title={type as string}>{type as string}</div>
              <div className="text-sm font-medium text-foreground truncate" title={col}>{col}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
