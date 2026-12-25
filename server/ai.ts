import { Problem } from './http.js';

const API = 'https://openrouter.ai/api/v1';
const DEFAULT_MODEL = 'google/gemini-3.1-flash-lite';

// The answer is capped, so one question can never become expensive.
const MAX_ANSWER_TOKENS = 8000;

export const menuModel = () => process.env.MENU_MODEL || DEFAULT_MODEL;

// What is recorded about one read page.
export type ReadResult = {
  text: string;
  cost: number;
  inputTokens: number;
  outputTokens: number;
};

// OpenRouter uses 403 for a spent key limit and 402 for missing credit.
function problemFor(status: number, body: string) {
  if (status === 403) return new Problem('limit');
  if (status === 402)
    return new Problem(/limit_source"\s*:\s*"[^"]*key/i.test(body) ? 'limit' : 'credit');
  if (status === 401) return new Problem('setup');
  return new Problem('busy');
}

// One piece of the answer as OpenRouter sends it.
type Chunk = {
  error?: { code?: number };
  choices?: { delta?: { content?: string }; error?: { code?: number } }[];
  usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number };
};

export type Content =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail?: 'low' } }
  | { type: 'file'; file: { filename: string; file_data: string } };

// What to do, and how to read one line of the answer.
type Task<T> = { rules: string; parse: (line: string) => T | null; maxTokens?: number };

// Asks the AI and passes on each part of the answer as soon as its line is complete.
export async function askAi<T>(
  content: Content[],
  aiKey: string,
  { rules, parse, maxTokens = MAX_ANSWER_TOKENS }: Task<T>,
  onEvent: (event: T) => void,
  signal: AbortSignal,
): Promise<ReadResult> {
  if (!aiKey) throw new Problem('setup');
  const response = await fetch(`${API}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { authorization: `Bearer ${aiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: menuModel(),
      stream: true,
      temperature: 0,
      max_tokens: maxTokens,
      reasoning: { effort: 'minimal' },
      messages: [
        { role: 'system', content: rules },
        { role: 'user', content },
      ],
    }),
  });
  if (!response.ok || !response.body) throw problemFor(response.status, await response.text());

  const result: ReadResult = { text: '', cost: 0, inputTokens: 0, outputTokens: 0 };
  let stream = '';
  let answer = '';

  // The answer arrives in small pieces, so whole lines have to be put together first.
  const takeAnswer = (piece: string, last = false) => {
    result.text += piece;
    answer += piece;
    const lines = answer.split('\n');
    answer = last ? '' : (lines.pop() ?? '');
    for (const line of lines) {
      const event = parse(line);
      if (event) onEvent(event);
    }
  };

  // Every line from OpenRouter holds a few letters, an error, or the final cost.
  const takeStream = (line: string) => {
    if (!line.startsWith('data:') || line.includes('[DONE]')) return;
    const chunk = JSON.parse(line.slice(5)) as Chunk;
    const error = chunk.error ?? chunk.choices?.[0]?.error;
    if (error) throw problemFor(error.code ?? 500, '');
    takeAnswer(chunk.choices?.[0]?.delta?.content ?? '');
    if (chunk.usage) {
      result.cost = chunk.usage.cost ?? 0;
      result.inputTokens = chunk.usage.prompt_tokens ?? 0;
      result.outputTokens = chunk.usage.completion_tokens ?? 0;
    }
  };

  for await (const part of response.body.pipeThrough(new TextDecoderStream() as never)) {
    stream += part as unknown as string;
    const lines = stream.split('\n');
    stream = lines.pop() ?? '';
    lines.forEach(takeStream);
  }
  // The last line often has no line break behind it.
  takeStream(stream);
  takeAnswer('', true);
  return result;
}

// Asks OpenRouter what was spent. The total credit is only shown to some keys.
export async function aiUsage(aiKey: string, signal: AbortSignal) {
  const ask = async (path: string) => {
    const response = await fetch(`${API}/${path}`, {
      signal,
      headers: { authorization: `Bearer ${aiKey}` },
    });
    return response.ok
      ? ((await response.json()) as { data: Record<string, number | null> }).data
      : null;
  };
  const [key, credits] = await Promise.all([ask('key'), ask('credits').catch(() => null)]);
  return {
    today: key?.usage_daily ?? null,
    month: key?.usage_monthly ?? null,
    leftToday: key?.limit_remaining ?? null,
    creditLeft:
      credits?.total_credits != null && credits.total_usage != null
        ? credits.total_credits - credits.total_usage
        : null,
  };
}
