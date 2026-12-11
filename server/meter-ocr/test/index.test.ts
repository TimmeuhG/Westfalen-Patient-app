/** Draai met: npm test (node --test, zonder echte API-aanroep). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle, toResult, type Env, type MessagesClient } from '../src/index.ts';

const env: Env = { ANTHROPIC_API_KEY: 'test', ALLOWED_ORIGINS: 'https://timmeuhg.github.io' };
const photo = `data:image/png;base64,${readFileSync(new URL('../../../tests/fixtures/urenteller-02891.png', import.meta.url)).toString('base64')}`;

function fakeClient(answer: object, seen: unknown[] = []): MessagesClient {
  return {
    beta: {
      messages: {
        create: async (params: unknown) => {
          seen.push(params);
          return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answer) }] };
        },
      },
    },
  } as unknown as MessagesClient;
}

function post(body: unknown, origin = 'https://timmeuhg.github.io') {
  return new Request('https://ocr.example/', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('stuurt de foto met de afleesregels naar Claude en geeft het getal terug', async () => {
  const seen: any[] = [];
  const res = await handle(post({ image: photo }), env, fakeClient({ found: true, value: 2891, shown: '02891|2', confidence: 93 }, seen));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { value: 2891, text: '02891|2', confidence: 93 });
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://timmeuhg.github.io');
  const p = seen[0];
  assert.equal(p.model, 'claude-opus-5-5');
  assert.equal(p.output_config.format.type, 'json_schema');
  assert.equal(p.messages[0].content[0].source.media_type, 'image/png');
  assert.match(p.messages[0].content[1].text, /tienden/);
});

test('decimaal van een lcd blijft behouden', () => {
  assert.equal(toResult({ found: true, value: 111.4, shown: '111.4', confidence: 88 }).value, 111.4);
});

test('niet gevonden of onzin wordt null', () => {
  assert.deepEqual(toResult({ found: false, value: 5, shown: '', confidence: 90 }), { value: null, text: '', confidence: 0 });
  assert.equal(toResult({ found: true, value: -3, shown: '', confidence: 90 }).value, null);
});

test('weigert andere sites en ongeldige afbeeldingen', async () => {
  const c = fakeClient({});
  assert.equal((await handle(post({ image: photo }, 'https://evil.example'), env, c)).status, 403);
  assert.equal((await handle(post({ image: 'data:text/html;base64,AAAA' }), env, c)).status, 400);
});
