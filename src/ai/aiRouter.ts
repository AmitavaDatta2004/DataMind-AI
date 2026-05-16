'use server';

import { ai } from './genkit';

export type TaskType = 
  | 'classification'
  | 'feature_importance'
  | 'model_selection'
  | 'failure_diagnosis'
  | 'chat_response'
  | 'report_generation';

// AI Router dynamically routes requests to the best available LLM
// Using Genkit for robust model interactions
export const routeAITask = async (task: TaskType, prompt: string, context?: any): Promise<string> => {
  try {
    console.log(`[AI Router] Routing task: ${task} via Genkit`);
    
    // Call Genkit
    const result = await ai.generate({
      model: 'googleai/gemini-3-flash-preview',
      prompt: prompt,
    });
    return result.text;

  } catch (error: any) {
    console.error(`[AI Router] Error:`, error);
    
    if (error.message.includes('Quota exceeded') || error.message.includes('429')) {
      return "⚠️ AI Rate Limit Exceeded: The free tier of the Gemini API limits requests. Please wait a minute before trying again.";
    }
    return `⚠️ AI Error: ${error.message}. Please check your GEMINI_API_KEY and model name.`;
  }
};
