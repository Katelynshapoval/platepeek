import { randomUUID } from 'node:crypto';
import { Client } from 'langsmith';
import { menuModel, type ReadResult } from './menu-reader.js';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

// Records one AI call in LangSmith: text, tokens and cost, but never the picture.
export async function traceRead(
  person: string,
  started: number,
  imageSize: number,
  result: ReadResult | null,
  error?: string,
) {
  if (!process.env.LANGSMITH_API_KEY) return;
  try {
    // Sent directly, because the server may stop right after answering.
    const client = new Client({
      apiKey: process.env.LANGSMITH_API_KEY,
      apiUrl: process.env.LANGSMITH_ENDPOINT || undefined,
      autoBatchTracing: false,
    });
    const run = client.createRun({
      id: randomUUID(),
      name: 'Read menu page',
      run_type: 'llm',
      project_name: process.env.LANGSMITH_PROJECT || 'platepeek',
      start_time: started,
      end_time: Date.now(),
      inputs: { picture: `Not recorded, ${Math.round(imageSize / 1024)} KB` },
      outputs: result
        ? {
            text: result.text,
            usage_metadata: {
              input_tokens: result.inputTokens,
              output_tokens: result.outputTokens,
              total_tokens: result.inputTokens + result.outputTokens,
              total_cost: result.cost,
            },
          }
        : undefined,
      error,
      extra: { metadata: { person, ls_provider: 'openrouter', ls_model_name: menuModel() } },
    });
    // A slow LangSmith must not keep the phone waiting.
    await Promise.race([run, wait(3000)]);
  } catch {
    console.error('LangSmith could not be reached');
  }
}
