import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Download, Code, FileText, Map, Sparkles, Database, ChevronRight, ChevronLeft, Loader2, Copy, Check, Terminal } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { routeAITask } from '@/ai/aiRouter';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, atomDark, dracula, materialDark, nightOwl } from 'react-syntax-highlighter/dist/esm/styles/prism';

export default function ExportLearn() {
  const { state } = useAppContext();
  const [downloading, setDownloading] = useState(false);
  
  // Phase 4 State
  const [codeStyle, setCodeStyle] = useState<'clean'|'tutorial'|'production'>('clean');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [editorTheme, setEditorTheme] = useState<string>('vscDarkPlus');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [activeCodeTab, setActiveCodeTab] = useState<'pipeline' | 'fastapi' | 'arena'>('pipeline');
  
  const [roadmap, setRoadmap] = useState<string>('');
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false);
  
  const [flashcards, setFlashcards] = useState<{q: string, a: string}[]>([]);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showCards, setShowCards] = useState(false);

  const dataset = state.dataset.cleaned.length > 0 ? state.dataset.cleaned : state.dataset.raw;

  const convertJSONToCSV = (arr: any[]) => {
    if (!arr || arr.length === 0) return '';
    const keys = Object.keys(arr[0]);
    const csvRows = [
      keys.join(','), // Header row
      ...arr.map(row => 
        keys.map(fieldName => {
          const val = row[fieldName];
          const escaped = ('' + (val !== null && val !== undefined ? val : '')).replace(/"/g, '""');
          return `"${escaped}"`;
        }).join(',')
      )
    ];
    return csvRows.join('\n');
  };

  const handleDownloadCSV = () => {
    const csvContent = convertJSONToCSV(dataset);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "datamind_cleaned_dataset.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadRequirements = () => {
    const reqText = `pandas>=1.5.0\nnumpy>=1.22.0\nscikit-learn>=1.0.0\nxgboost>=1.6.0\nfastapi>=0.90.0\nuvicorn>=0.20.0\njoblib>=1.1.0\n`;
    const blob = new Blob([reqText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "requirements.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getFastAPICode = () => {
    const target = state.problem.targetColumn || 'target';
    const modelClass = selectedModel || state.battleArena.winner?.name || 'Random Forest';
    
    return `# Production-ready FastAPI Serving API Endpoint for ${modelClass}
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import pandas as pd
import numpy as np
import joblib
import uvicorn

app = FastAPI(
    title="DataMind AI Local Serving Engine",
    description="Locally deployed FastAPI serving predictions from ${modelClass}",
    version="1.0.0"
)

# Load the trained model artifact
try:
    model = joblib.load("trained_model.joblib")
    label_encoder = None
    try:
        label_encoder = joblib.load("label_encoder.joblib")
    except:
        pass
except Exception as e:
    model = None

@app.get("/")
def health():
    return {
        "status": "online",
        "model_loaded": model is not None,
        "algorithm": "${modelClass}"
    }

class PredictionRequest(BaseModel):
    features: dict

@app.post("/predict")
def predict(request: PredictionRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model artifact is not loaded on server.")
    
    try:
        input_df = pd.DataFrame([request.features])
        if "${target}" in input_df.columns:
            input_df = input_df.drop("${target}", axis=1)
            
        prediction = model.predict(input_df)
        final_prediction = prediction[0]
        
        if label_encoder is not None:
            try:
                final_prediction = label_encoder.inverse_transform(prediction)[0]
            except:
                pass
                
        return {
            "prediction": float(final_prediction) if isinstance(final_prediction, (np.integer, np.floating)) else final_prediction,
            "status": "success"
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
`;
  };

  const handleDownloadFastAPI = () => {
    const apiCode = getFastAPICode();
    const blob = new Blob([apiCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "app.py";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSetup = () => {
    const setupText = `@echo off
echo ===================================================
echo   DataMind AI: Local Environment Setup Builder
echo ===================================================
echo.
echo [1/4] Checking python installation...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: Python is not installed or not in PATH. Please install Python.
    pause
    exit /b
)

echo [2/4] Creating virtual environment (.venv)...
python -m venv .venv
if %errorlevel% neq 0 (
    echo Error: Failed to create virtual environment.
    pause
    exit /b
)

echo [3/4] Activating virtual environment and installing packages...
call .venv\\Scripts\\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo Error: Package installation failed.
    pause
    exit /b
)

echo.
echo ===================================================
echo  Setup Completed Successfully!
echo ===================================================
echo.
echo To run your local ML pipeline script:
echo   > .venv\\Scripts\\activate
echo   > python datamind_pipeline.py
echo.
echo To start your FastAPI inference prediction server:
echo   > python app.py
echo ===================================================
pause
`;
    const blob = new Blob([setupText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "setup.bat";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const generatePDF = () => {
    setDownloading(true);
    try {
      const doc = new jsPDF();
      
      // Title
      doc.setFontSize(22);
      doc.setTextColor(59, 130, 246); // Primary blue
      doc.text("DataMind AI Analysis Report", 20, 20);
      
      doc.setFontSize(12);
      doc.setTextColor(100, 100, 100);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 20, 30);
      
      // Problem Definition
      doc.setFontSize(16);
      doc.setTextColor(20, 20, 20);
      doc.text("1. Executive Summary", 20, 45);
      
      doc.setFontSize(11);
      doc.text(`Task Type: ${state.problem.taskType}`, 20, 55);
      doc.text(`Target Variable: ${state.problem.targetColumn}`, 20, 62);
      doc.text(`Goal: ${state.problem.userDescription || 'N/A'}`, 20, 69);
      
      // Model Results
      doc.setFontSize(16);
      doc.text("2. Model Performance", 20, 85);
      
      const winner = state.battleArena.winner;
      doc.setFontSize(11);
      if (winner) {
        doc.text(`Winning Model: ${winner.name}`, 20, 95);
        doc.text(`Performance Score: ${(winner.score * 100).toFixed(1)}%`, 20, 102);
      } else {
        doc.text("No models run yet.", 20, 95);
      }

      // Feature Importance
      doc.setFontSize(16);
      doc.text("3. Key Insights", 20, 120);
      
      doc.setFontSize(11);
      const feats = state.analysis.featureImportance || [];
      if (feats.length > 0) {
        doc.text("Top Features:", 20, 130);
        feats.slice(0, 3).forEach((f: any, i: number) => {
          doc.text(`- ${f.feature} (Importance: ${f.importance.toFixed(3)})`, 25, 137 + (i * 7));
        });
      } else {
        doc.text("Feature importance not available.", 20, 130);
      }

      doc.save("DataMind_AI_Report.pdf");
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (state.battleArena.winner && !selectedModel) {
      setSelectedModel(state.battleArena.winner.name);
    }
  }, [state.battleArena.winner]);

  useEffect(() => {
    if (selectedModel) {
      generateCode();
    }
  }, [selectedModel, codeStyle]);

  const generateCode = async () => {
    setDownloading(true);
    const targetCol = state.problem.targetColumn || 'target';
    let code = '';
    
    try {
      const prompt = `
        Write Python scikit-learn code for the following task:
        Task: ${state.problem.taskType}
        Target Column: ${targetCol}
        Model: ${selectedModel || state.battleArena.winner?.name || 'Random Forest'}
        Style: ${codeStyle} 
        (If clean: minimal comments. If tutorial: lots of step-by-step explanations. If production: use functions, logging, and try/except blocks).
        Return ONLY valid python code without markdown ticks.
      `;
      const res = await routeAITask('report_generation', prompt);
      code = res.replace(/```python/g, '').replace(/```/g, '').trim();
    } catch (e) {
      code = `# Failed to generate dynamic code due to API error.\n# Fallback provided:\nimport pandas as pd\n# ... (fallback code)`;
    } finally {
      setGeneratedCode(code);
      setDownloading(false);
    }
  };

  const handleDownloadCode = () => {
    let codeStr = '';
    let filename = '';
    
    if (activeCodeTab === 'pipeline') {
      codeStr = generatedCode || '# No code generated';
      filename = `datamind_pipeline_${selectedModel.replace(/\s+/g, '_').toLowerCase()}_${codeStyle}.py`;
    } else if (activeCodeTab === 'fastapi') {
      codeStr = getFastAPICode();
      filename = 'app.py';
    } else {
      codeStr = state.battleArena.code || '# No arena code';
      filename = 'arena_pipeline.py';
    }

    const blob = new Blob([codeStr], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    let codeStr = '';
    if (activeCodeTab === 'pipeline') {
      codeStr = generatedCode;
    } else if (activeCodeTab === 'fastapi') {
      codeStr = getFastAPICode();
    } else {
      codeStr = state.battleArena.code;
    }
    navigator.clipboard.writeText(codeStr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (state.battleArena.winner && !roadmap) {
      generateLearningAssets();
    }
  }, [state.battleArena.winner]);

  const generateLearningAssets = async () => {
    setIsGeneratingRoadmap(true);
    setIsGeneratingCards(true);
    
    try {
      const rmPrompt = `
        Generate a 3-week personalized learning roadmap for a ${state.user.expertiseLevel} in the ${state.problem.domain || 'general'} domain.
        The user just used ${state.battleArena.winner?.name} for ${state.problem.taskType}.
        Provide exactly 3 bullet points, one for each week. Do not use markdown backticks.
      `;
      const rm = await routeAITask('report_generation', rmPrompt);
      setRoadmap(rm);
      
      const fcPrompt = `
        Generate 5 concept flashcards based on ${state.battleArena.winner?.name} and ${state.problem.taskType}.
        Format EXACTLY as a JSON array of objects: [{"q": "question", "a": "answer"}]. Do not use markdown.
      `;
      const fcRes = await routeAITask('report_generation', fcPrompt);
      const cleanFc = fcRes.replace(/```json/g, '').replace(/```/g, '').trim();
      setFlashcards(JSON.parse(cleanFc));
    } catch (e) {
      setRoadmap("Week 1: Understand your model.\nWeek 2: Learn hyperparameter tuning.\nWeek 3: Explore advanced architectures.");
      setFlashcards([{q: "What is Machine Learning?", a: "A way for systems to learn from data."}]);
    } finally {
      setIsGeneratingRoadmap(false);
      setIsGeneratingCards(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-12 items-start">
      {/* Export Section (7 cols) */}
      <div className="lg:col-span-7 brutal-card bg-white p-6 flex flex-col gap-6">
        <div className="border-b-4 border-black pb-4">
          <h3 className="text-3xl font-black text-black uppercase flex items-center gap-2.5">
            <Download className="w-8 h-8 text-black" strokeWidth={3} /> DevOps Deployment Deck
          </h3>
          <p className="text-md font-bold text-gray-700 mt-1">Acquire fully-optimized production scripts, model weights, and container packages.</p>
        </div>

        <div className="space-y-4">
          {/* Executive PDF Report Card */}
          <button 
            onClick={generatePDF}
            disabled={downloading}
            className="w-full flex items-center justify-between p-4 bg-red-50 brutal-border shadow-[4px_4px_0_0_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#000] transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary brutal-border text-black shadow-[2px_2px_0_0_#000]">
                <FileText className="w-6 h-6 animate-pulse" strokeWidth={3} />
              </div>
              <div className="text-left">
                <div className="font-black text-black text-lg uppercase flex items-center gap-2">
                  Executive PDF Report
                  <span className="text-[9px] font-black uppercase tracking-wider bg-primary text-black px-1.5 py-0.5 border border-black rounded-none">AI INSIGHTS</span>
                </div>
                <div className="font-bold text-black text-xs border-t border-black mt-1 pt-0.5">Comprehensive audit, charts, metrics, and deployment instructions</div>
              </div>
            </div>
            <Download className="w-5 h-5 text-black" strokeWidth={3} />
          </button>

          {/* Local deployment packages hub */}
          <div className="pt-4 mt-2">
            <h4 className="font-black text-black text-lg uppercase flex items-center gap-2 mb-3 bg-accent inline-block px-3 py-1.5 brutal-border shadow-[2px_2px_0_0_#000]">
              <Database className="w-5 h-5 text-black" strokeWidth={3} /> Local Deployment Hub
            </h4>
            <p className="text-xs font-bold text-gray-600 mb-4">
              Export everything needed to reconstruct and serve this model in Wirespeed locally.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card 1: Cleaned Dataset */}
              <div 
                onClick={handleDownloadCSV}
                className="p-4 bg-yellow-50 border-2 border-black shadow-[3px_3px_0_0_#000] hover:-translate-y-1 hover:shadow-[5px_5px_0_0_#000] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-black text-xs uppercase text-yellow-800 bg-yellow-200 border border-yellow-500 px-1.5 py-0.5">Audited Dataset</span>
                    <span className="text-[8px] font-black text-gray-500">CSV</span>
                  </div>
                  <h5 className="font-black text-sm uppercase text-black">Cleaned Data</h5>
                  <p className="text-[11px] font-bold text-gray-600 mt-1 leading-snug">Dataset after missing-value imputations and feature pruning.</p>
                </div>
                <span className="text-[11px] font-black uppercase text-black flex items-center gap-1 border-t border-dashed border-black mt-3 pt-2 group-hover:text-primary">
                  Download Dataset <Download className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Card 2: Requirements.txt */}
              <div 
                onClick={handleDownloadRequirements}
                className="p-4 bg-teal-50 border-2 border-black shadow-[3px_3px_0_0_#000] hover:-translate-y-1 hover:shadow-[5px_5px_0_0_#000] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-black text-xs uppercase text-teal-800 bg-teal-200 border border-teal-500 px-1.5 py-0.5">Dependencies</span>
                    <span className="text-[8px] font-black text-gray-500">TXT</span>
                  </div>
                  <h5 className="font-black text-sm uppercase text-black">Pip Config</h5>
                  <p className="text-[11px] font-bold text-gray-600 mt-1 leading-snug">Virtualenv package requirements to install scikit-learn, xgboost...</p>
                </div>
                <span className="text-[11px] font-black uppercase text-black flex items-center gap-1 border-t border-dashed border-black mt-3 pt-2">
                  Download Config <Download className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Card 3: app.py API */}
              <div 
                onClick={handleDownloadFastAPI}
                className="p-4 bg-blue-50 border-2 border-black shadow-[3px_3px_0_0_#000] hover:-translate-y-1 hover:shadow-[5px_5px_0_0_#000] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-black text-xs uppercase text-blue-800 bg-blue-200 border border-blue-500 px-1.5 py-0.5">REST Service</span>
                    <span className="text-[8px] font-black text-gray-500">Python</span>
                  </div>
                  <h5 className="font-black text-sm uppercase text-black">FastAPI app.py</h5>
                  <p className="text-[11px] font-bold text-gray-600 mt-1 leading-snug">Production microservice serving real-time predictions via POST requests.</p>
                </div>
                <span className="text-[11px] font-black uppercase text-black flex items-center gap-1 border-t border-dashed border-black mt-3 pt-2">
                  Download Server <Download className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Card 4: setup.bat Script */}
              <div 
                onClick={handleDownloadSetup}
                className="p-4 bg-orange-50 border-2 border-black shadow-[3px_3px_0_0_#000] hover:-translate-y-1 hover:shadow-[5px_5px_0_0_#000] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-black text-xs uppercase text-orange-800 bg-orange-200 border border-orange-500 px-1.5 py-0.5">Script</span>
                    <span className="text-[8px] font-black text-gray-500">BAT</span>
                  </div>
                  <h5 className="font-black text-sm uppercase text-black">Setup Runner</h5>
                  <p className="text-[11px] font-bold text-gray-600 mt-1 leading-snug">Installs python virtual environment, pip upgrades, and launches server.</p>
                </div>
                <span className="text-[11px] font-black uppercase text-black flex items-center gap-1 border-t border-dashed border-black mt-3 pt-2">
                  Download Setup <Download className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Unified In-App IDE Editor Deck */}
        <div className="pt-6 border-t-4 border-black mt-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
            <h4 className="font-black text-black text-xl uppercase flex items-center gap-2 bg-secondary inline-block px-3 py-1.5 brutal-border shadow-[2px_2px_0_0_#000]">
              <Code className="w-5 h-5 text-black" strokeWidth={3} /> Multi-Agent Code Deck
            </h4>
            
            {/* Editor Config Selectors */}
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <select 
                value={selectedModel} 
                onChange={(e) => setSelectedModel(e.target.value)}
                className="text-[11px] bg-white border-2 border-black px-2 py-1 text-black font-black uppercase shadow-[1.5px_1.5px_0_0_#000] focus:outline-none focus:bg-accent"
              >
                {state.battleArena.winner && (
                  <option value={state.battleArena.winner.name}>🏆 {state.battleArena.winner.name} (Winner)</option>
                )}
                {state.battleArena.models
                  .filter(m => m.name !== state.battleArena.winner?.name)
                  .map(m => (
                    <option key={m.name} value={m.name}>{m.name}</option>
                  ))
                }
              </select>

              <select 
                value={codeStyle} 
                onChange={(e) => setCodeStyle(e.target.value as any)}
                className="text-[11px] bg-white border-2 border-black px-2 py-1 text-black font-black uppercase shadow-[1.5px_1.5px_0_0_#000] focus:outline-none focus:bg-accent"
              >
                <option value="clean">Clean Style</option>
                <option value="tutorial">Tutorial Style</option>
                <option value="production">Production Style</option>
              </select>

              <select 
                value={editorTheme} 
                onChange={(e) => setEditorTheme(e.target.value)}
                className="text-[11px] bg-white border-2 border-black px-2 py-1 text-black font-black uppercase shadow-[1.5px_1.5px_0_0_#000] focus:outline-none focus:bg-accent"
              >
                <option value="vscDarkPlus">VS Code</option>
                <option value="atomDark">Atom</option>
                <option value="dracula">Dracula</option>
                <option value="materialDark">Material</option>
                <option value="nightOwl">Night Owl</option>
              </select>
            </div>
          </div>

          {/* IDE Frame container */}
          <div className="brutal-border bg-black shadow-[6px_6px_0_0_#000] overflow-hidden flex flex-col">
            {/* macOS window title bar with dot buttons */}
            <div className="bg-[#1e1e1e] border-b-2 border-black px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-[#FF5E5B] border border-black shadow-[0.5px_0.5px_0_0_#000]"></span>
                <span className="w-3.5 h-3.5 rounded-full bg-[#FFED66] border border-black shadow-[0.5px_0.5px_0_0_#000]"></span>
                <span className="w-3.5 h-3.5 rounded-full bg-[#00CECB] border border-black shadow-[0.5px_0.5px_0_0_#000]"></span>
              </div>
              <div className="text-xs font-black text-gray-400 uppercase tracking-widest">
                DataMind Code IDE v1.0
              </div>
              <div className="w-12"></div>
            </div>

            {/* Tab Swappers */}
            <div className="bg-[#2d2d2d] border-b-2 border-black flex flex-wrap">
              <button 
                onClick={() => setActiveCodeTab('pipeline')}
                className={`px-4 py-2 text-xs font-black uppercase border-r-2 border-black transition-all flex items-center gap-1.5 ${activeCodeTab === 'pipeline' ? 'bg-[#1e1e1e] text-accent border-b-2 border-b-transparent pt-2.5 pb-2' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
              >
                <Code className="w-3.5 h-3.5" /> datamind_pipeline.py
              </button>
              <button 
                onClick={() => setActiveCodeTab('fastapi')}
                className={`px-4 py-2 text-xs font-black uppercase border-r-2 border-black transition-all flex items-center gap-1.5 ${activeCodeTab === 'fastapi' ? 'bg-[#1e1e1e] text-accent border-b-2 border-b-transparent pt-2.5 pb-2' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
              >
                <Terminal className="w-3.5 h-3.5" /> app.py (FastAPI)
              </button>
              {state.battleArena.code && (
                <button 
                  onClick={() => setActiveCodeTab('arena')}
                  className={`px-4 py-2 text-xs font-black uppercase border-r-2 border-black transition-all flex items-center gap-1.5 ${activeCodeTab === 'arena' ? 'bg-[#1e1e1e] text-accent border-b-2 border-b-transparent pt-2.5 pb-2' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                >
                  <Sparkles className="w-3.5 h-3.5" /> arena_winning.py
                </button>
              )}
            </div>

            {/* Code highlighter viewport */}
            <div className="relative bg-[#1e1e1e] flex-grow">
              {downloading && (
                <div className="absolute inset-0 z-10 bg-black/60 flex items-center justify-center backdrop-blur-xs">
                  <div className="flex items-center gap-3 text-white font-black uppercase text-xs tracking-wider bg-black border-2 border-white px-4 py-3 shadow-[4px_4px_0_0_#fff]">
                    <Loader2 className="w-5 h-5 animate-spin text-accent" /> Generating {codeStyle} {activeCodeTab}...
                  </div>
                </div>
              )}
              
              <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                <button 
                  onClick={handleCopy}
                  className="p-2 bg-white/10 hover:bg-white/20 rounded-md text-white transition-colors border border-transparent hover:border-black shadow-[2px_2px_0_0_rgba(0,0,0,0.4)]"
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
                <button 
                  onClick={handleDownloadCode}
                  className="p-2 bg-primary/80 hover:bg-primary rounded-md text-white transition-all flex items-center gap-1 text-xs border border-black shadow-[2px_2px_0_0_#000]"
                >
                  <Download className="w-4 h-4" /> Save Script
                </button>
              </div>

              <div className="max-h-[350px] overflow-auto text-sm custom-scrollbar">
                <SyntaxHighlighter 
                  language="python" 
                  style={
                    editorTheme === 'atomDark' ? atomDark :
                    editorTheme === 'dracula' ? dracula :
                    editorTheme === 'materialDark' ? materialDark :
                    editorTheme === 'nightOwl' ? nightOwl :
                    vscDarkPlus
                  }
                  customStyle={{ margin: 0, padding: '1.25rem', background: 'transparent' }}
                  showLineNumbers={true}
                >
                  {activeCodeTab === 'pipeline' ? (generatedCode || "# Generating custom training script...") :
                   activeCodeTab === 'fastapi' ? getFastAPICode() :
                   (state.battleArena.code || "# Arena engine script not loaded")}
                </SyntaxHighlighter>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Learning Section (5 cols) */}
      <div className="lg:col-span-5 brutal-card bg-accent p-6 flex flex-col relative h-full">
        <div className="mb-6 border-b-4 border-black pb-4 relative z-10">
          <h3 className="text-3xl font-black text-black uppercase flex items-center gap-2">
            <Map className="w-8 h-8 text-black" strokeWidth={3} /> Agentic DevOps Academy
          </h3>
          <p className="text-md font-bold text-black mt-1">Master deployment, latency tuning, and inference architectures.</p>
        </div>

        <div className="flex-grow space-y-6 relative z-10">
          {/* Personalized Milestones */}
          <div className="bg-white brutal-border p-5 shadow-[4px_4px_0_0_#000]">
            <h4 className="font-black text-xl uppercase text-black flex items-center gap-2 mb-4 border-b-2 border-black pb-2">
              <Sparkles className="w-5 h-5 text-primary" strokeWidth={3} /> Structured Syllabus
            </h4>
            {isGeneratingRoadmap ? (
              <div className="flex items-center justify-center gap-3 text-black font-black uppercase py-8">
                <Loader2 className="w-7 h-7 animate-spin text-primary" strokeWidth={3} />
                <span className="text-sm tracking-wider">Compiling expert learning deck...</span>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="font-bold text-black text-sm mb-3">
                  Tailored for your active <span className="bg-primary px-1.5 py-0.5 border border-black uppercase text-xs font-black">{state.battleArena.winner?.name || 'ML Algorithm'}</span> implementation and <span className="bg-secondary px-1.5 py-0.5 border border-black uppercase text-xs font-black">{state.user.expertiseLevel}</span> level:
                </p>
                <div className="space-y-3.5">
                  {roadmap.split('\n').filter(line => line.trim().length > 0).map((line, idx) => {
                    const cleanLine = line.replace(/^(Week \d+:|-|\*|\d+\.)\s*/i, '').trim();
                    const weekLabel = line.match(/^(Week \d+)/i)?.[1] || `Week ${idx + 1}`;
                    return (
                      <div key={idx} className="flex gap-3 p-3 bg-gray-50 border-2 border-black shadow-[2px_2px_0_0_#000] hover:-translate-y-0.5 transition-transform">
                        <div className="w-10 h-10 shrink-0 bg-accent border-2 border-black flex items-center justify-center font-black text-xs shadow-[1px_1px_0_0_#000] uppercase text-black">
                          W{idx + 1}
                        </div>
                        <div className="flex-grow min-w-0">
                          <span className="text-[8px] font-black uppercase tracking-widest text-primary bg-red-50 border border-primary px-1.5 py-0.5">{weekLabel}</span>
                          <p className="font-bold text-black mt-1 text-xs md:text-sm leading-snug">{cleanLine}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Flashcard Flip Arena */}
          {!showCards ? (
            <button 
              onClick={() => setShowCards(true)}
              disabled={isGeneratingCards || flashcards.length === 0}
              className="w-full py-4 bg-primary text-black font-black uppercase text-lg brutal-btn flex items-center justify-center gap-3 disabled:opacity-50 hover:bg-white transition-colors cursor-pointer"
            >
              Open Interactive Flashcards <ArrowRight className="w-5 h-5 text-black animate-bounce" strokeWidth={3} />
            </button>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <span className="text-xs font-black uppercase text-black bg-white px-2 py-1 border-2 border-black shadow-[1px_1px_0_0_#000]">⚔️ Active Drill Arena</span>
                <span className="text-xs font-black text-black">{currentCardIdx + 1} / {flashcards.length} Drill</span>
              </div>
              
              <div 
                onClick={() => setIsFlipped(!isFlipped)}
                className="w-full h-44 relative perspective-1000 cursor-pointer group"
              >
                <div className={`w-full h-full duration-500 preserve-3d relative ${isFlipped ? 'rotate-y-180' : ''}`}>
                  {/* Front */}
                  <div className="absolute w-full h-full backface-hidden bg-secondary brutal-border p-6 flex flex-col items-center justify-center text-center shadow-[5px_5px_0_0_#000] hover:scale-[1.01] transition-transform">
                    <span className="absolute top-2 right-4 text-xs text-black font-black uppercase bg-white border border-black px-1.5 py-0.5 shadow-[1px_1px_0_0_#000]">QUESTION</span>
                    <p className="text-black font-black text-base uppercase leading-snug px-4">{flashcards[currentCardIdx]?.q}</p>
                    <p className="text-black font-bold absolute bottom-2.5 bg-white text-[10px] uppercase px-2 py-0.5 border border-black shadow-[1px_1px_0_0_#000]">Click to reveal answer</p>
                  </div>
                  {/* Back */}
                  <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-white brutal-border p-6 flex flex-col items-center justify-center text-center shadow-[5px_5px_0_0_#000]">
                    <span className="absolute top-2 right-4 text-xs text-black font-black uppercase bg-[#FF5E5B] border border-black px-1.5 py-0.5 text-white shadow-[1px_1px_0_0_#000]">ANSWER</span>
                    <p className="text-black font-bold text-sm md:text-base leading-snug px-3">{flashcards[currentCardIdx]?.a}</p>
                    <p className="text-[9px] font-black uppercase text-gray-500 mt-3">Click to see question</p>
                  </div>
                </div>
              </div>

              {/* Flashcard controls */}
              <div className="flex justify-between items-center px-3 bg-white py-2 brutal-border shadow-[2px_2px_0_0_#000]">
                <button 
                  onClick={(e) => { e.stopPropagation(); setCurrentCardIdx(prev => Math.max(0, prev - 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === 0}
                  className="p-2 bg-secondary text-black brutal-btn disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" strokeWidth={3} />
                </button>
                <div className="flex gap-1.5">
                  {flashcards.map((_, i) => (
                    <span 
                      key={i} 
                      className={`w-2.5 h-2.5 border border-black transition-all ${i === currentCardIdx ? 'bg-primary scale-110' : 'bg-gray-200'}`}
                    />
                  ))}
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); setCurrentCardIdx(prev => Math.min(flashcards.length - 1, prev + 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === flashcards.length - 1}
                  className="p-2 bg-secondary text-black brutal-btn disabled:opacity-50 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" strokeWidth={3} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Inline ArrowRight since it was missing in imports
const ArrowRight = ({ className, strokeWidth = 2 }: { className?: string, strokeWidth?: number }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
);
