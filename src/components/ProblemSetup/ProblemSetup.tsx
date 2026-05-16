import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Settings, Sparkles, X, Plus, Trash2, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function ProblemSetup() {
  const { state, dispatch } = useAppContext();
  const [description, setDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);

  // Configuration review states
  const [showEditor, setShowEditor] = useState(false);
  const [selectedTaskType, setSelectedTaskType] = useState<'classification' | 'regression'>('classification');
  const [selectedTargetColumn, setSelectedTargetColumn] = useState('');
  const [suggestedModels, setSuggestedModels] = useState<string[]>([]);
  const [newModelName, setNewModelName] = useState('');

  const getSensibleDefaultTarget = (columns: string[]): string => {
    if (columns.length === 0) return '';
    const idPatterns = [/id$/i, /^id$/i, /key$/i, /^uuid$/i];
    const filteredCols = columns.filter(col => {
      const lower = col.toLowerCase();
      return !idPatterns.some(pat => pat.test(lower));
    });
    if (filteredCols.length > 0) {
      return filteredCols[filteredCols.length - 1];
    }
    return columns[columns.length - 1];
  };

  const fetchModelSuggestions = async (taskType: string, targetCol: string) => {
    try {
      const prompt = `
        Based on the dataset with columns ${JSON.stringify(state.dataset.identityCard.columns)} 
        and the task "${taskType}" targeting "${targetCol}",
        suggest exactly 3-4 diverse machine learning algorithms to compete in a tournament.
        Return ONLY a JSON array of strings (the model names). No markdown.
        Example: ["Random Forest", "Logistic Regression", "XGBoost"]
      `;

      const aiRes = await routeAITask('model_selection', prompt);
      
      if (aiRes.includes('⚠️')) {
        throw new Error(aiRes);
      }

      const cleanRes = aiRes.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
      const models = JSON.parse(cleanRes);
      return models;
    } catch (e) {
      console.warn("Failed to suggest models via AI, falling back to defaults", e);
      return taskType === 'regression' 
        ? ['Linear Regression', 'Random Forest Regressor', 'Ridge Regression']
        : ['Random Forest', 'Logistic Regression', 'XGBoost'];
    }
  };

  const handleAnalyze = async () => {
    if (!description) return;
    setIsAnalyzing(true);
    
    try {
      const datasetSummary = {
        columns: state.dataset.identityCard.columns,
        types: state.dataset.identityCard.types,
        rowCount: state.dataset.identityCard.rows,
      };

      const prompt = `
        You are a senior data scientist. Based on the dataset summary and user description, determine:
        1. If the user's goal is ambiguous or lacks a clear target column (note: columns ending with "id", "key", or "PassengerId" are row identifiers and MUST NOT be selected as targets), set "ambiguous" to true and provide exactly 3 clarifying questions in the "questions" array.
        2. If clear, set "ambiguous" to false, and provide:
           - taskType (regression, classification, clustering, time_series, anomaly_detection)
           - targetColumn (must match a column name, MUST NOT be an ID or index column)
           - domain
           - metric
        
        User Description: "${description}"
        Dataset Summary: ${JSON.stringify(datasetSummary)}
        
        Respond ONLY with a JSON object. Example of clear: {"ambiguous": false, "taskType": "regression", "targetColumn": "price", "domain": "real_estate", "metric": "r2"}
        Example of ambiguous: {"ambiguous": true, "questions": ["Are you trying to predict a specific column?", "Is time important?", "What is the primary business metric?"]}
      `;

      const aiResponse = await routeAITask('classification', prompt);
      
      if (aiResponse.includes('⚠️')) {
        throw new Error(aiResponse);
      }

      const jsonStr = aiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      const columns = Object.keys(datasetSummary.types);
      const sensibleDefaultTarget = getSensibleDefaultTarget(columns);
      let parsed: any = {
        taskType: 'classification',
        targetColumn: sensibleDefaultTarget,
        domain: 'general',
        metric: 'accuracy'
      };
      
      try {
        parsed = JSON.parse(jsonStr);
      } catch(e) {
        console.error("Failed to parse AI response", e);
      }

      if (parsed.ambiguous && parsed.questions && parsed.questions.length > 0) {
        setQuestions(parsed.questions);
        setAnswers(new Array(parsed.questions.length).fill(''));
        setIsAnalyzing(false);
        return;
      }

      // Proactively suggest models based on task & target column
      const models = await fetchModelSuggestions(parsed.taskType || 'classification', parsed.targetColumn);
      
      setSelectedTaskType(parsed.taskType || 'classification');
      setSelectedTargetColumn(parsed.targetColumn || sensibleDefaultTarget);
      setSuggestedModels(models);
      setShowEditor(true);

    } catch (error) {
      console.warn("AI analysis failed or rate limited, falling back to local auto-detect", error);
      // Local fallback auto-detection
      const columns = Object.keys(state.dataset.identityCard.types);
      const targetCol = getSensibleDefaultTarget(columns);
      const models = await fetchModelSuggestions('classification', targetCol);
      
      setSelectedTaskType('classification');
      setSelectedTargetColumn(targetCol);
      setSuggestedModels(models);
      setShowEditor(true);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSkip = async () => {
    setIsAnalyzing(true);
    try {
      const columns = Object.keys(state.dataset.identityCard.types);
      const defaultTarget = getSensibleDefaultTarget(columns);
      const models = await fetchModelSuggestions('classification', defaultTarget);
      
      setSelectedTaskType('classification');
      setSelectedTargetColumn(defaultTarget);
      setSuggestedModels(models);
      setShowEditor(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnswersSubmit = () => {
    const combined = `${description}\n\nAnswers to clarifying questions:\n${questions.map((q, i) => `Q: ${q}\nA: ${answers[i]}`).join('\n')}`;
    setDescription(combined);
    setQuestions([]);
  };

  const handleConfirmConfig = () => {
    dispatch({
      type: 'SET_PROBLEM',
      payload: {
        taskType: selectedTaskType,
        targetColumn: selectedTargetColumn,
        domain: 'general',
        metric: selectedTaskType === 'regression' ? 'r2' : 'accuracy',
        userDescription: description || 'Custom setup'
      }
    });

    dispatch({
      type: 'UPDATE_BATTLE_ARENA',
      payload: {
        suggestedModels: suggestedModels,
        individualModelResults: [],
        isRunning: false
      }
    });

    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'arena' });
  };

  const handleRemoveModel = (index: number) => {
    setSuggestedModels(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddModel = () => {
    if (!newModelName.trim()) return;
    setSuggestedModels(prev => [...prev, newModelName.trim()]);
    setNewModelName('');
  };

  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 w-full max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="w-full space-y-8">
        <div className="text-center space-y-4">
          <h2 className="text-4xl font-black text-black uppercase flex items-center justify-center gap-3 drop-shadow-[2px_2px_0_rgba(255,94,91,1)]">
            <div className="p-2 bg-primary brutal-border shadow-[2px_2px_0_0_#000]">
              <Target className="w-8 h-8 text-black" strokeWidth={3} />
            </div>
            Pipeline Architect Setup
          </h2>
          <p className="font-bold text-lg text-gray-800 bg-white inline-block px-4 py-2 brutal-border shadow-[4px_4px_0_0_#000]">
            Customize the task type, target column, and model selection before launching the arena.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {!showEditor ? (
            <motion.div 
              key="setup-form"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="brutal-card bg-white p-8"
            >
              {questions.length > 0 ? (
                <div className="space-y-6">
                  <h3 className="text-2xl font-black text-black uppercase bg-accent inline-block px-4 py-2 brutal-shadow">I need a bit more clarity:</h3>
                  {questions.map((q, idx) => (
                    <div key={idx} className="space-y-2">
                      <label className="text-sm font-bold text-black uppercase">{q}</label>
                      <input
                        type="text"
                        value={answers[idx]}
                        onChange={(e) => {
                          const newAns = [...answers];
                          newAns[idx] = e.target.value;
                          setAnswers(newAns);
                        }}
                        className="w-full bg-gray-50 brutal-border p-4 text-black focus:bg-white focus:outline-none brutal-shadow transition-colors"
                      />
                    </div>
                  ))}
                  <div className="mt-8 flex justify-end">
                    <button
                      onClick={handleAnswersSubmit}
                      className="bg-primary text-black px-8 py-3 brutal-btn hover:bg-accent font-black uppercase text-lg"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. 'I want to predict which customers are going to churn based on their monthly charges and contract type.'"
                    className="w-full bg-gray-50 brutal-border p-6 min-h-[200px] text-black text-lg resize-none focus:outline-none focus:bg-white brutal-shadow transition-colors"
                  />
                  
                  <div className="mt-8 flex justify-between items-center">
                     <button
                      onClick={handleSkip}
                      disabled={isAnalyzing}
                      className="font-bold text-gray-500 hover:text-black uppercase underline decoration-2 underline-offset-4 transition-colors disabled:opacity-50"
                    >
                      Skip & auto-detect
                    </button>
                    <button
                      onClick={handleAnalyze}
                      disabled={!description || isAnalyzing}
                      className="flex items-center gap-3 bg-primary text-black px-8 py-4 text-xl brutal-btn hover:bg-accent disabled:opacity-50 disabled:hover:bg-primary font-black uppercase"
                    >
                      {isAnalyzing ? (
                        <>
                          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                            <Settings className="w-6 h-6" />
                          </motion.div>
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-6 h-6" /> Parse Goal
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="setup-editor"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6"
            >
              {/* Left Column: Task details */}
              <div className="md:col-span-5 space-y-6">
                <div className="brutal-card bg-white p-6 space-y-6 h-full flex flex-col justify-between">
                  <div className="space-y-6">
                    <h3 className="text-xl font-black text-black uppercase border-b-2 border-black pb-2">Task Configuration</h3>
                    
                    {/* Task Type Dropdown */}
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase text-gray-600">Task Type</label>
                      <select 
                        value={selectedTaskType}
                        onChange={(e) => setSelectedTaskType(e.target.value as any)}
                        className="w-full bg-white brutal-border p-3 text-black font-black uppercase focus:outline-none shadow-[2px_2px_0_0_#000] cursor-pointer"
                      >
                        <option value="classification">Classification</option>
                        <option value="regression">Regression</option>
                      </select>
                    </div>

                    {/* Target Column Dropdown */}
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase text-gray-600">Target Column</label>
                      <select 
                        value={selectedTargetColumn}
                        onChange={(e) => setSelectedTargetColumn(e.target.value)}
                        className="w-full bg-white brutal-border p-3 text-black font-black focus:outline-none shadow-[2px_2px_0_0_#000] cursor-pointer"
                      >
                        {Object.keys(state.dataset.identityCard.types).map(col => (
                          <option key={col} value={col}>{col}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button 
                    onClick={handleConfirmConfig}
                    className="w-full flex items-center justify-center gap-2 bg-primary text-black px-6 py-4 brutal-btn hover:bg-accent text-xl font-black uppercase mt-8"
                  >
                    Confirm & Start Arena <ArrowRight className="w-6 h-6" strokeWidth={3} />
                  </button>
                </div>
              </div>

              {/* Right Column: Model Selection Bracket */}
              <div className="md:col-span-7 space-y-6">
                <div className="brutal-card bg-white p-6 flex flex-col h-full justify-between min-h-[400px]">
                  <div className="space-y-6">
                    <div className="flex justify-between items-center border-b-2 border-black pb-2">
                      <h3 className="text-xl font-black text-black uppercase">Tournament Bracket</h3>
                      <span className="text-[10px] font-black uppercase bg-accent px-2 py-0.5 border border-black">
                        {suggestedModels.length} Models Active
                      </span>
                    </div>

                    {/* Model Badges / Cards */}
                    <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                      {suggestedModels.length === 0 && (
                        <div className="py-8 text-center text-gray-400 font-bold italic">
                          No models selected! Add one below to continue.
                        </div>
                      )}
                      {suggestedModels.map((model, idx) => (
                        <div 
                          key={idx} 
                          className="flex justify-between items-center p-3 brutal-border bg-gray-50 hover:bg-white transition-all shadow-[2px_2px_0_0_#000]"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-6 h-6 rounded-full border border-black bg-white flex items-center justify-center text-[10px] font-black text-black shrink-0">
                              {idx + 1}
                            </div>
                            <span className="font-black text-sm uppercase truncate max-w-[200px]">{model}</span>
                          </div>
                          <button 
                            onClick={() => handleRemoveModel(idx)}
                            className="p-1.5 hover:bg-red-100 border border-transparent hover:border-black transition-all shrink-0"
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Add Model Form */}
                  <div className="border-t-2 border-black pt-4 mt-6">
                    <label className="text-xs font-black uppercase text-gray-600 block mb-2">Add Custom Model</label>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={newModelName}
                        onChange={(e) => setNewModelName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddModel()}
                        placeholder="e.g. Random Forest, SVM, AdaBoost..."
                        className="flex-grow brutal-border p-3 text-black text-sm font-bold focus:outline-none focus:bg-gray-50"
                      />
                      <button 
                        onClick={handleAddModel}
                        className="bg-secondary text-black p-3 border-2 border-black font-black hover:bg-primary transition-all shadow-[2px_2px_0_0_#000] hover:-translate-y-0.5 active:translate-y-0 active:shadow-[1px_1px_0_0_#000]"
                      >
                        <Plus className="w-5 h-5" strokeWidth={3} />
                      </button>
                    </div>
                  </div>

                  {/* Curated Predefined Contenders for Quick-Add */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <label className="text-[10px] font-black uppercase text-gray-500 block mb-2">Popular Contenders (Click to Add)</label>
                    <div className="flex flex-wrap gap-2">
                      {(selectedTaskType === 'regression'
                        ? ['Linear Regression', 'Random Forest Regressor', 'Ridge Regression', 'XGBoost Regressor', 'Decision Tree Regressor', 'Gradient Boosting Regressor', 'AdaBoost Regressor']
                        : ['Random Forest', 'Logistic Regression', 'XGBoost', 'Decision Tree Classifier', 'Gradient Boosting Classifier', 'AdaBoost Classifier', 'SVC']
                      ).map((m) => {
                        const isAlreadySelected = suggestedModels.includes(m);
                        return (
                          <button
                            key={m}
                            disabled={isAlreadySelected}
                            onClick={() => setSuggestedModels(prev => [...prev, m])}
                            className={`text-[9px] font-black uppercase px-2.5 py-1.5 border-2 border-black transition-all ${
                              isAlreadySelected
                                ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed opacity-50'
                                : 'bg-white text-black hover:bg-accent hover:-translate-y-0.5 hover:shadow-[1px_1px_0_0_#000] active:translate-y-0'
                            }`}
                          >
                            + {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
