const express = require('express');
const OpenAI = require('openai');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname)));

app.post('/api/chat', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'AI is not configured yet. Add OPENAI_API_KEY in your hosting environment secrets.' });
    }

    const messages = req.body && req.body.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30) {
      return res.status(400).json({ error: 'Please send a valid chat message.' });
    }

    const safeMessages = messages.map((message) => {
      if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
        throw new Error('Invalid message format.');
      }
      return { role: message.role, content: message.content.slice(0, 4000) };
    });

    if (safeMessages[safeMessages.length - 1].role !== 'user') {
      return res.status(400).json({ error: 'The latest message must be from you.' });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are MEW AI, a helpful, clear, and friendly assistant. Keep answers safe and useful.' },
        ...safeMessages
      ],
      max_tokens: 700
    });

    const reply = completion.choices[0]?.message?.content;
    return res.json({ reply: reply || 'I could not generate a reply.' });
  } catch (error) {
    console.error('Chat API error:', error.message);
    if (error.message === 'Invalid message format.') {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: 'MEW AI could not reply right now. Check the server configuration and try again.' });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(port, () => console.log('MEW AI server listening on port ' + port));
