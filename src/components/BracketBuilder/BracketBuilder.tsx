import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Sparkles, ArrowRight, CheckCircle2, Sliders, Trash2, Plus, RefreshCw, HelpCircle } from 'lucide-react';

interface ModelOption {
  name: string;
  description: string;
  speed: 'High' | 'Medium' | 'Low';
  explainability: 'High' | 'Medium' | 'Low';
  complexity: 'High' | 'Medium' | 'Low';
}

export default function BracketBuilder() {
  const { state, dispatch } = useAppContext();
  const taskType = state.problem.taskType || 'classification';
  const targetCol = state.problem.targetColumn || 'target';

  // Available options based on task type
  const classificationOptions: ModelOption[] = [
    {
      name: "Logistic Regression",
      description: "Fast, linear classification benchmark. High explainability but cannot capture non-linear interactions.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    },
    {
      name: "Random Forest",
      description: "Robust tree ensemble. Captures complex non-linear relationships with high resistance to overfitting.",
      speed: "Medium",
      explainability: "Medium",
      complexity: "Medium"
    },
    {
      name: "XGBoost",
      description: "State-of-the-art gradient boosted trees. Extreme speed and predictive accuracy, but highly sensitive to hyperparameter tuning.",
      speed: "High",
      explainability: "Low",
      complexity: "High"
    },
    {
      name: "Support Vector Machine",
      description: "Finds the optimal decision boundary hyperplanes. Excellent for high-dimensional feature spaces.",
      speed: "Medium",
      explainability: "Low",
      complexity: "Medium"
    },
    {
      name: "K-Nearest Neighbors",
      description: "Simple instance-based classifier. Classifies samples based on the majority vote of local neighbors.",
      speed: "Medium",
      explainability: "High",
      complexity: "Low"
    }
  ];

  const regressionOptions: ModelOption[] = [
    {
      name: "Linear Regression",
      description: "Standard statistical baseline. Predicts outputs as a weighted linear combination of inputs.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    },
    {
      name: "Random Forest Regressor",
      description: "Bagging tree regressor. Superb default accuracy without requiring complex feature scaling.",
      speed: "Medium",
      explainability: "Medium",
      complexity: "Medium"
    },
    {
      name: "XGBoost Regressor",
      description: "High-performance boosting. The industry benchmark for tabular regression metrics.",
      speed: "High",
      explainability: "Low",
      complexity: "High"
    },
    {
      name: "Ridge Regression",
      description: "Linear regression with L2 regularization. Prevents extreme coefficient weights and overfitting.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    },
    {
      name: "Lasso Regression",
      description: "Linear regression with L1 regularization. Performs automatic feature selection by zeroing weights.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    }
  ];

  const timeSeriesOptions: ModelOption[] = [
    {
      name: "Autoregressive Lag Regressor",
      description: "Uses autoregressive time-lag features with a linear baseline model.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    },
    {
      name: "Random Forest Forecaster",
      description: "Tree ensemble forecaster using historical time windows.",
      speed: "Medium",
      explainability: "Medium",
      complexity: "Medium"
    },
    {
      name: "XGBoost Temporal Regressor",
      description: "State-of-the-art gradient boosted trees optimized for serial correlation.",
      speed: "High",
      explainability: "Low",
      complexity: "High"
    },
    {
      name: "Exponential Smoothing Baseline",
      description: "Classic statistical forecasting benchmark modeling trend and seasonality.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    }
  ];

  const anomalyOptions: ModelOption[] = [
    {
      name: "Isolation Forest",
      description: "Isolates anomalies by randomly partitioning feature paths. Fast and highly effective.",
      speed: "High",
      explainability: "Medium",
      complexity: "Medium"
    },
    {
      name: "One-Class SVM",
      description: "Learns a decision boundary representing normal data. Excellent for high dimensions.",
      speed: "Medium",
      explainability: "Low",
      complexity: "High"
    },
    {
      name: "Local Outlier Factor (LOF)",
      description: "Identifies anomalies by comparing local density of neighbors.",
      speed: "Medium",
      explainability: "Medium",
      complexity: "Medium"
    },
    {
      name: "Elliptic Envelope",
      description: "Assumes normal data is Gaussian and fits an elliptic boundary to detect outliers.",
      speed: "High",
      explainability: "High",
      complexity: "Low"
    }
  ];

  const defaultOptions = 
    taskType === 'regression' ? regressionOptions :
    taskType === 'time_series' ? timeSeriesOptions :
    taskType === 'anomaly_detection' ? anomalyOptions :
    classificationOptions;

  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [customModelName, setCustomModelName] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);

  // Initialize with all default model options on mount
  useEffect(() => {
    if (state.battleArena.suggestedModels && state.battleArena.suggestedModels.length > 0) {
      setSelectedModels(state.battleArena.suggestedModels);
    } else {
      setSelectedModels(defaultOptions.slice(0, 3).map(m => m.name));
    }
  }, [taskType]);

  const handleToggleModel = (name: string) => {
    setSelectedModels(prev => 
      prev.includes(name) 
        ? prev.filter(m => m !== name) 
        : [...prev, name]
    );
  };

  const handleAddCustomModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customModelName.trim()) return;
    const name = customModelName.trim();
    if (!selectedModels.includes(name)) {
      setSelectedModels(prev => [...prev, name]);
    }
    setCustomModelName('');
  };

  const handleRemoveModel = (name: string) => {
    setSelectedModels(prev => prev.filter(m => m !== name));
  };

  const handleAISuggest = async () => {
    setIsSuggesting(true);
    try {
      const columns = Object.keys(state.dataset.identityCard.types);
      const prompt = `
        Based on a dataset with columns ${JSON.stringify(columns)}
        and modeling task "${taskType}" targeting "${targetCol}",
        suggest exactly 3 diverse machine learning algorithms to compete in a browser-isolated Pyodide WASM tournament.
        Return ONLY a JSON array of strings containing the model names. No formatting blocks, no explainers.
        Example: ["XGBoost", "Random Forest", "Logistic Regression"]
      `;

      const aiRes = await routeAITask('model_selection', prompt);
      if (aiRes.includes('⚠️')) {
        throw new Error(aiRes);
      }

      const cleanRes = aiRes.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
      const models: string[] = JSON.parse(cleanRes);

      if (Array.isArray(models) && models.length > 0) {
        setSelectedModels(models);
      }
    } catch (e) {
      console.warn("AI model suggest failed, fallback to defaults", e);
      setSelectedModels(defaultOptions.slice(0, 3).map(m => m.name));
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleLockBracket = () => {
    if (selectedModels.length === 0) {
      dispatch({
        type: 'ADD_TOAST',
        payload: {
          type: 'error',
          message: 'Please select or add at least one candidate algorithm to compete!'
        }
      });
      return;
    }

    dispatch({
      type: 'UPDATE_BATTLE_ARENA',
      payload: {
        suggestedModels: selectedModels,
        individualModelResults: [],
        winner: null,
        isRunning: false
      }
    });

    dispatch({
      type: 'SET_WORKFLOW_STEP',
      payload: 'arena'
    });
  };

  return (
    <div className="flex flex-col items-center justify-center py-6 px-4 w-full max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="w-full space-y-8">
        
        {/* Title block */}
        <div className="text-center md:text-left border-4 border-black p-6 bg-accent text-black brutal-shadow mb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-black uppercase flex items-center gap-3 justify-center md:justify-start">
              <Trophy className="w-8 h-8" strokeWidth={3} /> ⚔️ Tournament Bracket Architect
            </h2>
            <p className="font-bold mt-2 text-sm md:text-base">
              Hand-pick candidate algorithms and custom model settings to host on the Pyodide WebAssembly training battleground.
            </p>
          </div>
          <button
            onClick={handleAISuggest}
            disabled={isSuggesting}
            className="bg-primary text-black font-black uppercase px-6 py-3 border-4 border-black shadow-[4px_4px_0_0_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#000] active:translate-y-0 transition-all text-xs md:text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            {isSuggesting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Tailoring...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> AI Suggest Bracket
              </>
            )}
          </button>
        </div>

        {/* Core Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Algorithm Cards list */}
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-black uppercase text-black flex items-center gap-2">
                <Sliders className="w-5 h-5 text-accent" /> Candidate Model Catalog
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {defaultOptions.map((model, idx) => {
                  const isSelected = selectedModels.includes(model.name);
                  return (
                    <div
                      key={idx}
                      onClick={() => handleToggleModel(model.name)}
                      className={`brutal-card p-5 cursor-pointer transition-all hover:-translate-y-1 flex flex-col justify-between min-h-[170px] ${
                        isSelected 
                          ? 'bg-primary/10 border-black shadow-[4px_4px_0_0_#000]' 
                          : 'bg-white border-black hover:bg-gray-50 shadow-[2px_2px_0_0_#000]'
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <h4 className="font-black text-base uppercase text-black">{model.name}</h4>
                          {isSelected ? (
                            <CheckCircle2 className="w-5 h-5 text-black" fill="#FFED66" />
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-black bg-white" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-gray-700 leading-tight mb-4">
                          {model.description}
                        </p>
                      </div>

                      {/* Performance metrics meta tags */}
                      <div className="flex gap-2 border-t border-black/10 pt-3">
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border border-black bg-white">
                          Speed: {model.speed}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border border-black bg-white">
                          Explainability: {model.explainability}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 border border-black bg-white">
                          Complexity: {model.complexity}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom model form */}
            <form onSubmit={handleAddCustomModel} className="brutal-card bg-white p-5 space-y-4">
              <h3 className="text-sm font-black uppercase text-black flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" /> Inject Custom Algorithm
              </h3>
              <div className="flex gap-4">
                <input
                  type="text"
                  placeholder="e.g. LightGBM, ExtraTrees, ElasticNet..."
                  value={customModelName}
                  onChange={(e) => setCustomModelName(e.target.value)}
                  className="flex-grow brutal-border p-3 text-sm text-black font-black uppercase focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-accent text-black font-black uppercase px-6 py-3 border-4 border-black shadow-[2px_2px_0_0_#000] hover:-translate-y-0.5 active:translate-y-0 transition-all text-xs shrink-0 cursor-pointer"
                >
                  Add Model
                </button>
              </div>
            </form>
          </div>

          {/* Right sidebar Bracket Review */}
          <div className="lg:col-span-4 space-y-6">
            <div className="brutal-card bg-white p-6 space-y-6">
              <h3 className="text-lg font-black uppercase text-black border-b-2 border-black pb-2">
                Active Bracket
              </h3>

              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {selectedModels.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 font-bold italic text-xs">
                    No models selected. Choose options from the catalog!
                  </div>
                ) : (
                  selectedModels.map((model, idx) => (
                    <div 
                      key={idx} 
                      className="flex justify-between items-center p-3 brutal-border bg-gray-50 shadow-[2px_2px_0_0_#000]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 rounded-full border border-black bg-white flex items-center justify-center text-[10px] font-black text-black shrink-0">
                          {idx + 1}
                        </div>
                        <span className="font-black text-xs uppercase truncate max-w-[130px]">{model}</span>
                      </div>
                      <button 
                        onClick={() => handleRemoveModel(model)}
                        className="p-1 hover:bg-red-100 border border-transparent hover:border-black transition-all shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <button
                onClick={handleLockBracket}
                disabled={selectedModels.length === 0}
                className="w-full flex items-center justify-center gap-2 bg-primary text-black px-6 py-4 brutal-btn hover:bg-accent disabled:opacity-50 disabled:hover:bg-primary text-base font-black uppercase shadow-[3px_3px_0_0_#000]"
              >
                Launch Tournament <ArrowRight className="w-5 h-5" strokeWidth={3} />
              </button>
            </div>

            {/* Hint block */}
            <div className="bg-yellow-50 border-2 border-black p-4 flex gap-3 brutal-shadow-sm">
              <HelpCircle className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />
              <div className="text-xs font-bold text-yellow-950 leading-tight">
                <p className="font-black uppercase mb-1">WASM Sandboxing</p>
                All chosen models will run completely client-side in Pyodide WebAssembly using scikit-learn. No servers are used!
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
