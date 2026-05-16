import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { runMLTask } from '@/pyodide/mlRunner';
import { Trophy, Play, Loader2, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function BattleArena() {
  const { state, dispatch } = useAppContext();
  const [isTraining, setIsTraining] = useState(false);
  const [logs, setLogs] = useState<string[]>(['Arena initialized.']);
  
  // Dummy models to simulate the battle bracket before real execution
  const activeModels = [
    { name: 'Logistic Regression', status: 'pending', score: null, time: null },
    { name: 'Random Forest', status: 'pending', score: null, time: null },
    { name: 'XGBoost (Simulated)', status: 'pending', score: null, time: null },
    { name: 'Naive Bayes', status: 'pending', score: null, time: null },
  ];

  const startTournament = async () => {
    setIsTraining(true);
    setLogs(prev => [...prev, `Starting ${state.problem.taskType} tournament...`]);
    
    dispatch({ type: 'UPDATE_BATTLE_ARENA', payload: { isRunning: true } });

    try {
      const targetCol = state.problem.targetColumn;
      if (!targetCol) throw new Error("No target column specified.");

      setLogs(prev => [...prev, `Loading WebAssembly ML engine...`]);
      
      const pyCode = `
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
import time
import warnings
warnings.filterwarnings('ignore')

try:
    # Basic preprocessing
    df = df.dropna()
    X = df.drop('${targetCol}', axis=1)
    X = pd.get_dummies(X)
    y = df['${targetCol}']
    
    # Auto-detect task type correction
    is_regression = '${state.problem.taskType}' == 'regression'
    if not is_regression and y.dtype in ['float64', 'float32'] and len(y.unique()) > 15:
        is_regression = True
        
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    ml_results['models'] = []
    
    if is_regression:
        from sklearn.linear_model import LinearRegression, Ridge
        from sklearn.ensemble import RandomForestRegressor
        from sklearn.metrics import r2_score
        
        # Linear Regression
        t0 = time.time()
        lr = LinearRegression()
        lr.fit(X_train, y_train)
        preds = lr.predict(X_test)
        score = float(max(0, r2_score(y_test, preds))) # Bound at 0 for display
        ml_results['models'].append({
            'name': 'Linear Regression', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
        # Random Forest Regressor
        t0 = time.time()
        rf = RandomForestRegressor(n_estimators=50, random_state=42)
        rf.fit(X_train, y_train)
        preds = rf.predict(X_test)
        score = float(max(0, r2_score(y_test, preds)))
        
        importances = rf.feature_importances_
        feature_names = X.columns.tolist()
        feat_imp = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)[:10]
        ml_results['feature_importance'] = [{'feature': f, 'importance': float(i)} for f, i in feat_imp]
        
        ml_results['models'].append({
            'name': 'Random Forest', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
        # Ridge
        t0 = time.time()
        ridge = Ridge()
        ridge.fit(X_train, y_train)
        preds = ridge.predict(X_test)
        score = float(max(0, r2_score(y_test, preds)))
        ml_results['models'].append({
            'name': 'Ridge Regression', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
    else:
        from sklearn.linear_model import LogisticRegression
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.naive_bayes import GaussianNB
        from sklearn.metrics import accuracy_score
        
        # Logistic Regression
        t0 = time.time()
        lr = LogisticRegression(max_iter=1000)
        lr.fit(X_train, y_train)
        preds = lr.predict(X_test)
        score = float(accuracy_score(y_test, preds))
        ml_results['models'].append({
            'name': 'Logistic Regression', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
        # Random Forest
        t0 = time.time()
        rf = RandomForestClassifier(n_estimators=50, random_state=42)
        rf.fit(X_train, y_train)
        preds = rf.predict(X_test)
        score = float(accuracy_score(y_test, preds))
        
        importances = rf.feature_importances_
        feature_names = X.columns.tolist()
        feat_imp = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)[:10]
        ml_results['feature_importance'] = [{'feature': f, 'importance': float(i)} for f, i in feat_imp]
        
        ml_results['models'].append({
            'name': 'Random Forest', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
        # Naive Bayes
        t0 = time.time()
        nb = GaussianNB()
        nb.fit(X_train, y_train)
        preds = nb.predict(X_test)
        score = float(accuracy_score(y_test, preds))
        ml_results['models'].append({
            'name': 'Naive Bayes', 'score': score, 'time': round(time.time() - t0, 3)
        })
        
    # Determine winner
    ml_results['winner'] = max(ml_results['models'], key=lambda x: x['score'])
except Exception as e:
    ml_results['error'] = str(e)
      `;

      const results = await runMLTask(state.dataset.raw, pyCode);
      
      if (results.error) {
        setLogs(prev => [...prev, `Error: ${results.error}`]);
        setIsTraining(false);
        dispatch({ type: 'UPDATE_BATTLE_ARENA', payload: { isRunning: false } });
        return;
      }

      setLogs(prev => [...prev, `Tournament complete. Winner: ${results.winner?.name}`]);
      
      // Save results
      dispatch({ 
        type: 'UPDATE_BATTLE_ARENA', 
        payload: { 
          isRunning: false,
          models: results.models,
          winner: results.winner,
          leaderboard: [...results.models].sort((a, b) => b.score - a.score)
        } 
      });

      if (results.feature_importance) {
        dispatch({
          type: 'SET_ANALYSIS',
          payload: { featureImportance: results.feature_importance }
        });
      }

    } catch (e: any) {
      setLogs(prev => [...prev, `Execution Failed: ${e.message}`]);
      setIsTraining(false);
      dispatch({ type: 'UPDATE_BATTLE_ARENA', payload: { isRunning: false } });
    }
  };

  return (
    <div className="flex flex-col h-full gap-8 max-w-5xl mx-auto w-full pt-4">
      <div className="flex justify-between items-end border-b-4 border-black pb-4 bg-white p-6 brutal-shadow">
        <div>
          <h2 className="text-4xl font-black text-black uppercase flex items-center gap-3">
            <div className="p-2 bg-accent brutal-border shadow-[2px_2px_0_0_#000]">
              <Trophy className="w-8 h-8 text-black" strokeWidth={3} />
            </div>
            Model Battle Arena
          </h2>
          <p className="text-gray-800 font-bold mt-2 text-lg">Training models locally in WebAssembly.</p>
        </div>
        {!isTraining && !state.battleArena.winner && (
          <button 
            onClick={startTournament}
            className="flex items-center gap-3 bg-primary text-black px-8 py-4 text-xl brutal-btn hover:bg-accent"
          >
            <Play className="w-6 h-6 fill-current" /> Start Tournament
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Tournament Bracket / Active Models */}
        <div className="brutal-card bg-white p-6 space-y-6">
          <h3 className="text-2xl font-black text-black uppercase flex items-center gap-2 border-b-4 border-black pb-4">
            <Activity className="w-6 h-6 text-black" strokeWidth={3} /> Active Contenders
          </h3>
          <div className="space-y-4">
            {(state.battleArena.leaderboard.length > 0 ? state.battleArena.leaderboard : activeModels).map((model, idx) => (
              <motion.div 
                key={model.name}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="flex justify-between items-center p-4 bg-secondary brutal-border shadow-[2px_2px_0_0_#000] hover:-translate-y-1 hover:shadow-[4px_4px_0_0_#000] transition-all"
              >
                <div className="font-black text-black uppercase text-lg">{model.name}</div>
                {model.score ? (
                  <div className="flex gap-4 text-sm font-bold text-black bg-white px-2 py-1 brutal-border">
                    <span>Acc: {(model.score * 100).toFixed(1)}%</span>
                    <span>{model.time}s</span>
                  </div>
                ) : (
                  <div className="text-sm font-bold text-black bg-white px-2 py-1 brutal-border flex items-center gap-2">
                    {isTraining && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isTraining ? 'Training...' : 'Waiting'}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>

        {/* Execution Logs */}
        {/* Execution Logs */}
        <div className="bg-black brutal-border p-6 font-mono text-sm text-green-400 flex flex-col h-[350px] shadow-[6px_6px_0_0_#000]">
          <div className="mb-4 text-white font-bold uppercase tracking-widest text-xs border-b-2 border-green-400/30 pb-2 flex items-center justify-between">
            <span>Terminal Output</span>
            <div className="flex gap-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
            </div>
          </div>
          <div className="flex-grow overflow-y-auto space-y-2 pr-2">
            {logs.map((log, i) => (
              <div key={i}>
                <span className="text-primary mr-2 font-bold">&gt;</span>{log}
              </div>
            ))}
            {isTraining && (
              <div className="animate-pulse font-bold text-xl">
                <span className="text-primary mr-2">&gt;</span>_
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
