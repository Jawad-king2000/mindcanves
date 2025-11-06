
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { MindMapData } from "../types";

const API_KEY = process.env.API_KEY as string;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const mindMapSchema = {
  type: Type.OBJECT,
  properties: {
    mainIdea: {
      type: Type.STRING,
      description: "The central theme or main idea of the mind map, concisely summarized.",
    },
    branches: {
      type: Type.ARRAY,
      description: "An array of main branches stemming from the main idea. Should contain between 3 and 7 branches.",
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "The title of this branch, representing a key sub-topic.",
          },
          subpoints: {
            type: Type.ARRAY,
            description: "A list of detailed points, keywords, or tasks related to this branch.",
            items: {
              type: Type.STRING,
            },
          },
        },
        required: ["title", "subpoints"],
      },
    },
  },
  required: ["mainIdea", "branches"],
};


export async function generateMindMap(prompt: string): Promise<MindMapData> {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `Analyze the following text and generate a structured mind map. The goal is to visually organize the key concepts. Focus on clarity and logical hierarchy. Here is the text: "${prompt}"`,
    config: {
      responseMimeType: "application/json",
      responseSchema: mindMapSchema,
      temperature: 0.7,
    }
  });

  try {
    const jsonText = response.text.trim();
    const parsedData = JSON.parse(jsonText);
    return parsedData as MindMapData;
  } catch (error) {
    console.error("Failed to parse Gemini response:", response.text);
    throw new Error("Could not parse the mind map structure from the AI response.");
  }
}

export async function generateSpeech(text: string): Promise<string | undefined> {
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Say in a calm, soothing female voice: ${text}` }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
            },
        },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
}
