import { generateWithGemini } from './geminiClient';

// AI Router dynamically routes requests to the best available LLM
// For the MVP, we use Gemini as primary and gracefully fail if keys are missing

export type TaskType = 
  | 'classification'
  | 'feature_importance'
  | 'model_selection'
  | 'failure_diagnosis'
  | 'chat_response'
  | 'report_generation';

export const routeAITask = async (task: TaskType, prompt: string, context?: any): Promise<string> => {
  try {
    console.log(`[AI Router] Routing task: ${task}`);
    
    // Choose model based on task
    let model = 'gemini-3-flash-preview';
    if (task === 'report_generation' || task === 'failure_diagnosis') {
      model = 'gemini-3-flash-preview'; // or groq/deepseek when available
    }

    // Call primary LLM
    const result = await generateWithGemini(prompt, model, context?.imageBase64);
    return result;

  } catch (error: any) {
    console.warn(`[AI Router] Primary model failed: ${error.message}. Attempting fallback...`);
    // Fallback simulated since we don't have Groq/DeepSeek keys by default yet
    if (error.message.includes('Quota exceeded') || error.message.includes('429')) {
      return "⚠️ AI Rate Limit Exceeded: The free tier of the Gemini API limits requests. Please wait a minute before trying again.";
    }
    return "This is a fallback response. Please ensure your API keys are configured in .env.local.";
  }
};
