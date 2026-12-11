/**
 * Serverfunctie die de urenteller op een foto uitleest met Claude (vision).
 *
 * POST /  body: { "image": "data:image/jpeg;base64,..." }
 * Antwoord: { "value": 2891 | null, "text": "02891", "confidence": 0-100 }
 *
 * De API-sleutel staat alleen hier (Cloudflare secret ANTHROPIC_API_KEY), nooit in de app.
 * De foto wordt niet opgeslagen.
 */
import Anthropic from '@anthropic-ai/sdk';

export interface Env {
  ANTHROPIC_API_KEY: string;
  /** Komma-gescheiden lijst van origins die de functie mogen aanroepen */
  ALLOWED_ORIGINS: string;
  /** Optioneel: ander model. Standaard claude-opus-5-5 */
  CLAUDE_MODEL?: string;
}

const MAX_BYTES = 5 * 1024 * 1024;
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

export const PROMPT = `Op deze foto staat een zuurstofconcentrator. Lees de urenteller (bedrijfsurenteller) af.

Regels:
- Mechanische rolteller: de laatste rol heeft vaak een andere kleur (rood) of staat achter een scheiding. Dat zijn tienden van een uur. Laat die weg en geef alleen de hele uren.
- Digitaal lcd-display: neem een zichtbare decimale punt over (bijv. 111.4). Kijk goed of er een punt tussen de cijfers staat.
- Haal voorloopnullen weg (02891 wordt 2891).
- Lees alleen de urenteller. Negeer typenummers, serienummers, literaanduidingen en andere teksten.
- Kun je de teller niet vinden of niet met redelijke zekerheid lezen, zet found op false en value op null.

Geef in "shown" precies de tekens die op de teller staan, inclusief voorloopnullen en een eventuele tiende, bijvoorbeeld "02891|2" of "111.4".
Geef in "confidence" een getal van 0 tot 100 voor hoe zeker je bent van "value".`;

const SCHEMA = {
  type: 'object',
  properties: {
    found: { type: 'boolean' },
    value: { anyOf: [{ type: 'number' }, { type: 'null' }] },
    shown: { type: 'string' },
    confidence: { type: 'integer' },
  },
  required: ['found', 'value', 'shown', 'confidence'],
  additionalProperties: false,
} as const;

interface Reading {
  found: boolean;
  value: number | null;
  shown: string;
  confidence: number;
}

function cors(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
  const ok = origin != null && allowed.includes(origin);
  return {
    ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

export function parseDataUrl(dataUrl: unknown): { mediaType: MediaType; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !MEDIA_TYPES.includes(m[1] as MediaType)) return null;
  if ((m[2].length * 3) / 4 > MAX_BYTES) return null;
  return { mediaType: m[1] as MediaType, data: m[2] };
}

/** Controleert het antwoord van het model; alles wat niet klopt wordt "niet gevonden". */
export function toResult(r: Reading) {
  const value =
    r.found && typeof r.value === 'number' && Number.isFinite(r.value) && r.value >= 0 && r.value < 1_000_000
      ? Math.round(r.value * 10) / 10
      : null;
  const confidence = Math.max(0, Math.min(100, Math.round(Number(r.confidence) || 0)));
  return { value, text: String(r.shown ?? '').slice(0, 40), confidence: value == null ? 0 : confidence };
}

/** Het deel van de SDK-client dat deze functie gebruikt (vervangbaar in tests). */
export type MessagesClient = Pick<Anthropic, 'beta'>;

export async function handle(request: Request, env: Env, client: MessagesClient): Promise<Response> {
  const headers = cors(request.headers.get('Origin'), env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'method' }, 405, headers);
  if (!headers['Access-Control-Allow-Origin']) return json({ error: 'origin' }, 403, headers);

  const body = (await request.json().catch(() => null)) as { image?: unknown } | null;
  const image = parseDataUrl(body?.image);
  if (!image) return json({ error: 'image' }, 400, headers);

  try {
    const response = await client.beta.messages.create({
      model: env.CLAUDE_MODEL || 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    });
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      return json({ value: null, text: '', confidence: 0 }, 200, headers);
    }
    const text = response.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text') return json({ value: null, text: '', confidence: 0 }, 200, headers);
    return json(toResult(JSON.parse(text.text) as Reading), 200, headers);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429, headers);
    if (e instanceof Anthropic.APIError) return json({ error: 'upstream' }, 502, headers);
    return json({ error: 'internal' }, 500, headers);
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }));
  },
};
