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

  // Robust fallbacks to protect against undefined parameters
  const winnerScore = winner ? (winner.score !== undefined ? winner.score : (winner.metrics?.accuracy ?? winner.metrics?.r2 ?? 0)) : 0;
  const winnerTime = winner ? (winner.time !== undefined ? winner.time : (winner.metrics?.training_time ?? 0)) : 0;

  // Upset Logic
  const complexModels = ['Random Forest', 'XGBoost', 'Gradient Boosting'];
  const simpleModels = ['Logistic Regression', 'Linear Regression', 'Naive Bayes', 'Ridge Regression'];
  
  const isUpset = winner && simpleModels.includes(winner.name) && models.some(m => complexModels.includes(m.name) && (m.score ?? m.accuracy ?? 0) < winnerScore);
  const isFailure = winner && winnerScore < 0.70;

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
        You are a Failure Mode Doctor in the ${state.problem.domain || 'general'} domain. The winning model (${winner?.name}) only achieved a score of ${(winnerScore * 100).toFixed(1)}%.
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
        The winning model is ${winner?.name} with a score of ${(winnerScore * 100).toFixed(1)}%.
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
        The current model (${winner?.name}) predicts "${state.problem.targetColumn}" with ${(winnerScore * 100).toFixed(1)}% score.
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
      <div className="bg-primary text-black border-4 border-black p-6 flex flex-col md:flex-row items-center justify-between gap-4 brutal-shadow mb-4">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-white border-4 border-black shadow-[4px_4px_0_0_#000] text-black">
            <Trophy className="w-8 h-8" strokeWidth={3} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-black uppercase">Winner: {winner.name}</h2>
            <p className="text-black font-bold">Achieved the highest performance in the arena.</p>
          </div>
        </div>
        <div className="flex gap-6 text-center bg-white p-4 brutal-border shadow-[4px_4px_0_0_#000]">
          <div>
            <div className="text-4xl font-black text-black">{(winnerScore * 100).toFixed(1)}%</div>
            <div className="text-xs text-black font-bold uppercase tracking-wider mt-1">{state.problem.metric || 'Accuracy'}</div>
          </div>
          <div className="border-l-4 border-black pl-6">
            <div className="text-4xl font-black text-black">{winnerTime.toFixed(2)}s</div>
            <div className="text-xs text-black font-bold uppercase tracking-wider mt-1">Train Time</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feature Importance Chart */}
        {/* Feature Importance Chart */}
        <div className="brutal-card p-6 flex flex-col min-h-[400px] bg-white">
          <h3 className="text-2xl font-black text-black uppercase mb-6 bg-accent inline-block px-4 py-2 brutal-shadow">Feature Importance</h3>
          {featureImp.length > 0 ? (
            <div className="flex-grow w-full" style={{ minHeight: 300 }}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={featureImp} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="feature" type="category" width={100} tick={{fill: '#000', fontSize: 14, fontWeight: 'bold'}} />
                  <Tooltip 
                    cursor={{fill: 'rgba(0,0,0,0.05)'}} 
                    contentStyle={{backgroundColor: '#fff', border: '3px solid #000', borderRadius: '0', color: '#000', boxShadow: '4px 4px 0 0 #000'}}
                  />
                  <Bar dataKey="importance" radius={[0, 0, 0, 0]}>
                    {featureImp.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#00CECB' : index === 1 ? '#FFED66' : '#FF5E5B'} stroke="#000" strokeWidth={2} />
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
          <div className="brutal-card p-6 flex-grow bg-white">
            <h3 className="text-2xl font-black text-black uppercase flex items-center gap-2 mb-4 border-b-4 border-black pb-2">
              <Lightbulb className="w-6 h-6 text-black" strokeWidth={3} /> AI Insight Storyteller
            </h3>
            
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center h-40 text-black font-bold">
                <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
                <p className="uppercase">Generating personalized insights...</p>
              </div>
            ) : (
              <div className="text-black font-bold leading-relaxed text-sm md:text-base">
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
            <div className="bg-accent border-4 border-black p-4 flex gap-4 brutal-shadow">
              <AlertTriangle className="w-8 h-8 text-black shrink-0" strokeWidth={3} />
              <div>
                <h4 className="font-black text-black uppercase text-lg">⚡ UPSET ALERT: {winner?.name} won!</h4>
                <p className="text-black font-bold mt-1">
                  A simpler, highly-interpretable model beat complex algorithms like Random Forest. 
                  <strong> Recommendation:</strong> Go with simplicity! It's faster and easier to explain.
                </p>
              </div>
            </div>
          )}

          {/* Failure Doctor */}
          {isFailure && (
            <div className="bg-primary border-4 border-black p-6 flex flex-col gap-4 brutal-shadow">
              <h3 className="text-2xl font-black text-black uppercase flex items-center gap-2 bg-white inline-block px-4 py-2 border-2 border-black w-max shadow-[2px_2px_0_0_#000]">
                <AlertTriangle className="w-6 h-6 text-black" strokeWidth={3} /> Failure Mode Doctor
              </h3>
              
              {isDiagnosing ? (
                <div className="flex items-center gap-2 text-black font-bold uppercase">
                  <Loader2 className="w-6 h-6 animate-spin" /> Diagnosing poor performance...
                </div>
              ) : (
                <div className="text-black font-bold whitespace-pre-wrap bg-white p-4 border-4 border-black">
                  {failureDiagnosis}
                </div>
              )}
            </div>
          )}

          {/* What-If Simulator */}
          <div className="brutal-card p-6 flex flex-col gap-4 bg-white">
            <h3 className="text-2xl font-black text-black uppercase flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-black" strokeWidth={3} /> "What-If" Simulator
            </h3>
            <div className="flex gap-4">
              <input 
                type="text" 
                value={whatIfInput}
                onChange={(e) => setWhatIfInput(e.target.value)}
                placeholder="e.g. What if I removed the age column?"
                className="flex-grow bg-gray-50 brutal-border p-4 text-black font-bold focus:bg-white focus:outline-none brutal-shadow transition-colors"
              />
              <button 
                onClick={handleWhatIf}
                disabled={isSimulating || !whatIfInput}
                className="bg-secondary text-black px-6 py-4 brutal-btn uppercase disabled:opacity-50"
              >
                {isSimulating ? 'Wait...' : 'Run'}
              </button>
            </div>
            {whatIfResult && (
              <div className="mt-4 bg-accent p-4 brutal-border text-black shadow-[4px_4px_0_0_#000]">
                <div className="font-black text-black uppercase mb-1 border-b-2 border-black pb-1">Scenario: {whatIfResult.scenario}</div>
                <div className="text-primary font-black uppercase text-xl my-2">Impact: {whatIfResult.impact}</div>
                <div className="font-bold">{whatIfResult.explanation}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
