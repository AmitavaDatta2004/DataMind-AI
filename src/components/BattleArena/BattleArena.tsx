import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Play, Loader2, Trophy, Code, ChartBar, Terminal, ChevronRight, BrainCircuit, CheckCircle2, FlaskConical } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { routeAITask } from '@/ai/aiRouter';
import { runMLTask } from '@/pyodide/mlRunner';

export default function BattleArena() {
  const { state, dispatch } = useAppContext();
  const [logs, setLogs] = useState<string[]>(['Arena initialized. Ready for tournament selection.']);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [currentCode, setCurrentCode] = useState<string>('');
  const [phase, setPhase] = useState<'idle' | 'suggesting' | 'training' | 'complete'>('idle');

  const startTournament = async () => {
    setPhase('training');
    dispatch({
      type: 'UPDATE_BATTLE_ARENA',
      payload: { 
        isRunning: true,
        individualModelResults: [] 
      }
    });
    setLogs(prev => [...prev, `> Starting tournament with models: ${state.battleArena.suggestedModels.join(', ')}`]);

    try {
      await runSequentialTraining(state.battleArena.suggestedModels);
    } catch (error) {
      console.error(error);
      setLogs(prev => [...prev, `Tournament failed: ${error instanceof Error ? error.message : 'Unknown error'}`]);
      setPhase('idle');
      dispatch({
        type: 'UPDATE_BATTLE_ARENA',
        payload: { isRunning: false }
      });
    }
  };

  const runSequentialTraining = async (models: string[]) => {
    const results: any[] = [];

    for (let i = 0; i < models.length; i++) {
      const modelName = models[i];
      setLogs(prev => [...prev, `> Starting training for ${modelName.toUpperCase()}...`]);
      
      dispatch({
        type: 'UPDATE_BATTLE_ARENA',
        payload: { currentModelIndex: i }
      });

      try {
        // Step 2: Generate Code for THIS specific model
        const codePrompt = `
          Write Python code to train a ${modelName} for the task "${state.problem.taskType}" on the target "${state.problem.targetColumn}".
          
          Inputs:
          - df: The input DataFrame.
          
          Requirements:
          1. Basic preprocessing: drop target from features, handle categorical with get_dummies, train_test_split.
          2. Train the ${modelName}.
          3. Calculate accuracy/f1 for classification OR r2/rmse for regression.
          4. Store results in ml_results['metrics'] = {"accuracy": 0.85, "time": 1.2, ...}.
          5. Store model name in ml_results['model_name'] = "${modelName}".
          6. Store feature importance in ml_results['feature_importance'] = [{"feature": "x", "importance": 0.5}, ...].
          7. CRITICAL CLASSIFICATION ENCODING: For classification tasks, you MUST use LabelEncoder from sklearn.preprocessing to encode the target y before splitting and training (especially for XGBoost classification, which strictly expects 0, 1, 2... integer targets rather than string category labels).
          
          Return ONLY valid python code. No markdown.
        `;

        let cleanPyCode = '';
        try {
          const aiCode = await routeAITask('classification', codePrompt);
          if (aiCode.includes('⚠️') || aiCode.length < 30) {
            throw new Error(aiCode);
          }
          cleanPyCode = aiCode.replace(/```(?:python)?\s*([\s\S]*?)```/i, '$1').trim();
        } catch (aiErr) {
          console.warn(`AI model generation failed for ${modelName}, falling back to local template:`, aiErr);
          setLogs(prev => [...prev, `   AI rate limited. Applying robust local template for ${modelName}...`]);
          
          const isRegression = state.problem.taskType === 'regression';
          const target = state.problem.targetColumn;
          
          if (isRegression) {
            let modelImport = 'from sklearn.ensemble import RandomForestRegressor\nmodel = RandomForestRegressor(random_state=42)';
            if (modelName.toLowerCase().includes('linear')) {
              modelImport = 'from sklearn.linear_model import LinearRegression\nmodel = LinearRegression()';
            } else if (modelName.toLowerCase().includes('ridge')) {
              modelImport = 'from sklearn.linear_model import Ridge\nmodel = Ridge()';
            } else if (modelName.toLowerCase().includes('xgb') || modelName.toLowerCase().includes('gradient')) {
              modelImport = 'import xgboost as xgb\nmodel = xgb.XGBRegressor(random_state=42)';
            }
            
            cleanPyCode = `
# Local Deterministic ML Pipeline (Fallback)
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score, mean_squared_error
import pandas as pd
import numpy as np

# 1. Preprocessing
X = df.drop('${target}', axis=1)
# Handle categorical features
X = pd.get_dummies(X, drop_first=True)
y = df['${target}']

# Ensure float types
for col in X.columns:
    if X[col].dtype == 'object':
        X.drop(col, axis=1, inplace=True)

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# 2. Train Model
\${modelImport}
model.fit(X_train, y_train)

# 3. Predict & Score
preds = model.predict(X_test)
r2 = float(r2_score(y_test, preds))
rmse = float(np.sqrt(mean_squared_error(y_test, preds)))

# Populate results
ml_results['model_name'] = '${modelName}'
ml_results['metrics'] = {
    'r2': max(0.0, r2),
    'rmse': rmse
}
ml_results['feature_importance'] = []
`;
          } else {
            // Classification
            let modelImport = 'from sklearn.ensemble import RandomForestClassifier\nmodel = RandomForestClassifier(random_state=42)';
            if (modelName.toLowerCase().includes('logistic')) {
              modelImport = 'from sklearn.linear_model import LogisticRegression\nmodel = LogisticRegression(max_iter=1000)';
            } else if (modelName.toLowerCase().includes('tree')) {
              modelImport = 'from sklearn.tree import DecisionTreeClassifier\nmodel = DecisionTreeClassifier(random_state=42)';
            } else if (modelName.toLowerCase().includes('xgb') || modelName.toLowerCase().includes('gradient')) {
              modelImport = 'import xgboost as xgb\nmodel = xgb.XGBClassifier(random_state=42, eval_metric="logloss")';
            }
            
            cleanPyCode = `
# Local Deterministic ML Pipeline (Fallback)
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score
from sklearn.preprocessing import LabelEncoder
import pandas as pd
import numpy as np

# 1. Preprocessing
X = df.drop('${target}', axis=1)
# Handle categorical features
X = pd.get_dummies(X, drop_first=True)
y = df['${target}']

# Robust Label Encoding for Target (essential for multi-class and string labels in XGBoost)
le = LabelEncoder()
y = le.fit_transform(y.astype(str))

# Ensure numeric features
for col in X.columns:
    if X[col].dtype == 'object':
        X.drop(col, axis=1, inplace=True)

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# 2. Train Model
${modelImport}
model.fit(X_train, y_train)

# 3. Predict & Score
preds = model.predict(X_test)
acc = float(accuracy_score(y_test, preds))
f1 = float(f1_score(y_test, preds, average='weighted'))

# Populate results
ml_results['model_name'] = '${modelName}'
ml_results['metrics'] = {
    'accuracy': acc,
    'f1': f1
}
ml_results['feature_importance'] = []
`;
          }
        }

        setCurrentCode(cleanPyCode);
        setLogs(prev => [...prev, `   Executing training pipeline in WebAssembly...`]);
        
        // Step 3: Run in Pyodide
        const startTime = performance.now();
        const runResults = await runMLTask(state.dataset.cleaned.length > 0 ? state.dataset.cleaned : state.dataset.raw, cleanPyCode);
        const endTime = performance.now();
        
        const metrics = {
          ...runResults.metrics,
          training_time: (endTime - startTime) / 1000
        };

        const modelResult = {
          name: modelName,
          metrics,
          code: cleanPyCode,
          status: 'completed' as const
        };

        results.push(modelResult);
        
        dispatch({
          type: 'UPDATE_BATTLE_ARENA',
          payload: { 
            individualModelResults: [...results] 
          }
        });

        setLogs(prev => [...prev, `   Completed. Score: ${metrics.accuracy || metrics.r2 || 'N/A'}`]);

      } catch (err) {
        console.error(err);
        setLogs(prev => [...prev, `   FAILED training for ${modelName}: ${err instanceof Error ? err.message : 'Unknown error'}`]);
      }
    }

    // Determine winner (or fallback if empty)
    let winner = [...results].sort((a, b) => {
      const scoreA = a.metrics.accuracy ?? a.metrics.r2 ?? 0;
      const scoreB = b.metrics.accuracy ?? b.metrics.r2 ?? 0;
      return scoreB - scoreA;
    })[0];
    
    if (winner) {
      winner = {
        ...winner,
        score: winner.metrics.accuracy ?? winner.metrics.r2 ?? 0,
        time: winner.metrics.training_time ?? 0
      };
    } else {
      winner = {
        name: 'None',
        metrics: { accuracy: 0.0, r2: 0.0 },
        score: 0.0,
        time: 0.0,
        code: '# No successful training pipelines',
        status: 'completed'
      };
    }
    
    dispatch({
      type: 'UPDATE_BATTLE_ARENA',
      payload: { 
        winner, 
        isRunning: false,
        models: results.map(r => ({ 
          name: r.name, 
          score: r.metrics.accuracy ?? r.metrics.r2 ?? 0,
          accuracy: r.metrics.accuracy ?? r.metrics.r2 ?? 0 
        })),
        leaderboard: results.map(r => ({ 
          name: r.name, 
          score: r.metrics.accuracy ?? r.metrics.r2 ?? 0 
        }))
      }
    });

    setPhase('complete');
    setLogs(prev => [...prev, `Tournament complete! Winner: ${winner.name}`]);
  };

  const proceedToResults = () => {
    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'results' });
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-6xl mx-auto py-4 animate-in fade-in zoom-in-95 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-center bg-white p-6 brutal-border brutal-shadow gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-accent brutal-border shadow-[2px_2px_0_0_#000]">
            <FlaskConical className="w-8 h-8 text-black" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-black uppercase tracking-tight">AI Model Battle Arena</h2>
            <p className="text-gray-800 font-bold uppercase text-xs">Training individual models in WebAssembly</p>
          </div>
        </div>
        
        {phase === 'complete' ? (
          <button 
            onClick={proceedToResults}
            className="flex items-center gap-2 bg-primary text-black px-8 py-4 brutal-btn hover:bg-accent text-lg font-black uppercase"
          >
            View Final Conclusion <ArrowRight className="w-6 h-6 ml-2" />
          </button>
        ) : (
          <button 
            onClick={startTournament}
            disabled={state.battleArena.isRunning || phase !== 'idle'}
            className="flex items-center gap-2 bg-secondary text-black px-8 py-4 brutal-btn hover:bg-primary text-lg font-black uppercase disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {state.battleArena.isRunning ? <Loader2 className="w-6 h-6 animate-spin" /> : <Play className="w-6 h-6" />}
            {state.battleArena.isRunning ? 'Training in Progress...' : 'Start Battle Arena'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Progress & Leaderboard */}
        <div className="lg:col-span-4 space-y-6">
          <div className="brutal-card p-6 bg-white flex flex-col h-full">
            <h3 className="text-xl font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              Tournament Bracket
            </h3>
            <div className="space-y-3 flex-grow">
              {state.battleArena.suggestedModels.length === 0 && (
                <div className="py-8 text-center text-gray-400 font-bold italic">
                  No models selected yet...
                </div>
              )}
              {state.battleArena.suggestedModels.map((model, idx) => {
                const result = state.battleArena.individualModelResults[idx];
                const isCurrent = state.battleArena.currentModelIndex === idx;
                
                return (
                  <div 
                    key={idx} 
                    className={`p-3 brutal-border flex items-center justify-between transition-all ${isCurrent ? 'bg-accent border-primary -translate-x-1 -translate-y-1 shadow-[4px_4px_0_0_#000]' : 'bg-gray-50'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full border-2 border-black flex items-center justify-center text-[10px] font-black ${result?.status === 'completed' ? 'bg-green-400' : 'bg-white'}`}>
                        {result?.status === 'completed' ? '✓' : idx + 1}
                      </div>
                      <span className="font-black text-sm uppercase truncate max-w-[120px]">{model}</span>
                    </div>
                    {result ? (
                      <span className="font-black text-xs text-primary bg-black px-2 py-0.5 rounded">
                        {(result.metrics.accuracy || result.metrics.r2 || 0).toFixed(3)}
                      </span>
                    ) : isCurrent ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <span className="text-[10px] font-bold text-gray-400 uppercase">Waiting</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Terminal & Metrics */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="brutal-card bg-black p-4 flex flex-col h-[250px]">
            <div className="flex items-center gap-2 mb-2 border-b border-gray-700 pb-2">
              <Terminal className="w-4 h-4 text-primary" />
              <span className="text-[10px] font-black uppercase text-primary tracking-widest">Live Arena Output</span>
              <div className="flex gap-1 ml-auto">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                <div className="w-2 h-2 rounded-full bg-yellow-500" />
                <div className="w-2 h-2 rounded-full bg-green-500" />
              </div>
            </div>
            <div className="flex-grow overflow-y-auto font-mono text-xs text-green-400 p-2 space-y-1 custom-scrollbar">
              {logs.map((log, i) => (
                <div key={i} className={log.startsWith('>') ? 'text-primary font-bold' : ''}>
                  {log}
                </div>
              ))}
              {state.battleArena.isRunning && <div className="animate-pulse">_</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Active Code View */}
            <div className="brutal-card bg-white p-4 flex flex-col h-[300px]">
              <h3 className="text-sm font-black text-black uppercase mb-2 flex items-center gap-2">
                <Code className="w-4 h-4" />
                Active Model Pipeline
              </h3>
              <div className="flex-grow overflow-auto bg-gray-900 rounded p-4 font-mono text-[10px] text-gray-300 custom-scrollbar whitespace-pre">
                {currentCode || "# AI will design code here..."}
              </div>
            </div>

            {/* Metrics Visualization */}
            <div className="brutal-card bg-white p-4 flex flex-col h-[300px]">
              <h3 className="text-sm font-black text-black uppercase mb-2 flex items-center gap-2">
                <ChartBar className="w-4 h-4" />
                Live Performance Metrics
              </h3>
              <div className="flex-grow flex flex-col justify-center gap-4">
                {state.battleArena.individualModelResults.length > 0 ? (
                  <div className="space-y-4">
                    {state.battleArena.individualModelResults.slice(-2).map((res, i) => (
                      <div key={i} className="p-3 border-2 border-black bg-accent shadow-[2px_2px_0_0_#000]">
                        <div className="text-[10px] font-black uppercase text-gray-600 mb-1">{res.name}</div>
                        <div className="grid grid-cols-2 gap-2">
                          {Object.entries(res.metrics).slice(0, 4).map(([k, v]) => (
                            <div key={k} className="flex justify-between items-center bg-white px-2 py-1 border border-black">
                              <span className="text-[9px] font-bold uppercase">{k}</span>
                              <span className="text-xs font-black">{(typeof v === 'number') ? v.toFixed(3) : v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-gray-400 font-bold italic h-full">
                    <BrainCircuit className="w-12 h-12 mb-2 opacity-20" />
                    Waiting for metrics...
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {phase === 'complete' && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary p-8 brutal-border brutal-shadow-hover text-black flex flex-col items-center text-center gap-4"
        >
          <Trophy className="w-16 h-16" strokeWidth={3} />
          <h2 className="text-4xl font-black uppercase">Tournament Conclusion</h2>
          <p className="text-xl font-bold max-w-2xl">
            After rigorous testing on your dataset, the <span className="bg-white px-2 border-2 border-black underline decoration-4 underline-offset-4">{state.battleArena.winner?.name}</span> emerged as the champion with an impressive score of {(state.battleArena.winner?.metrics.accuracy || state.battleArena.winner?.metrics.r2 || 0).toFixed(4)}!
          </p>
        </motion.div>
      )}
    </div>
  );
}

const ArrowRight = ({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"></path>
  </svg>
);
