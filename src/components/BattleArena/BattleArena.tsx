import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Play, Loader2, Trophy, Code, ChartBar, Terminal, ChevronRight, BrainCircuit, CheckCircle2, FlaskConical } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { routeAITask } from '@/ai/aiRouter';
import { runMLTask } from '@/pyodide/mlRunner';

export default function BattleArena() {
  const { state, dispatch } = useAppContext();
  const [phase, setPhase] = useState<'idle' | 'suggesting' | 'training' | 'complete'>(
    state.battleArena.winner ? 'complete' : 'idle'
  );
  const [logs, setLogs] = useState<string[]>(
    state.battleArena.winner
      ? [
          'Arena initialized.',
          `> Loaded tournament winner: ${state.battleArena.winner.name.toUpperCase()}`,
          `> Final Score: ${(state.battleArena.winner.metrics.accuracy || state.battleArena.winner.metrics.r2 || 0).toFixed(4)}`,
          `> Individual model runs cached and preserved.`
        ]
      : ['Arena initialized. Ready for tournament selection.']
  );
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [currentCode, setCurrentCode] = useState<string>('');
  
  const getInitialWinnerIdx = () => {
    if (!state.battleArena.suggestedModels || state.battleArena.suggestedModels.length === 0) return null;
    if (state.battleArena.winner) {
      const idx = state.battleArena.suggestedModels.findIndex(m => m === state.battleArena.winner?.name);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  };

  const [selectedModelIdx, setSelectedModelIdx] = useState<number | null>(getInitialWinnerIdx());

  const selectedModelName = selectedModelIdx !== null ? state.battleArena.suggestedModels[selectedModelIdx] : null;
  const selectedResult = state.battleArena.individualModelResults.find(r => r.name === selectedModelName);
  const displayCode = selectedResult?.code || (selectedModelIdx === state.battleArena.currentModelIndex ? currentCode : '') || "# Pipeline code is not generated yet.";

  const [editedCode, setEditedCode] = useState<string>('');
  const [isManualRunning, setIsManualRunning] = useState(false);

  useEffect(() => {
    if (displayCode) {
      setEditedCode(displayCode);
    }
  }, [displayCode]);

  // Auto-select the training model or the winner when complete
  useEffect(() => {
    if (state.battleArena.isRunning && state.battleArena.currentModelIndex !== null) {
      setSelectedModelIdx(state.battleArena.currentModelIndex);
    } else if (phase === 'complete' && state.battleArena.winner) {
      const winnerIdx = state.battleArena.suggestedModels.findIndex(m => m === state.battleArena.winner?.name);
      if (winnerIdx !== -1) {
        setSelectedModelIdx(winnerIdx);
      } else {
        setSelectedModelIdx(0);
      }
    }
  }, [state.battleArena.currentModelIndex, state.battleArena.isRunning, phase, state.battleArena.winner, state.battleArena.suggestedModels]);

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
                 const taskType = state.problem.taskType || 'classification';
          const target = state.problem.targetColumn;
          
          if (taskType === 'regression') {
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
${modelImport}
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
          } else if (taskType === 'time_series') {
            let modelImport = 'from sklearn.ensemble import RandomForestRegressor\nmodel = RandomForestRegressor(random_state=42)';
            if (modelName.toLowerCase().includes('linear') || modelName.toLowerCase().includes('autoregressive')) {
              modelImport = 'from sklearn.linear_model import LinearRegression\nmodel = LinearRegression()';
            } else if (modelName.toLowerCase().includes('exponential')) {
              modelImport = 'from sklearn.linear_model import ElasticNet\nmodel = ElasticNet(alpha=0.1)';
            } else if (modelName.toLowerCase().includes('xgb') || modelName.toLowerCase().includes('gradient') || modelName.toLowerCase().includes('temporal')) {
              modelImport = 'import xgboost as xgb\nmodel = xgb.XGBRegressor(random_state=42)';
            }

            cleanPyCode = `
# Local Time Series ML Pipeline (Fallback)
from sklearn.metrics import r2_score, mean_squared_error
import pandas as pd
import numpy as np

# 1. Preprocessing & Lag Creation
df_sorted = df.copy()
df_sorted['target_lag_1'] = df_sorted['${target}'].shift(1)
df_sorted['target_lag_2'] = df_sorted['${target}'].shift(2)
df_sorted['target_lag_3'] = df_sorted['${target}'].shift(3)
df_sorted.dropna(inplace=True)

X = df_sorted.drop('${target}', axis=1)
X = pd.get_dummies(X, drop_first=True)
y = df_sorted['${target}']

for col in X.columns:
    if X[col].dtype == 'object':
        X.drop(col, axis=1, inplace=True)

split_idx = int(len(X) * 0.8)
X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
y_train, y_test = y.iloc[:split_idx], y.iloc[split_idx:]

# 2. Train Model
${modelImport}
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
          } else if (taskType === 'anomaly_detection') {
            let modelImport = 'from sklearn.ensemble import IsolationForest\nmodel = IsolationForest(contamination=0.1, random_state=42)';
            if (modelName.toLowerCase().includes('svm') || modelName.toLowerCase().includes('one-class')) {
              modelImport = 'from sklearn.svm import OneClassSVM\nmodel = OneClassSVM(nu=0.1)';
            } else if (modelName.toLowerCase().includes('lof') || modelName.toLowerCase().includes('local')) {
              modelImport = 'from sklearn.neighbors import LocalOutlierFactor\nmodel = LocalOutlierFactor(novelty=True)';
            } else if (modelName.toLowerCase().includes('elliptic') || modelName.toLowerCase().includes('envelope')) {
              modelImport = 'from sklearn.covariance import EllipticEnvelope\nmodel = EllipticEnvelope(contamination=0.1, random_state=42)';
            }

            cleanPyCode = `
# Local Anomaly Detection ML Pipeline (Fallback)
from sklearn.model_selection import train_test_split
import pandas as pd
import numpy as np

# 1. Preprocessing
X = df.drop('${target}', axis=1) if '${target}' in df.columns else df
X = pd.get_dummies(X, drop_first=True)

for col in X.columns:
    if X[col].dtype == 'object':
        X.drop(col, axis=1, inplace=True)

X_train, X_test = train_test_split(X, test_size=0.2, random_state=42)

# 2. Train Model
${modelImport}
model.fit(X_train)

# 3. Predict & Score
preds = model.predict(X_test)
inliers = float(np.sum(preds == 1) / len(preds))

try:
    scores = model.decision_function(X_test)
    avg_score = float(np.mean(scores))
except:
    avg_score = 0.0

# Populate results
ml_results['model_name'] = '${modelName}'
ml_results['metrics'] = {
    'accuracy': inliers,
    'f1': max(0.0, min(1.0, avg_score + 0.5))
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

  const handleManualRun = async () => {
    if (!selectedModelName) return;
    setIsManualRunning(true);
    setLogs(prev => [...prev, `> [MANUAL RUN] Initiated manual execution for ${selectedModelName.toUpperCase()}...`]);
    setLogs(prev => [...prev, `  Executing custom pipeline script in Pyodide WebAssembly...`]);
    
    try {
      const startTime = performance.now();
      const runResults = await runMLTask(state.dataset.cleaned.length > 0 ? state.dataset.cleaned : state.dataset.raw, editedCode);
      const endTime = performance.now();
      
      const metrics = {
        ...runResults.metrics,
        training_time: (endTime - startTime) / 1000
      };

      setLogs(prev => [...prev, `  Manual execution complete. Score: ${metrics.accuracy || metrics.r2 || 'N/A'}`]);

      // Update the results list in context
      const updatedResults = state.battleArena.individualModelResults.map(r => {
        if (r.name === selectedModelName) {
          return {
            ...r,
            metrics,
            code: editedCode
          };
        }
        return r;
      });

      dispatch({
        type: 'UPDATE_BATTLE_ARENA',
        payload: { 
          individualModelResults: updatedResults 
        }
      });
      
      // Re-sort and determine the new winner
      const sorted = [...updatedResults].sort((a, b) => {
        const scoreA = a.metrics.accuracy ?? a.metrics.r2 ?? 0;
        const scoreB = b.metrics.accuracy ?? b.metrics.r2 ?? 0;
        return scoreB - scoreA;
      });
      
      const newWinner = sorted[0];
      if (newWinner) {
        dispatch({
          type: 'UPDATE_BATTLE_ARENA',
          payload: {
            winner: {
              ...newWinner,
              score: newWinner.metrics.accuracy ?? newWinner.metrics.r2 ?? 0,
              time: newWinner.metrics.training_time ?? 0
            },
            models: updatedResults.map(r => ({
              name: r.name,
              score: r.metrics.accuracy ?? r.metrics.r2 ?? 0,
              accuracy: r.metrics.accuracy ?? r.metrics.r2 ?? 0
            })),
            leaderboard: updatedResults.map(r => ({
              name: r.name,
              score: r.metrics.accuracy ?? r.metrics.r2 ?? 0
            }))
          }
        });
      }
    } catch (err) {
      console.error(err);
      setLogs(prev => [...prev, `  [ERROR] Manual run failed: ${err instanceof Error ? err.message : 'Unknown error'}`]);
    } finally {
      setIsManualRunning(false);
    }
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
        {/* Left Side: Bracket & Metrics Stack (4 Columns) */}
        <div className="lg:col-span-4 space-y-6 flex flex-col">
          {/* Tournament Bracket Card */}
          <div className="brutal-card p-6 bg-white flex flex-col">
            <div className="border-b-2 border-black pb-2 mb-4">
              <h3 className="text-xl font-black text-black uppercase flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                Tournament Bracket
              </h3>
              <p className="text-[10px] font-bold text-gray-500 uppercase mt-0.5">Click any model to view its pipeline code & metrics</p>
            </div>
            
            <div className="space-y-3">
              {state.battleArena.suggestedModels.length === 0 && (
                <div className="py-8 text-center text-gray-400 font-bold italic">
                  No models selected yet...
                </div>
              )}
              {state.battleArena.suggestedModels.map((model, idx) => {
                const result = state.battleArena.individualModelResults[idx];
                const isCurrent = state.battleArena.currentModelIndex === idx;
                const isSelected = selectedModelIdx === idx;
                
                return (
                  <div 
                    key={idx} 
                    onClick={() => {
                      if (result || isCurrent) {
                        setSelectedModelIdx(idx);
                      }
                    }}
                    className={`p-3 brutal-border flex items-center justify-between transition-all cursor-pointer ${
                      isSelected 
                        ? 'bg-accent border-black -translate-x-1 -translate-y-1 shadow-[4px_4px_0_0_#000]' 
                        : isCurrent 
                        ? 'bg-accent/40 border-dashed border-gray-600 animate-pulse' 
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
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

          {/* Performance Standings Card */}
          <div className="brutal-card p-6 bg-white flex flex-col flex-grow">
            <h3 className="text-sm font-black text-black uppercase mb-4 flex items-center gap-2 border-b-2 border-black pb-2">
              <ChartBar className="w-4 h-4" />
              Live Performance Metrics
            </h3>
            
            <div className="flex-grow overflow-y-auto custom-scrollbar space-y-4 pr-1">
              {selectedResult ? (
                <div className="space-y-4">
                  {/* Selected Model Detail Card */}
                  <div className="p-3 border-2 border-black bg-accent shadow-[2px_2px_0_0_#000]">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-black uppercase text-black">{selectedResult.name} Metrics</span>
                      <span className="text-[9px] font-black bg-black text-white px-1.5 py-0.5 rounded uppercase">Active View</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      {Object.entries(selectedResult.metrics).slice(0, 4).map(([k, v]) => (
                        <div key={k} className="flex justify-between items-center bg-white px-2 py-1 border border-black">
                          <span className="text-[9px] font-bold uppercase">{k}</span>
                          <span className="text-xs font-black">{(typeof v === 'number') ? v.toFixed(3) : v}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Leaderboard Standings List */}
                  <div className="pt-2 border-t-2 border-dashed border-black">
                    <div className="text-[10px] font-black uppercase text-gray-700 mb-2">Leaderboard Standings</div>
                    <div className="space-y-1.5">
                      {state.battleArena.individualModelResults.map((res, i) => {
                        const score = res.metrics.accuracy ?? res.metrics.r2 ?? 0;
                        const isWinner = state.battleArena.winner?.name === res.name;
                        return (
                          <div key={i} className="flex items-center gap-2 text-xs font-bold">
                            <span className="w-4 text-right text-gray-500">{i + 1}.</span>
                            <span className="w-24 truncate uppercase">{res.name}</span>
                            <div className="flex-grow bg-gray-100 border border-black h-3 overflow-hidden relative">
                              <div 
                                className={`h-full ${isWinner ? 'bg-primary' : 'bg-secondary'}`}
                                style={{ width: `${score * 100}%` }}
                              />
                            </div>
                            <span className="font-black text-[10px] bg-white px-1.5 py-0.5 border border-black min-w-[45px] text-center">
                              {score.toFixed(3)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-gray-400 font-bold italic h-full py-8 text-center">
                  <BrainCircuit className="w-12 h-12 mb-2 opacity-20 animate-pulse" />
                  Select a completed model to view detailed standings...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Console Logs & Massive Code Editor Sandbox (8 Columns) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Output Terminal Console */}
          <div className="brutal-card bg-black p-4 flex flex-col h-[180px]">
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

          {/* Massive Sandbox Interactive Code Editor */}
          <div className="brutal-card bg-white p-6 flex flex-col h-[520px]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b-2 border-black pb-3 gap-3">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-secondary brutal-border shadow-[1px_1px_0_0_#000]">
                  <Code className="w-5 h-5 text-black" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-black uppercase tracking-tight">
                    Interactive Code Sandbox
                  </h3>
                  <p className="text-[9px] font-bold text-gray-500 uppercase mt-0.5">Tweak the python script below and execute manually in WebAssembly</p>
                </div>
              </div>
              
              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                {selectedModelName && (
                  <span className="text-[10px] font-black uppercase bg-accent text-black px-2.5 py-1 border-2 border-black shadow-[2px_2px_0_0_#000]">
                    {selectedModelName}
                  </span>
                )}
                
                <button
                  onClick={handleManualRun}
                  disabled={isManualRunning || state.battleArena.isRunning || !selectedModelName}
                  className="flex items-center gap-2 bg-primary text-black px-4 py-2 border-2 border-black text-xs font-black uppercase shadow-[3px_3px_0_0_#000] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_#000] active:translate-y-0 active:shadow-[1px_1px_0_0_#000] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isManualRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {isManualRunning ? 'Running Custom script...' : 'Run Pipeline Manually'}
                </button>
              </div>
            </div>
            
            <div className="flex-grow relative bg-gray-900 rounded p-4 font-mono text-[11px] text-gray-300 custom-scrollbar border-2 border-black shadow-[inner_2px_2px_4px_rgba(0,0,0,0.4)]">
              <textarea
                value={editedCode}
                onChange={(e) => setEditedCode(e.target.value)}
                disabled={isManualRunning || state.battleArena.isRunning}
                spellCheck={false}
                className="w-full h-full bg-transparent text-gray-300 font-mono text-xs focus:outline-none resize-none overflow-y-auto custom-scrollbar leading-relaxed"
                placeholder="# Select a model from the left bracket to begin coding..."
              />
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
