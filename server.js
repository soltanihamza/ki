require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { OpenAI } = require('openai');

const app = express();
const port = 3000;

let openai = null;
try {
    if (process.env.OPENROUTER_API_KEY) {
        openai = new OpenAI({
            baseURL: 'https://openrouter.ai/api/v1',
            apiKey: process.env.OPENROUTER_API_KEY,
        });
    }
} catch (e) {
    console.warn("Could not initialize OpenAI SDK:", e.message);
}

app.use(cors());
app.use(express.json());

app.post('/analyze-chat', async (req, res) => {
    const messages = req.body.messages || [];
    const language = req.body.language || 'English';
    const targetUser = req.body.targetUser || '';
    
    let suggestion = "Wait for more context...";
    
    if (messages.length > 0) {
        // If a target user is defined, check if any message in the batch mentions them
        if (targetUser) {
            const isTagged = messages.some(m => m.message.toLowerCase().includes(targetUser.toLowerCase()));
            if (!isTagged) {
                return res.json({ suggestion: `Listening... waiting for someone to mention ${targetUser}.` });
            }
        }

        if (!openai) {
             return res.json({ suggestion: "API Key missing. Please set OPENROUTER_API_KEY in .env" });
        }

        try {
            const chatLog = messages.map(m => `${m.sender}: ${m.message}`).join('\n');
            const prompt = `You are an AI assistant helping a Kick.com streamer. Read the following recent chat messages. Write a short, engaging, 1-sentence chat message reply from the streamer directly to the chat.\n\nCRITICAL RULES:\n1. The reply MUST be written in the following language/dialect/tone: ${language}\n2. ONLY output the raw chat message text. Do NOT include translations, explanations, or quotes.\n3. DO NOT use any markdown formatting (like ** or _).\n4. It must be exactly one short sentence.\n\nRecent Chat:\n${chatLog}\n\nReply:`;

            // First API call with reasoning using OpenAI SDK
            const apiResponse = await openai.chat.completions.create({
                model: 'openrouter/free',
                messages: [
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
                reasoning: { enabled: true }
            });

            const message = apiResponse.choices[0]?.message;
            if (message && message.content) {
                suggestion = message.content.trim();
            } else {
                suggestion = "Couldn't generate a suggestion right now.";
            }

        } catch (error) {
            console.error("AI Generation Error:", error.message || error);
            suggestion = "Error reaching AI API. Check console logs.";
        }
    }

    res.json({ suggestion });
});

app.listen(port, () => {
    console.log(`Backend server listening at http://localhost:${port}`);
    if (!process.env.OPENROUTER_API_KEY) {
        console.warn("⚠️ Warning: OPENROUTER_API_KEY is not set in the .env file.");
    }
});
