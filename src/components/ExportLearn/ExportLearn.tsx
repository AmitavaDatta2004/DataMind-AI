import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Download, Code, FileText, Map, Sparkles, Database, ChevronRight, ChevronLeft, Loader2, Copy, Check } from 'lucide-react';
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
  
  const [roadmap, setRoadmap] = useState<string>('');
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false);
  
  const [flashcards, setFlashcards] = useState<{q: string, a: string}[]>([]);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showCards, setShowCards] = useState(false);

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
    const blob = new Blob([generatedCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `datamind_pipeline_${selectedModel.replace(/\s+/g, '_').toLowerCase()}_${codeStyle}.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedCode);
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full pb-8">
      {/* Export Section */}
      <div className="brutal-card bg-white p-6 flex flex-col">
        <div className="mb-6 border-b-4 border-black pb-4">
          <h3 className="text-3xl font-black text-black uppercase flex items-center gap-2">
            <Download className="w-8 h-8 text-black" strokeWidth={3} /> Export Assets
          </h3>
          <p className="text-lg font-bold text-gray-800 mt-2">Download your results and code to take them offline.</p>
        </div>

        <div className="space-y-6 flex-grow">
          <button 
            onClick={generatePDF}
            disabled={downloading}
            className="w-full flex items-center justify-between p-6 bg-white brutal-border shadow-[4px_4px_0_0_#000] hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#000] transition-all group hover:bg-primary"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-500 brutal-border text-black shadow-[2px_2px_0_0_#000]">
                <FileText className="w-6 h-6" strokeWidth={3} />
              </div>
              <div className="text-left">
                <div className="font-black text-black text-xl uppercase">Executive PDF Report</div>
                <div className="font-bold text-black border-t-2 border-black pt-1">Includes metrics, charts, and AI insights</div>
              </div>
            </div>
            <Download className="w-6 h-6 text-black" strokeWidth={3} />
          </button>

          <div className="pt-6 border-t-4 border-black mt-6">
            <h4 className="font-black text-black text-xl uppercase flex items-center gap-2 mb-4 bg-accent inline-block px-4 py-2 brutal-shadow">
              <Code className="w-6 h-6 text-black" strokeWidth={3} /> In-App Code Editor
            </h4>
            
            <div className="flex flex-col md:flex-row gap-2 mb-6">
              <select 
                value={selectedModel} 
                onChange={(e) => setSelectedModel(e.target.value)}
                className="flex-1 bg-white brutal-border p-3 text-black font-bold focus:outline-none focus:bg-accent brutal-shadow transition-colors"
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
                className="flex-1 bg-white brutal-border p-3 text-black font-bold focus:outline-none focus:bg-accent brutal-shadow transition-colors"
              >
                <option value="clean">Clean Style</option>
                <option value="tutorial">Tutorial Style</option>
                <option value="production">Production Style</option>
              </select>

              <select 
                value={editorTheme} 
                onChange={(e) => setEditorTheme(e.target.value)}
                className="flex-1 bg-white brutal-border p-3 text-black font-bold focus:outline-none focus:bg-accent brutal-shadow transition-colors"
              >
                <option value="vscDarkPlus">VS Code Dark</option>
                <option value="atomDark">Atom Dark</option>
                <option value="dracula">Dracula</option>
                <option value="materialDark">Material Dark</option>
                <option value="nightOwl">Night Owl</option>
              </select>
            </div>

            <div className="relative brutal-border bg-black shadow-[6px_6px_0_0_#000]">
              {downloading && (
                <div className="absolute inset-0 z-10 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                  <div className="flex items-center gap-3 text-white">
                    <Loader2 className="w-6 h-6 animate-spin" /> Generating {codeStyle} code for {selectedModel}...
                  </div>
                </div>
              )}
              
              <div className="absolute top-2 right-2 flex items-center gap-2 z-20">
                <button 
                  onClick={handleCopy}
                  className="p-2 bg-white/10 hover:bg-white/20 rounded-md text-white transition-colors"
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
                <button 
                  onClick={handleDownloadCode}
                  className="p-2 bg-primary/80 hover:bg-primary rounded-md text-white transition-colors flex items-center gap-1 text-xs"
                >
                  <Download className="w-4 h-4" /> Save .py
                </button>
              </div>

              <div className="max-h-[300px] overflow-auto text-sm">
                <SyntaxHighlighter 
                  language="python" 
                  style={
                    editorTheme === 'atomDark' ? atomDark :
                    editorTheme === 'dracula' ? dracula :
                    editorTheme === 'materialDark' ? materialDark :
                    editorTheme === 'nightOwl' ? nightOwl :
                    vscDarkPlus
                  }
                  customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
                  showLineNumbers={true}
                >
                  {generatedCode || "# Select a model to view code"}
                </SyntaxHighlighter>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Learning Section */}
      <div className="brutal-card bg-accent p-6 flex flex-col relative">
        <div className="mb-6 border-b-4 border-black pb-4 relative z-10">
          <h3 className="text-3xl font-black text-black uppercase flex items-center gap-2">
            <Map className="w-8 h-8 text-black" strokeWidth={3} /> Personalized Learning
          </h3>
          <p className="text-lg font-bold text-black mt-2">Your roadmap based on this session.</p>
        </div>

        <div className="flex-grow space-y-6 relative z-10">
          <div className="bg-white brutal-border p-6 shadow-[4px_4px_0_0_#000]">
            <h4 className="font-black text-2xl uppercase text-black flex items-center gap-2 mb-4 border-b-2 border-black pb-2">
              <Sparkles className="w-6 h-6 text-primary" strokeWidth={3} /> Next Steps for You
            </h4>
            {isGeneratingRoadmap ? (
              <div className="flex items-center gap-2 text-black font-bold uppercase py-4">
                <Loader2 className="w-6 h-6 animate-spin" /> Crafting your custom syllabus...
              </div>
            ) : (
              <>
                <p className="font-bold text-black leading-relaxed mb-4 text-lg">
                  Based on your use of <span className="bg-primary px-1">{state.battleArena.winner?.name || 'Machine Learning'}</span> and your <span className="bg-secondary px-1">{state.user.expertiseLevel}</span> expertise:
                </p>
                <div className="text-black font-bold space-y-2 whitespace-pre-wrap text-lg bg-gray-50 p-4 brutal-border">
                  {roadmap}
                </div>
              </>
            )}
          </div>

          {!showCards ? (
            <button 
              onClick={() => setShowCards(true)}
              disabled={isGeneratingCards || flashcards.length === 0}
              className="w-full py-4 bg-primary text-black font-black uppercase text-xl brutal-btn flex items-center justify-center gap-3 disabled:opacity-50"
            >
              Open Interactive Flashcards <ArrowRight className="w-6 h-6 text-black" strokeWidth={3} />
            </button>
          ) : (
            <div className="flex flex-col gap-6">
              <div 
                onClick={() => setIsFlipped(!isFlipped)}
                className="w-full h-48 relative perspective-1000 cursor-pointer group"
              >
                <div className={`w-full h-full duration-500 preserve-3d relative ${isFlipped ? 'rotate-y-180' : ''}`}>
                  {/* Front */}
                  <div className="absolute w-full h-full backface-hidden bg-primary brutal-border p-8 flex flex-col items-center justify-center text-center shadow-[6px_6px_0_0_#000]">
                    <span className="absolute top-2 right-4 text-xl text-black font-black uppercase border-b-4 border-black">Q</span>
                    <p className="text-black font-black text-2xl uppercase">{flashcards[currentCardIdx]?.q}</p>
                    <p className="text-black font-bold absolute bottom-3 bg-white px-2 py-1 brutal-border">Click to flip</p>
                  </div>
                  {/* Back */}
                  <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-white brutal-border p-8 flex items-center justify-center text-center shadow-[6px_6px_0_0_#000]">
                    <span className="absolute top-2 right-4 text-xl text-black font-black uppercase border-b-4 border-black">A</span>
                    <p className="text-black font-bold text-xl">{flashcards[currentCardIdx]?.a}</p>
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center px-4 bg-white py-2 brutal-border shadow-[2px_2px_0_0_#000]">
                <button 
                  onClick={() => { setCurrentCardIdx(prev => Math.max(0, prev - 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === 0}
                  className="p-3 bg-secondary text-black brutal-btn disabled:opacity-50"
                >
                  <ChevronLeft className="w-6 h-6" strokeWidth={3} />
                </button>
                <span className="text-xl font-black text-black">{currentCardIdx + 1} / {flashcards.length}</span>
                <button 
                  onClick={() => { setCurrentCardIdx(prev => Math.min(flashcards.length - 1, prev + 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === flashcards.length - 1}
                  className="p-3 bg-secondary text-black brutal-btn disabled:opacity-50"
                >
                  <ChevronRight className="w-6 h-6" strokeWidth={3} />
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
