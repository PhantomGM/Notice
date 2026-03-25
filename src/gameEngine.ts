import { GoogleGenAI, Type } from '@google/genai';
import { GameContext, NoticeboardPost } from './types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = 'gemini-3.1-pro-preview';

export async function generatePersonas(): Promise<string[]> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: "Generate 5 unique, quirky, one-sentence RPG personas for a player moving to the magical, slightly creepy village of Wytch Elm-on-the-Water. Return a JSON array of strings.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return JSON.parse(response.text || '[]');
  } catch (e) {
    console.error("Failed to generate personas", e);
    return [
      "A disgraced alchemist looking for a quiet place to brew.",
      "A monster hunter on a strictly mandated vacation.",
      "A normal human who took a wrong turn at Albuquerque.",
      "A former familiar whose witch mysteriously vanished.",
      "A traveling merchant selling cursed trinkets."
    ];
  }
}

export async function generateDailyPost(context: GameContext): Promise<Omit<NoticeboardPost, 'id' | 'rotation' | 'color' | 'x' | 'y'>> {
  const prompt = `
    You are the AI Game Master for 'The Village Noticeboard', a game set in Wytch Elm-on-the-Water.
    The tone is cozy horror meets magical realism (e.g., Over the Garden Wall, passive-aggressive neighborhood watch).
    
    Current State:
    - Day: ${context.day}/13
    - Danger Meter: ${context.dangerMeter}/100
    - Player Persona: ${context.persona}
    - Known NPCs: ${JSON.stringify(context.npcs)}
    
    Generate the daily noticeboard post. 
    CRITICAL: The tone and content MUST reflect the current Danger Meter (${context.dangerMeter}/100).
    - Low Danger (0-30): Mundane village gossip, mild magical inconveniences, quirky ads.
    - Medium Danger (31-70): Creepy occurrences, missing persons, ominous warnings, strange phenomena.
    - High Danger (71-100): Overt supernatural threats, panic, dark and perilous notices, desperate pleas.
    
    Categories include: Announcements, Lost & Found, Warnings, Notices, Wanted, For Sale.
    Examples of tone:
    - "LOST: Time. Not all of it, just yesterday between 8.38 and 10.15 AM."
    - "WARNING: The fog is now mimicking human voices. A silent curfew is in place."
    - "For Sale: Assorted prophecies in jam jars."
    
    Return JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            content: { type: Type.STRING },
            author: { type: Type.STRING }
          },
          required: ["category", "content", "author"]
        }
      }
    });
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Failed to generate post", e);
    return {
      category: "Notices",
      content: "The noticeboard seems to be malfunctioning today. Please ignore the whispering.",
      author: "Village Council"
    };
  }
}

export async function resolvePlayerAction(action: string, context: GameContext) {
  const prompt = `
    You are the AI Game Master for 'The Village Noticeboard'.
    Current State:
    - Day: ${context.day}/13
    - Danger Meter: ${context.dangerMeter}/100
    - Player Persona: ${context.persona}
    - Known NPCs: ${JSON.stringify(context.npcs)}

    The player takes the following action or makes the following reply:
    "${action}"

    Resolve this action. Write a narrative response describing what happens.
    Determine if the Danger Meter increases or decreases (dangerDelta: -10 to +20).
    - Chaotic actions, investigating dangerous areas, or angering NPCs should INCREASE danger.
    - Helpful actions, solving mysteries, or calming situations should DECREASE danger.
    Update any relevant NPCs (affinityDelta: -20 to +20, and brief notes).
    Return JSON.
  `;

  const contents = [
    ...context.history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    { role: 'user', parts: [{ text: prompt }] }
  ];

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: contents as any,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            narrative: { type: Type.STRING },
            dangerDelta: { type: Type.INTEGER },
            npcUpdates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  affinityDelta: { type: Type.INTEGER },
                  notes: { type: Type.STRING }
                },
                required: ["name", "affinityDelta", "notes"]
              }
            }
          },
          required: ["narrative", "dangerDelta", "npcUpdates"]
        }
      }
    });
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Failed to resolve action", e);
    return {
      narrative: "A thick fog rolls in, obscuring your actions. Nothing seems to have changed, but you feel uneasy.",
      dangerDelta: 5,
      npcUpdates: []
    };
  }
}

export async function generateFinale(context: GameContext) {
  const prompt = `
    You are the AI Game Master for 'The Village Noticeboard'.
    The 13 days are up. The Village Event is happening.
    Current State:
    - Danger Meter: ${context.dangerMeter}/100
    - Player Persona: ${context.persona}
    - Known NPCs: ${JSON.stringify(context.npcs)}

    Based on the Danger Meter and the player's history, generate the final event.
    If the Danger Meter is very high (>80), it should be a Loss (e.g., chased out, eaten by fog).
    If the Danger Meter is low/moderate, it should be a Win (e.g., solved the mystery, accepted into the village).
    Return JSON.
  `;

  const contents = [
    ...context.history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    { role: 'user', parts: [{ text: prompt }] }
  ];

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: contents as any,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            narrative: { type: Type.STRING },
            isWin: { type: Type.BOOLEAN }
          },
          required: ["title", "narrative", "isWin"]
        }
      }
    });
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Failed to generate finale", e);
    return {
      title: "The Fog Consumes",
      narrative: "The fog rolls in, thicker than ever before. The village of Wytch Elm-on-the-Water fades into myth, and you along with it.",
      isWin: false
    };
  }
}
