import React, { useState } from 'react';
import { useAppContext } from '@/context/AppContext';
import { routeAITask } from '@/ai/aiRouter';
import { motion } from 'framer-motion';
import { Target, Search, Settings, Sparkles } from 'lucide-react';

export default function ProblemSetup() {
  const { state, dispatch } = useAppContext();
  const [description, setDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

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
        1. Task Type (regression, classification, clustering, time_series, anomaly_detection)
        2. Target Column (if applicable, must match a column name)
        3. Domain
        4. Primary Metric
        
        User Description: "${description}"
        Dataset Summary: ${JSON.stringify(datasetSummary)}
        
        Respond ONLY with a JSON object containing keys: taskType, targetColumn, domain, metric.
      `;

      const aiResponse = await routeAITask('classification', prompt);
      
      // Attempt to parse JSON from response (handling potential markdown formatting)
      const jsonStr = aiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsed = {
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
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 h-full">
      <div className="max-w-2xl w-full space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold text-foreground flex items-center justify-center gap-3">
            <Target className="w-8 h-8 text-primary" />
            What do you want to predict or discover?
          </h2>
          <p className="text-gray-400">
            Describe your goal in plain English, and the AI will configure the ML task automatically.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 relative overflow-hidden">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. 'I want to predict which customers are going to churn based on their monthly charges and contract type.'"
            className="w-full bg-secondary/50 border border-border rounded-xl p-4 min-h-[150px] text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          
          <div className="mt-6 flex justify-between items-center">
             <button
              onClick={handleSkip}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Skip & auto-detect
            </button>
            <button
              onClick={handleAnalyze}
              disabled={!description || isAnalyzing}
              className="flex items-center gap-2 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white px-6 py-2.5 rounded-lg font-medium transition-all shadow-lg disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                    <Settings className="w-4 h-4" />
                  </motion.div>
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> Parse Goal
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
