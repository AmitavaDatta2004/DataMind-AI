import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Download, Code, FileText, Map, Sparkles, Database, ChevronRight, ChevronLeft, Loader2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { routeAITask } from '@/ai/aiRouter';

export default function ExportLearn() {
  const { state } = useAppContext();
  const [downloading, setDownloading] = useState(false);
  
  // Phase 4 State
  const [codeStyle, setCodeStyle] = useState<'clean'|'tutorial'|'production'>('clean');
  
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

  const generateCode = async () => {
    setDownloading(true);
    const targetCol = state.problem.targetColumn || 'target';
    let code = '';
    
    try {
      const prompt = `
        Write Python scikit-learn code for the following task:
        Task: ${state.problem.taskType}
        Target Column: ${targetCol}
        Winning Model: ${state.battleArena.winner?.name || 'Random Forest'}
        Style: ${codeStyle} 
        (If clean: minimal comments. If tutorial: lots of step-by-step explanations. If production: use functions, logging, and try/except blocks).
        Return ONLY valid python code without markdown ticks.
      `;
      const res = await routeAITask('report_generation', prompt);
      code = res.replace(/```python/g, '').replace(/```/g, '').trim();
    } catch (e) {
      code = `# Failed to generate dynamic code due to API error.\n# Fallback provided:\nimport pandas as pd\n# ... (fallback code)`;
    } finally {
      setDownloading(false);
    }
    
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `datamind_pipeline_${codeStyle}.py`;
    a.click();
    URL.revokeObjectURL(url);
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full pb-8">
      {/* Export Section */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col">
        <div className="mb-6">
          <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Download className="w-6 h-6 text-primary" /> Export Assets
          </h3>
          <p className="text-sm text-gray-400 mt-1">Download your results and code to take them offline.</p>
        </div>

        <div className="space-y-4 flex-grow">
          <button 
            onClick={generatePDF}
            disabled={downloading}
            className="w-full flex items-center justify-between p-4 bg-secondary/50 hover:bg-secondary border border-border hover:border-primary/50 rounded-xl transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-red-500/10 text-red-500 rounded-lg group-hover:bg-red-500 group-hover:text-white transition-colors">
                <FileText className="w-6 h-6" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-foreground">Executive PDF Report</div>
                <div className="text-xs text-gray-400">Includes metrics, charts, and AI insights</div>
              </div>
            </div>
            <Download className="w-5 h-5 text-gray-500 group-hover:text-primary transition-colors" />
          </button>

          <div className="flex items-center gap-2 mb-2">
            <select 
              value={codeStyle} 
              onChange={(e) => setCodeStyle(e.target.value as any)}
              className="bg-secondary border border-border rounded-lg p-2 text-sm text-foreground focus:outline-none"
            >
              <option value="clean">Clean Style</option>
              <option value="tutorial">Tutorial Style</option>
              <option value="production">Production Style</option>
            </select>
          </div>
          <button 
            onClick={generateCode}
            disabled={downloading}
            className="w-full flex items-center justify-between p-4 bg-secondary/50 hover:bg-secondary border border-border hover:border-primary/50 rounded-xl transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg group-hover:bg-blue-500 group-hover:text-white transition-colors">
                {downloading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Code className="w-6 h-6" />}
              </div>
              <div className="text-left">
                <div className="font-semibold text-foreground">Python Pipeline Code</div>
                <div className="text-xs text-gray-400">Dynamic script in {codeStyle} style</div>
              </div>
            </div>
            <Download className="w-5 h-5 text-gray-500 group-hover:text-primary transition-colors" />
          </button>

          <button 
            className="w-full flex items-center justify-between p-4 bg-secondary/50 hover:bg-secondary border border-border hover:border-primary/50 rounded-xl transition-all group opacity-50 cursor-not-allowed"
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-green-500/10 text-green-500 rounded-lg">
                <Database className="w-6 h-6" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-foreground">Cleaned Dataset</div>
                <div className="text-xs text-gray-400">Auto-fixed CSV (Coming soon)</div>
              </div>
            </div>
            <Download className="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </div>

      {/* Learning Section */}
      <div className="bg-card border border-border rounded-2xl p-6 flex flex-col relative overflow-hidden">
        {/* Decorative background element */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent/10 rounded-full blur-3xl"></div>

        <div className="mb-6 relative z-10">
          <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Map className="w-6 h-6 text-accent" /> Personalized Learning
          </h3>
          <p className="text-sm text-gray-400 mt-1">Your roadmap based on this session.</p>
        </div>

        <div className="flex-grow space-y-4 relative z-10">
          <div className="bg-secondary/80 border border-border p-5 rounded-xl">
            <h4 className="font-semibold text-accent flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4" /> Next Steps for You
            </h4>
            {isGeneratingRoadmap ? (
              <div className="flex items-center gap-2 text-gray-400 text-sm py-4">
                <Loader2 className="w-4 h-4 animate-spin" /> Crafting your custom syllabus...
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-300 leading-relaxed mb-4">
                  Based on your use of <strong>{state.battleArena.winner?.name || 'Machine Learning'}</strong> and your <strong>{state.user.expertiseLevel}</strong> expertise:
                </p>
                <div className="text-sm text-gray-400 space-y-2 whitespace-pre-wrap">
                  {roadmap}
                </div>
              </>
            )}
          </div>

          {!showCards ? (
            <button 
              onClick={() => setShowCards(true)}
              disabled={isGeneratingCards || flashcards.length === 0}
              className="w-full py-3 bg-gradient-to-r from-secondary to-secondary border border-border hover:border-accent/50 text-foreground font-medium rounded-xl transition-all flex items-center justify-center gap-2 group disabled:opacity-50"
            >
              Open Interactive Flashcards <ArrowRight className="w-4 h-4 text-gray-500 group-hover:text-accent transition-colors" />
            </button>
          ) : (
            <div className="flex flex-col gap-4">
              <div 
                onClick={() => setIsFlipped(!isFlipped)}
                className="w-full h-40 relative perspective-1000 cursor-pointer group"
              >
                <div className={`w-full h-full duration-500 preserve-3d relative ${isFlipped ? 'rotate-y-180' : ''}`}>
                  {/* Front */}
                  <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 rounded-xl p-6 flex flex-col items-center justify-center text-center">
                    <span className="absolute top-2 right-4 text-xs text-primary/50 font-bold">Q</span>
                    <p className="text-foreground font-medium">{flashcards[currentCardIdx]?.q}</p>
                    <p className="text-xs text-gray-500 absolute bottom-3">Click to flip</p>
                  </div>
                  {/* Back */}
                  <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-card border border-border rounded-xl p-6 flex items-center justify-center text-center">
                    <span className="absolute top-2 right-4 text-xs text-gray-500 font-bold">A</span>
                    <p className="text-gray-300 text-sm">{flashcards[currentCardIdx]?.a}</p>
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center px-2">
                <button 
                  onClick={() => { setCurrentCardIdx(prev => Math.max(0, prev - 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === 0}
                  className="p-2 bg-secondary rounded-lg disabled:opacity-50"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm text-gray-400">{currentCardIdx + 1} / {flashcards.length}</span>
                <button 
                  onClick={() => { setCurrentCardIdx(prev => Math.min(flashcards.length - 1, prev + 1)); setIsFlipped(false); }}
                  disabled={currentCardIdx === flashcards.length - 1}
                  className="p-2 bg-secondary rounded-lg disabled:opacity-50"
                >
                  <ChevronRight className="w-5 h-5" />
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
const ArrowRight = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
);
