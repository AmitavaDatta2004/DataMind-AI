import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { motion } from 'framer-motion';
import { Target, Search, Settings, Sparkles } from 'lucide-react';

export default function ProblemSetup() {
  const { state, dispatch } = useAppContext();
  const [description, setDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);

  const handleAnalyze = async () => {
    if (!description) return;
    setIsAnalyzing(true);
    
    try {
      // Create a dataset summary to send to AI
      const datasetSummary = {
        columns: state.dataset.identityCard.columns,
        types: state.dataset.identityCard.types,
        rowCount: state.dataset.identityCard.rows,
      };

      const prompt = `
        You are a senior data scientist. Based on the dataset summary and user description, determine:
        1. If the user's goal is ambiguous or lacks a clear target column, set "ambiguous" to true and provide exactly 3 clarifying questions in the "questions" array.
        2. If clear, set "ambiguous" to false, and provide:
           - taskType (regression, classification, clustering, time_series, anomaly_detection)
           - targetColumn (must match a column name)
           - domain
           - metric
        
        User Description: "${description}"
        Dataset Summary: ${JSON.stringify(datasetSummary)}
        
        Respond ONLY with a JSON object. Example of clear: {"ambiguous": false, "taskType": "regression", "targetColumn": "price", "domain": "real_estate", "metric": "r2"}
        Example of ambiguous: {"ambiguous": true, "questions": ["Are you trying to predict a specific column?", "Is time important?", "What is the primary business metric?"]}
      `;

      const aiResponse = await routeAITask('classification', prompt);
      
      // Attempt to parse JSON from response (handling potential markdown formatting)
      const jsonStr = aiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsed: any = {
        taskType: 'classification',
        targetColumn: Object.keys(datasetSummary.types)[0],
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

      dispatch({
        type: 'SET_PROBLEM',
        payload: {
          userDescription: description,
          taskType: parsed.taskType as any,
          targetColumn: parsed.targetColumn,
          domain: parsed.domain,
          metric: parsed.metric
        }
      });
    } catch (error) {
      console.error(error);
      setIsAnalyzing(false);
    }
  };

  const handleSkip = () => {
    // Default setup for fast-tracking
    dispatch({
      type: 'SET_PROBLEM',
      payload: {
        taskType: 'classification',
        targetColumn: Object.keys(state.dataset.identityCard.types)[0],
        domain: 'general',
        metric: 'accuracy',
        userDescription: 'Default analysis'
      }
    });
  };

  const handleAnswersSubmit = () => {
    const combined = `${description}\n\nAnswers to clarifying questions:\n${questions.map((q, i) => `Q: ${q}\nA: ${answers[i]}`).join('\n')}`;
    setDescription(combined);
    setQuestions([]);
    // The user will then click 'Parse Goal' again with the combined context.
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 h-full">
      <div className="max-w-2xl w-full space-y-8">
        <div className="text-center space-y-4">
          <h2 className="text-4xl font-black text-black uppercase flex items-center justify-center gap-3 drop-shadow-[2px_2px_0_rgba(255,94,91,1)]">
            <div className="p-2 bg-primary brutal-border shadow-[2px_2px_0_0_#000]">
              <Target className="w-8 h-8 text-black" strokeWidth={3} />
            </div>
            What do you want to predict?
          </h2>
          <p className="font-bold text-lg text-gray-800 bg-white inline-block px-4 py-2 brutal-border shadow-[4px_4px_0_0_#000]">
            Describe your goal in plain English, and the AI will configure the ML task automatically.
          </p>
        </div>

        <div className="brutal-card bg-white p-8">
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
                  className="bg-primary text-black px-8 py-3 brutal-btn hover:bg-accent"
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
                  className="font-bold text-gray-500 hover:text-black uppercase underline decoration-2 underline-offset-4 transition-colors"
                >
                  Skip & auto-detect
                </button>
                <button
                  onClick={handleAnalyze}
                  disabled={!description || isAnalyzing}
                  className="flex items-center gap-3 bg-primary text-black px-8 py-4 text-xl brutal-btn hover:bg-accent disabled:opacity-50 disabled:hover:bg-primary"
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
        </div>
      </div>
    </div>
  );
}
