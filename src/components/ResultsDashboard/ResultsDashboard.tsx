import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Lightbulb, Trophy, AlertTriangle, Loader2 } from 'lucide-react';

export default function ResultsDashboard() {
  const { state } = useAppContext();
  const [insightNarrative, setInsightNarrative] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const winner = state.battleArena.winner;
  const featureImp = state.analysis.featureImportance || [];

  useEffect(() => {
    if (featureImp.length > 0 && winner) {
      generateNarrative();
    }
  }, [featureImp, winner]);

  const generateNarrative = async () => {
    setIsGenerating(true);
    try {
      const prompt = `
        You are an expert data scientist explaining results to a ${state.user.expertiseLevel}.
        The task was ${state.problem.taskType} predicting "${state.problem.targetColumn}".
        The winning model is ${winner?.name} with a score of ${(winner?.score * 100).toFixed(1)}%.
        Here is the feature importance data: ${JSON.stringify(featureImp)}
        
        Tell a story about what these features mean. Highlight the top 2 features and explain why they might be predictive in the real world. Provide 1 actionable business recommendation based on this. Keep it under 150 words.
      `;
      const response = await routeAITask('feature_importance', prompt);
      setInsightNarrative(response);
    } catch (e) {
      setInsightNarrative("Failed to generate insight narrative. Please check your API configuration.");
    } finally {
      setIsGenerating(false);
    }
  };

  if (!winner) {
    return <div className="p-8 text-center text-gray-400">Run the Battle Arena first to see results.</div>;
  }

  return (
    <div className="flex flex-col gap-6 w-full pb-8">
      {/* Winner Summary Banner */}
      <div className="bg-gradient-to-r from-primary/20 to-accent/20 border border-primary/30 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-primary/20 rounded-full text-primary">
            <Trophy className="w-8 h-8 text-yellow-500" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-foreground">Winner: {winner.name}</h2>
            <p className="text-gray-300">Achieved the highest performance in the arena.</p>
          </div>
        </div>
        <div className="flex gap-6 text-center">
          <div>
            <div className="text-3xl font-bold text-white">{(winner.score * 100).toFixed(1)}%</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider mt-1">{state.problem.metric || 'Accuracy'}</div>
          </div>
          <div>
            <div className="text-3xl font-bold text-white">{winner.time}s</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider mt-1">Train Time</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feature Importance Chart */}
        <div className="bg-card border border-border rounded-2xl p-6 flex flex-col min-h-[400px]">
          <h3 className="text-lg font-semibold text-foreground mb-6">Feature Importance</h3>
          {featureImp.length > 0 ? (
            <div className="flex-grow w-full" style={{ minHeight: 300 }}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={featureImp} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="feature" type="category" width={100} tick={{fill: '#9ca3af', fontSize: 12}} />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}} 
                    contentStyle={{backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#fff'}}
                  />
                  <Bar dataKey="importance" radius={[0, 4, 4, 0]}>
                    {featureImp.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#3b82f6' : index === 1 ? '#8b5cf6' : '#475569'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-grow flex items-center justify-center text-gray-500">
              Feature importance not available for this model.
            </div>
          )}
        </div>

        {/* Narrative & Insights */}
        <div className="flex flex-col gap-6">
          <div className="bg-card border border-border rounded-2xl p-6 flex-grow">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2 mb-4">
              <Lightbulb className="w-5 h-5 text-accent" /> AI Insight Storyteller
            </h3>
            
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
                <p>Generating personalized insights...</p>
              </div>
            ) : (
              <div className="text-gray-300 leading-relaxed text-sm md:text-base prose prose-invert">
                {insightNarrative ? (
                  <p>{insightNarrative}</p>
                ) : (
                  <p className="text-gray-500 italic">No narrative available.</p>
                )}
              </div>
            )}
          </div>
          
          {/* Upset Alert placeholder */}
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-4 flex gap-4">
            <AlertTriangle className="w-6 h-6 text-yellow-500 shrink-0" />
            <div>
              <h4 className="font-semibold text-yellow-500">Upset Alert System Ready</h4>
              <p className="text-sm text-yellow-500/80 mt-1">
                If a simpler model outperformed a complex one, DataMind would alert you here to prevent over-engineering.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
