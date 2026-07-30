import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Sparkles, ArrowRight, CheckCircle2, Bot, Sliders, AlertCircle, RefreshCw } from 'lucide-react';

interface RecommendedTask {
  title: string;
  description: string;
  targetColumn: string;
  taskType: 'classification' | 'regression' | 'time_series' | 'anomaly_detection';
}

export default function ProblemSetup() {
  const { state, dispatch } = useAppContext();
  const [description, setDescription] = useState(state.problem.userDescription || '');
  const [isDetecting, setIsDetecting] = useState(false);

  const initialTaskType = (
    state.problem.taskType === 'regression' || 
    state.problem.taskType === 'classification' ||
    state.problem.taskType === 'time_series' ||
    state.problem.taskType === 'anomaly_detection'
  )
    ? state.problem.taskType
    : 'classification';

  // Custom manual configuration overrides
  const [isManual, setIsManual] = useState(state.problem.targetColumn !== null);
  const [selectedTaskType, setSelectedTaskType] = useState<'classification' | 'regression' | 'time_series' | 'anomaly_detection'>(initialTaskType);
  const [selectedTargetColumn, setSelectedTargetColumn] = useState(state.problem.targetColumn || '');

  const [recommendedTasks, setRecommendedTasks] = useState<RecommendedTask[]>(
    state.problem.targetColumn
      ? [
          {
            title: "Locked Objective",
            description: state.problem.userDescription || '',
            targetColumn: state.problem.targetColumn,
            taskType: initialTaskType
          }
        ]
      : []
  );
  const [selectedTask, setSelectedTask] = useState<RecommendedTask | null>(
    state.problem.targetColumn
      ? {
          title: "Locked Objective",
          description: state.problem.userDescription || '',
          targetColumn: state.problem.targetColumn,
          taskType: initialTaskType
        }
      : null
  );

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

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    try {
      const columns = Object.keys(state.dataset.identityCard.types);
      const sample = state.dataset.raw.slice(0, 3);

      const datasetSummary = {
        columns: columns,
        types: state.dataset.identityCard.types,
        rowCount: state.dataset.identityCard.rows,
        sample: sample
      };

      const prompt = `
        You are an expert AutoML Data Scientist. Analyze this dataset:
        Columns and types: ${JSON.stringify(datasetSummary.types)}
        Sample rows: ${JSON.stringify(datasetSummary.sample)}

        Recommend exactly 3 highly relevant and interesting predictive machine learning tasks that can be performed on this dataset.
        For each task, return:
        1. A brief title (e.g. "Species Prediction", "Tenure Estimation", "Weekly Sales Forecast", "Transaction Anomaly Scan")
        2. A clear business goal description (what it predicts and why it matters)
        3. The targetColumn (must be an exact column name from the list of columns. DO NOT pick ID columns or index columns ending with "id", "key", or "PassengerId")
        4. The taskType ('classification', 'regression', 'time_series', or 'anomaly_detection')

        Return ONLY a JSON array of exactly 3 objects. Do not wrap in markdown blocks, do not return any explanations outside the JSON.
        Format:
        [
          {
            "title": "...",
            "description": "...",
            "targetColumn": "...",
            "taskType": "classification" | "regression" | "time_series" | "anomaly_detection"
          }
        ]
      `;

      const aiResponse = await routeAITask('model_selection', prompt);

      if (aiResponse.includes('⚠️')) {
        throw new Error(aiResponse);
      }

      const cleanRes = aiResponse.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
      const parsed: RecommendedTask[] = JSON.parse(cleanRes);

      if (Array.isArray(parsed) && parsed.length > 0) {
        setRecommendedTasks(parsed);
        // Pre-select the first recommendation
        setSelectedTask(parsed[0]);
        setSelectedTaskType(parsed[0].taskType);
        setSelectedTargetColumn(parsed[0].targetColumn);
        setDescription(parsed[0].description);
        setIsManual(false);
      } else {
        throw new Error("Invalid format received");
      }

    } catch (error) {
      console.warn("AI task detection failed or rate limited, falling back to local auto-detect", error);
      // Local fallback auto-detection
      const columns = Object.keys(state.dataset.identityCard.types);
      const defaultTarget = getSensibleDefaultTarget(columns);
      const isNumeric = state.dataset.identityCard.types[defaultTarget] === 'number';

      const fallbackList: RecommendedTask[] = [
        {
          title: "Standard Predictive Modeling",
          description: `Predict the values of column "${defaultTarget}" based on all other dataset features to draw key operational predictions.`,
          targetColumn: defaultTarget,
          taskType: isNumeric ? 'regression' : 'classification'
        },
        {
          title: "Custom Goal Modeling",
          description: "Define a custom business goal and customize column dependencies to suit specialized target predictions.",
          targetColumn: columns[0] || defaultTarget,
          taskType: 'classification'
        }
      ];
      setRecommendedTasks(fallbackList);
      setSelectedTask(fallbackList[0]);
      setSelectedTaskType(fallbackList[0].taskType);
      setSelectedTargetColumn(fallbackList[0].targetColumn);
      setDescription(fallbackList[0].description);
      setIsManual(false);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleSelectRecommendation = (task: RecommendedTask) => {
    setSelectedTask(task);
    setSelectedTaskType(task.taskType);
    setSelectedTargetColumn(task.targetColumn);
    setDescription(task.description);
    setIsManual(false);
  };

  const handleManualToggle = () => {
    setIsManual(true);
    setSelectedTask(null);
    const columns = Object.keys(state.dataset.identityCard.types);
    if (!selectedTargetColumn) {
      setSelectedTargetColumn(getSensibleDefaultTarget(columns));
    }
  };

  const handleConfirmConfig = () => {
    const finalTarget = isManual ? selectedTargetColumn : (selectedTask?.targetColumn || getSensibleDefaultTarget(Object.keys(state.dataset.identityCard.types)));
    const finalType = isManual ? selectedTaskType : (selectedTask?.taskType || 'classification');
    const finalDesc = isManual ? (description || 'Custom manual predictive task') : (selectedTask?.description || 'Auto-detected target modeling task');

    dispatch({
      type: 'SET_PROBLEM',
      payload: {
        taskType: finalType,
        targetColumn: finalTarget,
        domain: 'general',
        metric: (finalType === 'regression' || finalType === 'time_series') ? 'r2' : 'accuracy',
        userDescription: finalDesc
      }
    });

    dispatch({ type: 'SET_WORKFLOW_STEP', payload: 'cleaning' });
  };

  const columns = Object.keys(state.dataset.identityCard.types);

  return (
    <div className="flex flex-col items-center justify-center py-6 px-4 w-full max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="w-full space-y-8">

        {/* Title block */}
        <div className="text-center md:text-left border-4 border-black p-6 bg-primary text-black brutal-shadow mb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-black uppercase flex items-center gap-3 justify-center md:justify-start">
              <Bot className="w-8 h-8" strokeWidth={3} /> 🤖 Task Architect Agent
            </h2>
            <p className="font-bold mt-2 text-sm md:text-base">
              Define your predictive machine learning target and establish a clear business modeling objective.
            </p>
          </div>
          <button
            onClick={handleAutoDetect}
            disabled={isDetecting}
            className="bg-accent text-black font-black uppercase px-6 py-3 border-4 border-black shadow-[4px_4px_0_0_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#000] active:translate-y-0 transition-all text-xs md:text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer animate-pulse hover:animate-none"
          >
            {isDetecting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Auto-Detecting...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Auto-Detect Business Goals
              </>
            )}
          </button>
        </div>

        {/* Setup container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Main selection panels */}
          <div className="lg:col-span-8 space-y-6">

            {/* Auto Detected Tasks list */}
            {recommendedTasks.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-black uppercase text-black flex items-center gap-2">
                  <Bot className="w-5 h-5 text-primary" /> Auto-Detected Modeling Goals
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {recommendedTasks.map((task, idx) => {
                    const isSelected = selectedTask?.title === task.title;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleSelectRecommendation(task)}
                        className={`brutal-card p-4 cursor-pointer transition-all hover:-translate-y-1 flex flex-col justify-between h-full min-h-[180px] ${isSelected
                            ? 'bg-accent border-black shadow-[4px_4px_0_0_#000]'
                            : 'bg-white border-black hover:bg-gray-50 shadow-[2px_2px_0_0_#000]'
                          }`}
                      >
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black uppercase tracking-wider bg-black text-white px-2 py-0.5 border border-black">
                              {task.taskType}
                            </span>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-black" fill="#A1E887" />}
                          </div>
                          <h4 className="font-black text-sm uppercase text-black mb-1.5">{task.title}</h4>
                          <p className="text-[11px] font-bold text-gray-700 leading-tight">
                            {task.description}
                          </p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-black/10 flex justify-between items-center text-[10px] font-black uppercase">
                          <span className="text-gray-500">Target Column:</span>
                          <span className="bg-white px-1.5 py-0.5 border border-black text-black">
                            {task.targetColumn}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Manual Configuration Overrides */}
            <div className={`brutal-card p-6 ${isManual ? 'bg-white' : 'bg-gray-50 opacity-90'}`}>
              <div className="flex justify-between items-center border-b-2 border-black pb-2 mb-4">
                <h3 className="text-lg font-black uppercase text-black flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-accent" /> Custom Setup Override
                </h3>
                <button
                  onClick={handleManualToggle}
                  className={`text-xs font-black uppercase px-3 py-1.5 border-2 border-black shadow-[2px_2px_0_0_#000] cursor-pointer ${isManual ? 'bg-accent text-black' : 'bg-white hover:bg-accent'
                    }`}
                >
                  Configure Manually
                </button>
              </div>

              {isManual ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Task Type Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase text-gray-700">Predictive Task Type</label>
                    <select
                      value={selectedTaskType}
                      onChange={(e) => setSelectedTaskType(e.target.value as any)}
                      className="w-full bg-white brutal-border p-3 text-sm text-black font-black uppercase cursor-pointer focus:outline-none shadow-[2px_2px_0_0_#000]"
                    >
                      <option value="classification">Classification (Predict discrete category)</option>
                      <option value="regression">Regression (Predict continuous numeric value)</option>
                      <option value="time_series">Time Series Forecasting (Predict sequential timeline steps)</option>
                      <option value="anomaly_detection">Anomaly Detection (Identify outliers/novelties)</option>
                    </select>
                  </div>

                  {/* Target Column Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase text-gray-700">Target Modeling Column</label>
                    <select
                      value={selectedTargetColumn}
                      onChange={(e) => setSelectedTargetColumn(e.target.value)}
                      className="w-full bg-white brutal-border p-3 text-sm text-black font-black focus:outline-none shadow-[2px_2px_0_0_#000] cursor-pointer"
                    >
                      {columns.map(col => (
                        <option key={col} value={col}>{col.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>

                  {/* Textarea description */}
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-xs font-black uppercase text-gray-700">Custom Business Goal Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. Predict customer tenure based on contract types and internet configurations..."
                      className="w-full bg-white brutal-border p-3 min-h-[80px] text-xs font-bold text-black focus:outline-none shadow-[2px_2px_0_0_#000]"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-gray-500 font-bold italic text-xs">
                  {recommendedTasks.length > 0
                    ? "Currently using one of the Gemini auto-detected business goals above."
                    : "Click \"Auto-Detect Business Goals\" at the top right, or click \"Configure Manually\" to type custom parameters."
                  }
                </div>
              )}
            </div>

          </div>

          {/* Right sidebar review card */}
          <div className="lg:col-span-4 space-y-6">

            {/* Active objective summary */}
            <div className="brutal-card bg-white p-6 space-y-6">
              <h3 className="text-lg font-black uppercase text-black border-b-2 border-black pb-2 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" /> Locked Objective
              </h3>

              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-gray-500 block">Target Variable</span>
                  <div className="bg-primary/20 text-black px-3 py-2 brutal-border font-black text-sm uppercase">
                    🎯 {isManual ? selectedTargetColumn : (selectedTask?.targetColumn || 'None Selected')}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-gray-500 block">Objective Mode</span>
                  <div className="bg-accent/20 text-black px-3 py-2 brutal-border font-black text-sm uppercase">
                    🧬 {isManual ? selectedTaskType : (selectedTask?.taskType || 'None Selected')}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-gray-500 block">Goal Narrative</span>
                  <p className="text-xs font-bold text-gray-700 leading-relaxed border-l-4 border-black pl-3 py-1">
                    {description || 'Provide a goal description or use Gemini Auto-Detect.'}
                  </p>
                </div>
              </div>

              <button
                onClick={handleConfirmConfig}
                disabled={!isManual && !selectedTask}
                className="w-full flex items-center justify-center gap-2 bg-primary text-black px-6 py-4 brutal-btn hover:bg-accent disabled:opacity-50 disabled:hover:bg-primary text-base font-black uppercase shadow-[3px_3px_0_0_#000]"
              >
                Lock Goal & Proceed <ArrowRight className="w-5 h-5" strokeWidth={3} />
              </button>
            </div>

            {/* Hint alert */}
            <div className="bg-blue-50 border-2 border-black p-4 flex gap-3 brutal-shadow-sm">
              <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-xs font-bold text-blue-900 leading-tight">
                <p className="font-black uppercase mb-1">Auto-Detect Tip</p>
                Gemini reads your data columns and sample rows to propose exactly 3 business modeling goals. Choose any recommendation, or modify it under manual config!
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
