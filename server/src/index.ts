import { createApp } from './app.js';
import { env, isAiConfigured, isSupabaseConfigured } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`Split Smart API listening on http://localhost:${env.port}`);
  console.log(`Storage mode: ${isSupabaseConfigured() ? 'Supabase PostgreSQL' : 'Local Persistent Store + Demo Mode'}`);
  console.log(`AI Assistant: ${isAiConfigured() ? `Gemini (${env.geminiModel})` : 'Deterministic Fallback (No API key)'}`);
});
