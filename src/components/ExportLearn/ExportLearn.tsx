import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { Download, Code, FileText, Map, Sparkles, Database } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function ExportLearn() {
  const { state } = useAppContext();
  const [downloading, setDownloading] = useState(false);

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

  const generateCode = () => {
    const targetCol = state.problem.targetColumn || 'target';
    const code = `
# DataMind AI - Auto-Generated Scikit-Learn Pipeline
# Task: ${state.problem.taskType}
# Target: ${targetCol}

import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

# 1. Load Data
# df = pd.read_csv("your_data.csv")

# 2. Preprocess
df = df.dropna()
X = df.drop('${targetCol}', axis=1)
X = pd.get_dummies(X) # Simple categorical encoding
y = df['${targetCol}']

# 3. Train/Test Split
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# 4. Train Winning Model (Random Forest)
model = RandomForestClassifier(n_estimators=50)
model.fit(X_train, y_train)

# 5. Evaluate
preds = model.predict(X_test)
print(f"Accuracy: {accuracy_score(y_test, preds):.4f}")
    `;
    
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "datamind_pipeline.py";
    a.click();
    URL.revokeObjectURL(url);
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

          <button 
            onClick={generateCode}
            className="w-full flex items-center justify-between p-4 bg-secondary/50 hover:bg-secondary border border-border hover:border-primary/50 rounded-xl transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg group-hover:bg-blue-500 group-hover:text-white transition-colors">
                <Code className="w-6 h-6" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-foreground">Python Pipeline Code</div>
                <div className="text-xs text-gray-400">Ready-to-run scikit-learn script</div>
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
            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              Since the winning model was a <strong>Tree-based algorithm</strong>, and your expertise is set to <strong>{state.user.expertiseLevel}</strong>, focus your learning here:
            </p>
            <ul className="text-sm text-gray-400 space-y-2">
              <li className="flex gap-2"><span className="text-primary">•</span> <strong>Week 1:</strong> Understand Information Gain & Entropy in decision trees.</li>
              <li className="flex gap-2"><span className="text-primary">•</span> <strong>Week 2:</strong> Explore how bagging reduces variance (Random Forest).</li>
              <li className="flex gap-2"><span className="text-primary">•</span> <strong>Week 3:</strong> Transition to Boosting (XGBoost/LightGBM) for better performance.</li>
            </ul>
          </div>

          <button className="w-full py-3 bg-gradient-to-r from-secondary to-secondary border border-border hover:border-accent/50 text-foreground font-medium rounded-xl transition-all flex items-center justify-center gap-2 group">
            Open Interactive Flashcards <ArrowRight className="w-4 h-4 text-gray-500 group-hover:text-accent transition-colors" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Inline ArrowRight since it was missing in imports
const ArrowRight = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
);
