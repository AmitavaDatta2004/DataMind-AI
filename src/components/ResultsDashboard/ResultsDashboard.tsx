import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Lightbulb, Trophy, AlertTriangle, Loader2 } from 'lucide-react';

export default function ResultsDashboard() {
  const { state } = useAppContext();
  const [insightNarrative, setInsightNarrative] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [failureDiagnosis, setFailureDiagnosis] = useState('');
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [whatIfInput, setWhatIfInput] = useState('');
  const [whatIfResult, setWhatIfResult] = useState<any>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const winner = state.battleArena.winner;
  const models = state.battleArena.models || [];
  const featureImp = state.analysis.featureImportance || [];

  // Upset Logic
  const complexModels = ['Random Forest', 'XGBoost', 'Gradient Boosting'];
  const simpleModels = ['Logistic Regression', 'Linear Regression', 'Naive Bayes', 'Ridge Regression'];
  
  const isUpset = winner && simpleModels.includes(winner.name) && models.some(m => complexModels.includes(m.name) && m.score < winner.score);
  const isFailure = winner && winner.score < 0.70;

  useEffect(() => {
    if (featureImp.length > 0 && winner) {
      generateNarrative();
    }
    if (isFailure && !failureDiagnosis && !isDiagnosing) {
      generateDiagnosis();
    }
  }, [featureImp, winner, isFailure]);

  const generateDiagnosis = async () => {
    setIsDiagnosing(true);
    try {
      const prompt = `
        You are a Failure Mode Doctor in the ${state.problem.domain || 'general'} domain. The winning model (${winner?.name}) only achieved a score of ${(winner!.score * 100).toFixed(1)}%.
        The task was ${state.problem.taskType} predicting "${state.problem.targetColumn}".
        Provide a very brief 3-point bulleted list of probable root causes (e.g., overfitting, lack of features, noise) and prescriptions to fix it. Keep it under 100 words.
      `;
      const response = await routeAITask('failure_diagnosis', prompt, { domain: state.problem.domain });
      setFailureDiagnosis(response);
    } catch (e) {
      setFailureDiagnosis("Failed to diagnose model. Please check API.");
    } finally {
      setIsDiagnosing(false);
    }
  };

  const generateNarrative = async () => {
    setIsGenerating(true);
    try {
      const prompt = `
        You are an expert data scientist explaining results to a ${state.user.expertiseLevel} in the ${state.problem.domain || 'general'} domain.
        The task was ${state.problem.taskType} predicting "${state.problem.targetColumn}".
        The winning model is ${winner?.name} with a score of ${(winner?.score * 100).toFixed(1)}%.
        Here is the feature importance data: ${JSON.stringify(featureImp)}
        
        Tell a story about what these features mean in the context of the ${state.problem.domain || 'general'} industry. Highlight the top 2 features and explain why they might be predictive in the real world. Provide 1 actionable business recommendation based on this. Keep it under 150 words.
      `;
      const response = await routeAITask('feature_importance', prompt, { domain: state.problem.domain });
      setInsightNarrative(response);
    } catch (e) {
      setInsightNarrative("Failed to generate insight narrative. Please check your API configuration.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleWhatIf = async () => {
    if (!whatIfInput) return;
    setIsSimulating(true);
    try {
      const prompt = `
        You are a What-If Scenario Simulator for the ${state.problem.domain || 'general'} domain.
        The current model (${winner?.name}) predicts "${state.problem.targetColumn}" with ${(winner!.score * 100).toFixed(1)}% score.
        The user asks: "${whatIfInput}"
        
        Estimate the impact. Respond ONLY with a JSON object: {"scenario": "Brief restatement", "impact": "e.g. Accuracy drops by ~12%", "explanation": "Brief reason why"}
      `;
      const res = await routeAITask('classification', prompt, { domain: state.problem.domain });
      const cleanStr = res.replace(/```json/g, '').replace(/```/g, '').trim();
      setWhatIfResult(JSON.parse(cleanStr));
    } catch (e) {
      setWhatIfResult({ scenario: whatIfInput, impact: "Unknown", explanation: "Simulation failed. Check API limits." });
    } finally {
      setIsSimulating(false);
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
          {/* Upset Alert */}
          {isUpset && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-4 flex gap-4">
              <AlertTriangle className="w-6 h-6 text-yellow-500 shrink-0" />
              <div>
                <h4 className="font-semibold text-yellow-500">⚡ UPSET ALERT: {winner?.name} won!</h4>
                <p className="text-sm text-yellow-500/80 mt-1">
                  A simpler, highly-interpretable model beat complex algorithms like Random Forest. 
                  <strong> Recommendation:</strong> Go with simplicity! It's faster and easier to explain.
                </p>
              </div>
            </div>
          )}

          {/* Failure Doctor */}
          {isFailure && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 flex flex-col gap-4">
              <h3 className="text-lg font-semibold text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" /> Failure Mode Doctor
              </h3>
              
              {isDiagnosing ? (
                <div className="flex items-center gap-2 text-gray-400">
                  <Loader2 className="w-4 h-4 animate-spin" /> Diagnosing poor performance...
                </div>
              ) : (
                <div className="text-gray-300 text-sm whitespace-pre-wrap">
                  {failureDiagnosis}
                </div>
              )}
            </div>
          )}

          {/* What-If Simulator */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-blue-400 flex items-center gap-2">
              <Lightbulb className="w-5 h-5" /> "What-If" Simulator
            </h3>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={whatIfInput}
                onChange={(e) => setWhatIfInput(e.target.value)}
                placeholder="e.g. What if I removed the age column?"
                className="flex-grow bg-secondary/50 border border-border rounded-lg p-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button 
                onClick={handleWhatIf}
                disabled={isSimulating || !whatIfInput}
                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
              >
                {isSimulating ? 'Simulating...' : 'Run'}
              </button>
            </div>
            {whatIfResult && (
              <div className="mt-2 bg-secondary/80 p-4 rounded-xl border border-border text-sm text-gray-300">
                <div className="font-semibold text-white mb-1">Scenario: {whatIfResult.scenario}</div>
                <div className="text-blue-400 font-medium mb-2">Impact: {whatIfResult.impact}</div>
                <div>{whatIfResult.explanation}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
