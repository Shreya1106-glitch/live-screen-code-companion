/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const PORT = 3000;
const app = express();
app.use(express.json());

// API health endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// API config status
app.get('/api/config', (req, res) => {
  res.json({
    geminiLiveSupported: true,
    hasApiKey: !!process.env.GEMINI_API_KEY,
    recommendedModel: 'models/gemini-2.0-flash-exp',
    endpoint: '/ws/live',
  });
});

const server = http.createServer(app);

// Initialize WebSocket Server for Live Multimodal Bidi Stream
const wss = new WebSocketServer({ server, path: '/ws/live' });

wss.on('connection', (clientWs: WebSocket, req) => {
  const apiKey = process.env.GEMINI_API_KEY;

  console.log(`[WebSocket] Client connected from ${req.socket.remoteAddress}`);

  if (!apiKey) {
    console.error('[WebSocket] Missing GEMINI_API_KEY in environment variables');
    const errorMsg = {
      error: {
        code: 401,
        message: 'GEMINI_API_KEY is not configured in server environment variables.',
        status: 'UNAUTHENTICATED',
      },
    };
    clientWs.send(JSON.stringify(errorMsg));
    clientWs.close(1008, 'Missing GEMINI_API_KEY');
    return;
  }

  // Connect to Google Gemini Multimodal Live API over Bidi WebSocket
  const geminiWsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${apiKey}`;
  
  const geminiWs = new WebSocket(geminiWsUrl, {
    headers: {
      'User-Agent': 'aistudio-build-live-companion',
    },
  });

  const messageQueue: (string | Buffer)[] = [];
  let isGeminiReady = false;

  geminiWs.on('open', () => {
    console.log('[WebSocket] Connected to Gemini Multimodal Live API upstream');
    isGeminiReady = true;

    // Flush any pending setup messages from client
    while (messageQueue.length > 0) {
      const msg = messageQueue.shift();
      if (msg) geminiWs.send(msg);
    }
  });

  geminiWs.on('message', (data: WebSocket.Data) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(data);
    }
  });

  geminiWs.on('error', (err) => {
    console.error('[WebSocket] Gemini upstream WebSocket error:', err.message);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(
        JSON.stringify({
          error: {
            code: 500,
            message: `Gemini Upstream Error: ${err.message}`,
            status: 'UPSTREAM_ERROR',
          },
        })
      );
    }
  });

  geminiWs.on('close', (code, reason) => {
    console.log(`[WebSocket] Gemini upstream closed: ${code} - ${reason.toString()}`);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.close(code, reason);
    }
  });

  // Relay client messages (audio chunks, screen frames, text prompts, setup frame) to Gemini
  clientWs.on('message', (data: WebSocket.Data) => {
    if (isGeminiReady && geminiWs.readyState === WebSocket.OPEN) {
      geminiWs.send(data as any);
    } else {
      messageQueue.push(data as any);
    }
  });

  clientWs.on('close', () => {
    console.log('[WebSocket] Client disconnected');
    if (geminiWs.readyState === WebSocket.OPEN || geminiWs.readyState === WebSocket.CONNECTING) {
      geminiWs.close();
    }
  });

  clientWs.on('error', (err) => {
    console.error('[WebSocket] Client WebSocket error:', err.message);
    if (geminiWs.readyState === WebSocket.OPEN) {
      geminiWs.close();
    }
  });
});

async function start() {
  // Vite middleware in dev or static serving in prod
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Live Screen & Code Companion Server running at http://0.0.0.0:${PORT}`);
  });
}

start();
