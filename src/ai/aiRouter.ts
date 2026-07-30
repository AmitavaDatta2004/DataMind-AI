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
// Using Genkit for robust model interactions, with automatic Groq fallback
const generateWithGroq = async (prompt: string): Promise<string> => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('Groq API Key is not configured in environment.');
  }

  console.log(`[AI Router] Attempting Groq completion fallback...`);
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama3-70b-8192',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API Error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '';
  console.log(`[AI Router] Groq completion fallback successful.`);
  return text;
};

export const routeAITask = async (task: TaskType, prompt: string, context?: any): Promise<string> => {
  try {
    console.log(`[AI Router] Routing task: ${task} via Genkit (Gemini)`);
    
    // Call Genkit
    const result = await ai.generate({
      model: 'googleai/gemini-3-flash-preview',
      prompt: prompt,
    });
    return result.text;

  } catch (error: any) {
    console.warn(`[AI Router] Gemini generation failed: ${error.message || error}. Falling back to Groq...`);
    
    try {
      const groqResult = await generateWithGroq(prompt);
      return groqResult;
    } catch (groqError: any) {
      console.error(`[AI Router] Groq fallback failed:`, groqError);
      
      const primaryMsg = error instanceof Error ? error.message : String(error);
      if (primaryMsg.includes('Quota exceeded') || primaryMsg.includes('429')) {
        return "⚠️ AI Rate Limit Exceeded: The free tier of the AI API limits requests. Please wait a minute before trying again.";
      }
      return `⚠️ AI Error: ${primaryMsg}. Fallback to Groq also failed: ${groqError.message || groqError}.`;
    }
  }
};
