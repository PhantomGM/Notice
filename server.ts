import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = 'gemini-3.1-pro-preview';

app.get('/api/personas', async (req, res) => {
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
    res.json(JSON.parse(response.text || '[]'));
  } catch (e) {
    console.error("Failed to generate personas", e);
    res.status(500).json({ error: 'Failed to generate personas' });
  }
});

app.post('/api/daily-post', async (req, res) => {
  try {
    const { context } = req.body ?? {};
    if (!context?.day || !context?.persona) {
      return res.status(400).json({ error: 'Missing required context fields' });
    }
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
    res.json(JSON.parse(response.text || '{}'));
  } catch (e) {
    console.error("Failed to generate post", e);
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/resolve-action', async (req, res) => {
  try {
    const { action, context } = req.body ?? {};
    if (!action || !context?.day || !context?.history) {
      return res.status(400).json({ error: 'Missing required action or context fields' });
    }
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
      ...context.history.map((h: any) => ({ role: h.role, parts: [{ text: h.text }] })),
      { role: 'user', parts: [{ text: prompt }] }
    ];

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
    res.json(JSON.parse(response.text || '{}'));
  } catch (e) {
    console.error("Failed to resolve action", e);
    res.status(500).json({ error: 'Failed' });
  }
});

app.post('/api/finale', async (req, res) => {
  try {
    const { context } = req.body ?? {};
    if (!context?.day || !context?.history) {
      return res.status(400).json({ error: 'Missing required context fields' });
    }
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
      ...context.history.map((h: any) => ({ role: h.role, parts: [{ text: h.text }] })),
      { role: 'user', parts: [{ text: prompt }] }
    ];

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
    res.json(JSON.parse(response.text || '{}'));
  } catch (e) {
    console.error("Failed to generate finale", e);
    res.status(500).json({ error: 'Failed' });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`API Server running on http://localhost:${PORT}`);
});
