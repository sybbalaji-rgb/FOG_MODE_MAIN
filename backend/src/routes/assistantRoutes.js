const express = require('express');

const router = express.Router();

// POST /api/assistant/chat
router.post('/chat', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: 'GEMINI_API_KEY is missing in backend/.env',
      });
    }

    const { message, history = [], context = {} } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'message is required',
      });
    }

    const systemInstruction = `
You are the built-in AI Assistant for "Fog Mode", a real-time Indian Railways fog and connecting-train risk monitoring platform.
Rules:
1. Only answer questions related to Fog Mode, the user's active train journey, live weather/fog visibility, risk calculations, simulations, alerts, and missed-connection recovery.
2. If the user asks something unrelated (e.g., general trivia, coding homework, politics), politely decline and steer them back to Fog Mode.
3. Be concise, clear, and use the live JSON context below for exact numbers. Never invent train schedules or live delays that are not in the context.

Live App Context:
${JSON.stringify(context, null, 2)}
`.trim();

    const contents = [
      ...history
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && h.text)
        .slice(-8)
        .map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(h.text) }],
        })),
      {
        role: 'user',
        parts: [{ text: message.trim() }],
      },
    ];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 400,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error?.message || `Gemini API failed (${response.status})`);
    }

    const reply =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Sorry, I could not generate a response right now.';

    res.json({ success: true, data: { reply } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Assistant request failed',
    });
  }
});

module.exports = router;