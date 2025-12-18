const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Your NVIDIA API key from environment variable
const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'NIM Proxy is running!' });
});

// Models endpoint
app.get('/v1/models', (req, res) => {
  res.json({
    object: 'list',
    data: [
      { id: 'meta/llama-3.1-8b-instruct', object: 'model', owned_by: 'nvidia' },
      { id: 'meta/llama-3.1-70b-instruct', object: 'model', owned_by: 'nvidia' },
      { id: 'meta/llama-3.3-70b-instruct', object: 'model', owned_by: 'nvidia' },
      { id: 'mistralai/mistral-7b-instruct-v0.3', object: 'model', owned_by: 'nvidia' },
      { id: 'google/gemma-2-9b-it', object: 'model', owned_by: 'nvidia' },
    ]
  });
});

// Chat completions endpoint (main endpoint)
app.post('/v1/chat/completions', async (req, res) => {
  try {
    // Get API key from request header or use environment variable
    const authHeader = req.headers.authorization;
    const apiKey = authHeader?.replace('Bearer ', '') || NVIDIA_API_KEY;

    if (!apiKey) {
      return res.status(401).json({ error: 'No API key provided' });
    }

    const { model, messages, temperature, max_tokens, stream } = req.body;

    // Prepare request to NVIDIA NIM
    const nimRequest = {
      model: model || 'meta/llama-3.1-8b-instruct',
      messages: messages,
      temperature: temperature ?? 0.7,
      max_tokens: max_tokens ?? 1024,
      stream: stream ?? false,
    };

    // Forward request to NVIDIA NIM API
    const nimResponse = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(nimRequest),
    });

    // Handle streaming response
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const reader = nimResponse.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value));
      }
      res.end();
      return;
    }

    // Handle normal response
    const data = await nimResponse.json();
    res.json(data);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
