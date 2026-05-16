'use client';

import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { Sparkles, Trash2, Cpu, Check, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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

    // Proceed to Problem Setup
    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'setup' });
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto pb-12">
      {/* Title block */}
      <div className="text-center md:text-left border-4 border-black p-6 bg-accent text-black brutal-shadow mb-2">
        <h2 className="text-3xl font-black uppercase flex items-center gap-3 justify-center md:justify-start">
          <Cpu className="w-8 h-8" strokeWidth={3} /> Feature Engineering & Extraction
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
                  <Sparkles className="w-5 h-5 text-primary" strokeWidth={3} /> AI Column Auditor
                </h3>
                {isLoadingSuggestions && <Loader2 className="w-5 h-5 animate-spin text-black" />}
              </div>

              {isLoadingSuggestions ? (
                <div className="py-12 text-center font-bold text-black flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" strokeWidth={3} />
                  <span className="uppercase text-xs tracking-wider">Auditing Dataset Columns...</span>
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
                  Apply AI Recommendations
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
                          AI Drop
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
                Save & Proceed to Setup →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
