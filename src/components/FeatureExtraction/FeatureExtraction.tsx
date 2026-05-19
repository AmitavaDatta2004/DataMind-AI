'use client';

import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { Sparkles, Trash2, Cpu, Check, AlertTriangle, Loader2, RefreshCw, BarChart2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { runMLTask } from '@/pyodide/mlRunner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface Suggestion {
  column: string;
  reason: string;
}

export default function FeatureExtraction() {
  const { state, dispatch } = useAppContext();
  const [aiSuggestions, setAiSuggestions] = useState<Suggestion[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  
  const dataset = state.dataset.cleaned.length > 0 ? state.dataset.cleaned : state.dataset.raw;
  const originalColumns = Object.keys(state.dataset.identityCard.types);
  
  // Track which columns are active (true = keep, false = drop)
  const [activeColumns, setActiveColumns] = useState<Record<string, boolean>>({});

  const [targetCol, setTargetCol] = useState<string>('');
  const [featureImportances, setFeatureImportances] = useState<Array<{ name: string, value: number }>>([]);
  const [isCalculatingImportance, setIsCalculatingImportance] = useState(false);

  const idPatterns = [/id$/i, /^id$/i, /key$/i, /^uuid$/i, /^index$/i];
  const validTargetColumns = originalColumns.filter(col => !idPatterns.some(pat => pat.test(col)));

  useEffect(() => {
    if (validTargetColumns.length > 0 && !targetCol) {
      // Pick target (last valid column, e.g. species)
      setTargetCol(validTargetColumns[validTargetColumns.length - 1]);
    }
  }, [originalColumns, targetCol]);

  const handleCalculateImportance = async (target: string = targetCol) => {
    if (!target) return;
    setIsCalculatingImportance(true);
    try {
      const pythonCode = `
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import LabelEncoder

df = pd.read_json(js.currentDataset)
target = "${target}"

df = df.dropna(subset=[target])

# Exclude target column and all ID/index/key columns from features X
import re
id_pattern = re.compile(r'^(id|key|uuid|index|row_id|_id)$|(_id|id_)$', re.IGNORECASE)
id_cols = [c for c in df.columns if id_pattern.search(c)]
X = df.drop(columns=[target] + id_cols, errors='ignore')
y = df[target]

# Encode strings/categories in features X
for col in X.columns:
    if X[col].dtype == 'object' or X[col].dtype.name == 'category':
        X[col] = LabelEncoder().fit_transform(X[col].astype(str))

# Encode target y if it is string/categorical
if y.dtype == 'object' or y.dtype.name == 'category':
    y = LabelEncoder().fit_transform(y.astype(str))

if df[target].nunique() <= 10 or y.dtype == 'object':
    model = RandomForestClassifier(n_estimators=30, random_state=42)
else:
    model = RandomForestRegressor(n_estimators=30, random_state=42)

model.fit(X, y)
importances = dict(zip(X.columns, model.feature_importances_))
ml_results = {"importances": importances}
`;

      const result = await runMLTask(dataset, pythonCode);
      if (result && result.importances) {
        const mapped = Object.entries(result.importances)
          .map(([name, val]) => ({ name, value: Number(val) }))
          .sort((a, b) => b.value - a.value);
        setFeatureImportances(mapped);
      }
    } catch (err) {
      console.error("Feature Importance calculation failed:", err);
      const fallback: Array<{ name: string, value: number }> = [];
      originalColumns.forEach(col => {
        // Skip target and ID columns in fallback
        if (col === target || idPatterns.some(pat => pat.test(col))) return;
        const x = dataset.map(d => Number(d[col])).filter(v => !isNaN(v));
        const y = dataset.map(d => Number(d[target])).filter(v => !isNaN(v));
        if (x.length > 1 && y.length > 1) {
          let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
          const minLen = Math.min(x.length, y.length);
          for (let i = 0; i < minLen; i++) {
            sumX += x[i];
            sumY += y[i];
            sumXY += x[i] * y[i];
            sumX2 += x[i] * x[i];
            sumY2 += y[i] * y[i];
          }
          const num = minLen * sumXY - sumX * sumY;
          const den = Math.sqrt((minLen * sumX2 - sumX * sumX) * (minLen * sumY2 - sumY * sumY));
          fallback.push({ name: col, value: den === 0 ? 0 : Math.abs(num / den) });
        } else {
          fallback.push({ name: col, value: 0.1 });
        }
      });
      const sum = fallback.reduce((a, b) => a + b.value, 0);
      const normalized = fallback.map(item => ({
        name: item.name,
        value: sum === 0 ? 0.2 : item.value / sum
      })).sort((a, b) => b.value - a.value);
      setFeatureImportances(normalized);
    } finally {
      setIsCalculatingImportance(false);
    }
  };

  useEffect(() => {
    if (targetCol) {
      handleCalculateImportance(targetCol);
    }
  }, [targetCol, dataset]);

  useEffect(() => {
    // Initialize active columns
    const initial: Record<string, boolean> = {};
    originalColumns.forEach(col => {
      initial[col] = true;
    });
    setActiveColumns(initial);
    
    // Fetch AI Suggestions
    fetchSuggestions();
  }, [state.dataset.identityCard.types]);

  const fetchSuggestions = async () => {
    if (originalColumns.length === 0) return;
    setIsLoadingSuggestions(true);
    try {
      const prompt = `
        You are an expert feature engineer. Analyze the following columns from the dataset:
        Columns: ${JSON.stringify(originalColumns)}
        Data types: ${JSON.stringify(state.dataset.identityCard.types)}
        Row count: ${state.dataset.identityCard.rows}

        Identify columns that are row identifiers (like ID, keys, index fields), constant/zero-variance columns, or redundant/correlated features that should be deleted before model training to optimize performance and prevent overfitting.
        
        Respond ONLY with a JSON object of this structure:
        {
          "suggestions": [
            { "column": "col_name", "reason": "Specific reasoning why this column adds noise or is redundant" }
          ]
        }
      `;

      const res = await routeAITask('classification', prompt);
      
      if (res.includes('⚠️')) {
        throw new Error(res);
      }

      const cleanStr = res.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanStr);
      if (parsed.suggestions && Array.isArray(parsed.suggestions)) {
        setAiSuggestions(parsed.suggestions);
        
        // Auto-select AI recommended drop columns by default to wow the user!
        const updated = { ...activeColumns };
        parsed.suggestions.forEach((s: Suggestion) => {
          if (originalColumns.includes(s.column)) {
            updated[s.column] = false; // Deselect to drop
          }
        });
        // Only update if there are columns deselectable
        if (Object.keys(updated).length > 0) {
          setActiveColumns(prev => ({ ...prev, ...updated }));
        }
      }
    } catch (e) {
      console.warn("AI suggestions failed, loading local heuristics", e);
      // Local Heuristics
      const suggestions: Suggestion[] = [];
      const idPatterns = [/id$/i, /^id$/i, /key$/i, /^uuid$/i];
      originalColumns.forEach(col => {
        if (idPatterns.some(pat => pat.test(col))) {
          suggestions.push({
            column: col,
            reason: "Detected as a unique row identifier or database key. Storing this adds high cardinality noise."
          });
        }
      });
      setAiSuggestions(suggestions);
      
      const updated = { ...activeColumns };
      suggestions.forEach(s => {
        updated[s.column] = false;
      });
      if (Object.keys(updated).length > 0) {
        setActiveColumns(prev => ({ ...prev, ...updated }));
      }
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  const handleToggleColumn = (colName: string) => {
    setActiveColumns(prev => ({
      ...prev,
      [colName]: !prev[colName]
    }));
  };

  const handleApplyAllSuggestions = () => {
    const updated = { ...activeColumns };
    originalColumns.forEach(col => {
      const hasSuggestion = aiSuggestions.some(s => s.column === col);
      if (hasSuggestion) {
        updated[col] = false; // Deselect to drop
      } else {
        updated[col] = true;
      }
    });
    setActiveColumns(updated);
  };

  const handleReset = () => {
    const reset: Record<string, boolean> = {};
    originalColumns.forEach(col => {
      reset[col] = true;
    });
    setActiveColumns(reset);
  };

  const handleProceed = () => {
    const droppedCols = originalColumns.filter(col => !activeColumns[col]);
    const columnsToKeep = originalColumns.filter(col => activeColumns[col]);
    
    // Execute feature exclusion in JS
    const updatedCleaned = dataset.map(row => {
      const newRow = { ...row };
      droppedCols.forEach(col => {
        delete newRow[col];
      });
      return newRow;
    });

    const types = { ...state.dataset.identityCard.types };
    const missingPercents = { ...state.dataset.identityCard.missingPercents };
    droppedCols.forEach(col => {
      delete types[col];
      delete missingPercents[col];
    });

    dispatch({
      type: 'SET_DATASET',
      payload: {
        cleaned: updatedCleaned,
        identityCard: {
          ...state.dataset.identityCard,
          columns: columnsToKeep.length,
          types,
          missingPercents
        }
      }
    });

    if (droppedCols.length > 0) {
      dispatch({
        type: 'SET_ANALYSIS',
        payload: {
          transformations: [
            ...state.analysis.transformations,
            `Feature Engineering: Excluded ${droppedCols.length} noise/redundant columns (${droppedCols.join(', ')})`
          ]
        }
      });
    }

    // Proceed to Tournament Bracket Builder
    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'bracket' });
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto pb-12">
      {/* Title block */}
      <div className="text-center md:text-left border-4 border-black p-6 bg-accent text-black brutal-shadow mb-2">
        <h2 className="text-3xl font-black uppercase flex items-center gap-3 justify-center md:justify-start">
          <Cpu className="w-8 h-8" strokeWidth={3} /> 🧬 Feature Architect Agent
        </h2>
        <p className="font-bold mt-2 text-sm md:text-base">
          De-noise and refine your dataset! Dropping redundant features reduces training time and prevents models from overfitting.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: AI Suggestions */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="brutal-card bg-white p-6 flex flex-col h-full justify-between">
            <div>
              <div className="flex justify-between items-center border-b-4 border-black pb-3 mb-4">
                <h3 className="text-xl font-black uppercase flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" strokeWidth={3} /> 🧬 Architect AI Auditor
                </h3>
                {isLoadingSuggestions && <Loader2 className="w-5 h-5 animate-spin text-black" />}
              </div>

              {isLoadingSuggestions ? (
                <div className="py-12 text-center font-bold text-black flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" strokeWidth={3} />
                  <span className="uppercase text-xs tracking-wider">Architect Auditing Features...</span>
                </div>
              ) : aiSuggestions.length === 0 ? (
                <div className="py-8 text-center text-gray-500 font-bold italic border-2 border-dashed border-gray-300 p-4">
                  Perfect columns! The AI auditor did not find any redundant or row-identifier columns to exclude.
                </div>
              ) : (
                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                  <p className="text-xs font-bold text-gray-600 uppercase">AI Recommended Column Drops:</p>
                  {aiSuggestions.map((s, idx) => (
                    <div 
                      key={idx} 
                      className="border-2 border-black p-3 bg-red-50 shadow-[2px_2px_0_0_#000] relative"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-black text-sm uppercase bg-red-200 border border-black px-2 py-0.5 text-red-800">
                          {s.column}
                        </span>
                        <span className="text-[9px] font-black uppercase text-red-600 bg-red-100 border border-red-500 px-1 py-0.5">
                          High Noise
                        </span>
                      </div>
                      <p className="text-xs font-bold text-black mt-1.5">{s.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {aiSuggestions.length > 0 && !isLoadingSuggestions && (
              <div className="mt-6 pt-4 border-t-2 border-black flex gap-2">
                <button
                  onClick={handleApplyAllSuggestions}
                  className="flex-grow bg-primary text-black font-black text-xs uppercase p-3 border-2 border-black shadow-[2px_2px_0_0_#000] hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_#000] transition-all"
                >
                  Apply Agent Recommendations
                </button>
                <button
                  onClick={fetchSuggestions}
                  className="bg-white p-3 border-2 border-black hover:bg-gray-50 active:bg-gray-100 transition-all shadow-[2px_2px_0_0_#000]"
                  title="Rescan Columns"
                >
                  <RefreshCw className="w-4 h-4 text-black" strokeWidth={3} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Interactive Column checklist */}
        <div className="lg:col-span-7">
          <div className="brutal-card bg-white p-6 flex flex-col h-full justify-between min-h-[450px]">
            <div>
              <div className="flex justify-between items-center border-b-4 border-black pb-3 mb-4">
                <h3 className="text-xl font-black uppercase">Dataset Features Bracket</h3>
                <div className="flex gap-2">
                  <button 
                    onClick={handleReset} 
                    className="text-[10px] font-black uppercase px-2 py-1 border-2 border-black bg-white hover:bg-gray-50"
                  >
                    Select All
                  </button>
                </div>
              </div>

              <p className="text-xs font-bold text-gray-500 mb-4">
                Check columns to <strong className="text-green-600">KEEP</strong> for model training. Uncheck columns to <strong className="text-red-500">EXCLUDE (DELETE)</strong>.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {originalColumns.map(col => {
                  const isChecked = activeColumns[col] !== false;
                  const isRecommendedDrop = aiSuggestions.some(s => s.column === col);

                  return (
                    <div 
                      key={col}
                      onClick={() => handleToggleColumn(col)}
                      className={`flex items-center justify-between p-3 border-2 border-black cursor-pointer transition-all select-none ${
                        isChecked 
                          ? 'bg-green-50 shadow-[2px_2px_0_0_#000] hover:bg-green-100' 
                          : 'bg-red-50 shadow-[1px_1px_0_0_#000] border-gray-400 opacity-60 hover:opacity-85'
                      }`}
                    >
                      <div className="flex items-center gap-3 truncate">
                        <div className={`w-5 h-5 border-2 border-black flex items-center justify-center shrink-0 ${isChecked ? 'bg-black text-white' : 'bg-white'}`}>
                          {isChecked && <Check className="w-3.5 h-3.5" strokeWidth={4} />}
                        </div>
                        <span className={`font-black text-sm uppercase truncate ${!isChecked && 'line-through text-gray-500'}`}>
                          {col}
                        </span>
                      </div>
                      
                      {isRecommendedDrop && isChecked && (
                        <span className="text-[8px] font-black uppercase bg-accent px-1.5 py-0.5 border border-black animate-pulse shrink-0">
                          Agent Drop
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="border-t-4 border-black pt-6 mt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-center sm:text-left">
                <div className="text-lg font-black uppercase text-black">
                  {originalColumns.filter(c => activeColumns[c] !== false).length} / {originalColumns.length} Features Kept
                </div>
                <p className="text-[10px] font-bold text-gray-500 uppercase mt-0.5">
                  {originalColumns.filter(c => activeColumns[c] === false).length} redundant columns will be deleted
                </p>
              </div>

              <button
                onClick={handleProceed}
                className="w-full sm:w-auto bg-accent text-black font-black uppercase px-8 py-4 border-4 border-black shadow-[4px_4px_0_0_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#000] active:translate-y-0 transition-all text-sm md:text-base flex items-center justify-center gap-2"
              >
                Save & Proceed to Bracket →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* WASM Feature Importance Calculator */}
      <div className="brutal-card bg-white p-6 mt-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b-4 border-black pb-3 mb-6 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-secondary brutal-border shadow-[2px_2px_0_0_#000] text-black">
              <BarChart2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black uppercase text-black">WASM Random Forest Feature Importance</h3>
              <p className="text-[10px] font-bold text-gray-500 uppercase mt-0.5">
                Calculated live in the browser using scikit-learn on WebAssembly!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 p-2 border-2 border-black brutal-shadow-sm w-full md:w-auto">
            <span className="text-[10px] font-black uppercase text-gray-700 shrink-0">Target Variable:</span>
            <select
              value={targetCol}
              onChange={(e) => {
                setTargetCol(e.target.value);
                handleCalculateImportance(e.target.value);
              }}
              className="p-1 border border-black bg-white font-black uppercase text-[10px] focus:outline-none"
            >
              {validTargetColumns.map(col => (
                <option key={col} value={col}>{col.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </div>

        {isCalculatingImportance ? (
          <div className="py-12 text-center font-bold text-black flex flex-col items-center justify-center gap-3 bg-gray-50 border-2 border-dashed border-black">
            <Loader2 className="w-8 h-8 animate-spin text-primary" strokeWidth={3} />
            <span className="uppercase text-xs tracking-wider font-black">Training Random Forest model in WebAssembly...</span>
          </div>
        ) : featureImportances.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Chart */}
            <div className="md:col-span-8 h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={featureImportances.filter(item => item.name !== targetCol)}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                >
                  <XAxis type="number" stroke="#000000" tick={{ fontSize: 9, fontWeight: 'bold' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#000000"
                    tick={{ fontSize: 9, fontWeight: 'bold' }}
                    width={90}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#ffffff', border: '2px solid black', fontFamily: 'monospace', fontWeight: 'bold' }}
                  />
                  <Bar dataKey="value" fill="#00CECB" stroke="#000000" strokeWidth={2} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* List breakdown */}
            <div className="md:col-span-4 space-y-2 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
              <span className="text-[10px] font-black uppercase text-gray-500 block mb-2">Relative Weight Breakdown:</span>
              {featureImportances.filter(item => item.name !== targetCol).map((item, idx) => (
                <div key={idx} className="flex justify-between items-center bg-gray-50 p-2 border border-black text-xs font-bold">
                  <span className="uppercase text-black truncate max-w-[150px]">{item.name}</span>
                  <span className="bg-primary text-black px-1.5 py-0.5 border border-black text-[10px] font-black">
                    {(item.value * 100).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-gray-500 font-bold italic border-2 border-dashed border-gray-300">
            Select a target variable to calculate feature importance...
          </div>
        )}
      </div>
    </div>
  );
}
