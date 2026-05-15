// src/ai/geminiClient.ts

export const generateWithGemini = async (prompt: string, model: string = 'gemini-3-flash-preview', imageBase64?: string): Promise<string> => {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error('Gemini API key is missing');

  const parts: any[] = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: imageBase64.split(';')[0].split(':')[1] || "image/jpeg",
        data: imageBase64.split(',')[1]
      }
    });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.2, // Low temperature for consistent analytical outputs
        }
      })
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Gemini API Error: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
    throw new Error('Unexpected response format from Gemini');
  }

  return data.candidates[0].content.parts[0].text;
};
