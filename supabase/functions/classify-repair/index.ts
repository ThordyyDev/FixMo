// Supabase Edge Function: classify-repair
// Uses Google Gemini Vision (with automatic model fallback) to classify household repair photos
// into FixMo's 4 Barangay Tinago categories:
//   Plumbing | Electrical Repair | Carpentry | Appliance Repair
//
// Supports BOTH:
//   1. { imageUrl: "https://.../diagnostic-photos/...", mimeType?: "image/jpeg" }  (Preferred: tiny 150B request from mobile!)
//   2. { imageBase64: "...", mimeType?: "image/jpeg" }                             (Fallback for inline base64)
//
// Secret required in Supabase Dashboard -> Edge Functions -> Secrets:
//   GEMINI_API_KEY = <your Google AI Studio API key>

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_CATEGORIES = [
  'Plumbing',
  'Electrical Repair',
  'Carpentry',
  'Appliance Repair',
] as const;

// Active fast multimodal Gemini models (ordered by verified availability & speed)
const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
];

const MAX_IMAGE_BYTES = 4_000_000; // 4 MB safety ceiling for Edge Function memory/CPU

interface ClassifyRequestBody {
  imageUrl?: string;
  imageBase64?: string;
  mimeType?: string;
}

/**
 * Ultra-fast Uint8Array -> base64 encoder that avoids burning Supabase Edge CPU quota.
 * Uses V8 native C++ Uint8Array.prototype.toBase64() when available (<1ms),
 * with a 32KB chunked fallback.
 */
function bytesToBase64(bytes: Uint8Array): string {
  const nativeToBase64 = (bytes as unknown as { toBase64?: () => string }).toBase64;
  if (typeof nativeToBase64 === 'function') {
    return nativeToBase64.call(bytes);
  }

  const CHUNK_SIZE = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const sub = bytes.subarray(i, i + CHUNK_SIZE);
    chunks.push(String.fromCharCode(...sub));
  }
  return btoa(chunks.join(''));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured yet in Supabase Edge Function Secrets.',
        }),
        {
          status: 503,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = (await req.json()) as ClassifyRequestBody;
    const imageUrl = body?.imageUrl?.trim();
    const rawBase64 = body?.imageBase64?.trim();
    let mimeType = body?.mimeType || 'image/jpeg';
    let cleanBase64 = '';

    if (imageUrl) {
      if (!imageUrl.startsWith('https://') && !imageUrl.startsWith('http://')) {
        return new Response(
          JSON.stringify({ error: 'imageUrl must be a valid HTTP/HTTPS URL.' }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      const imgRes = await fetch(imageUrl, {
        signal: AbortSignal.timeout(10_000),
      });

      if (!imgRes.ok) {
        return new Response(
          JSON.stringify({
            error: `Unable to fetch uploaded photo from storage (HTTP ${imgRes.status}).`,
          }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      const detectedType = imgRes.headers.get('content-type')?.split(';')[0]?.trim();
      if (detectedType && detectedType.startsWith('image/')) {
        mimeType = detectedType;
      }

      const arrayBuffer = await imgRes.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        return new Response(
          JSON.stringify({ error: 'Uploaded photo is empty.' }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
        return new Response(
          JSON.stringify({
            error: 'Photo is too large (>4 MB). Please retake closer or allow photo optimization.',
          }),
          {
            status: 413,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          }
        );
      }

      cleanBase64 = bytesToBase64(new Uint8Array(arrayBuffer));
    } else if (rawBase64) {
      cleanBase64 = rawBase64.includes(',')
        ? rawBase64.split(',').pop() || ''
        : rawBase64;
    } else {
      return new Response(
        JSON.stringify({ error: 'Missing imageUrl or imageBase64 in request body.' }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const prompt = `You are FixMo AI, a household repair diagnostic assistant for Barangay Tinago, Cebu City, Philippines.
Inspect the attached photo and classify the visible issue into EXACTLY ONE of these 4 categories:
- "Plumbing" (leaking pipes, faucets, sinks, toilets, clogged drains, water tanks, PVC fittings)
- "Electrical Repair" (outlets, switches, circuit breakers, exposed/burnt wires, ceiling lights, sockets, power cords)
- "Carpentry" (broken doors, hinges, cabinets, wooden chairs/tables, roof/ceiling wood, locks, shelving)
- "Appliance Repair" (aircon/AC units, electric fans, refrigerators, washing machines, computers/PCs, motherboards/GPUs, electronics, rice cookers, TVs, microwaves)

Return ONLY a valid JSON object with these exact keys (no markdown fences):
{
  "category": "Plumbing" | "Electrical Repair" | "Carpentry" | "Appliance Repair",
  "confidence": <integer 0-100>,
  "isRepairIssue": <boolean>,
  "issueTitle": "<short 3-6 word diagnosis title>",
  "summary": "<1-2 practical sentences describing what is visible, possible fault/maintenance needed, and what a technician should inspect>",
  "suggestedTools": ["<tool 1>", "<tool 2>", "<tool 3>"]
}

Important:
- Even if an appliance, PC, or fixture looks intact or dusty without obvious exterior cracks, still identify the equipment, note common inspection/cleaning/troubleshooting points, and set "isRepairIssue": true with confidence 80-95 when it clearly belongs to one of the 4 categories (e.g. desktop PC / fan / AC -> Appliance Repair, pipe / faucet -> Plumbing, breaker / socket -> Electrical Repair, door / cabinet -> Carpentry).
- Only set "isRepairIssue": false and confidence below 60 if the photo is completely unrelated to household items/fixtures (e.g. a selfie, food, outdoor scenery, or pitch-black blur).`;

    let lastStatus = 502;
    const modelErrors: string[] = [];
    // deno-lint-ignore no-explicit-any
    let geminiJson: any = null;

    for (const model of GEMINI_MODELS) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      try {
        const geminiRes = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: cleanBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (geminiRes.ok) {
          geminiJson = await geminiRes.json();
          break;
        }

        lastStatus = geminiRes.status;
        const errSnippet = (await geminiRes.text()).slice(0, 180);
        modelErrors.push(`${model}(${lastStatus}): ${errSnippet}`);
        console.error(`[classify-repair] Model ${model} failed (${lastStatus}): ${errSnippet}`);

        if (lastStatus === 401 || lastStatus === 403) {
          break;
        }
      } catch (fetchErr: unknown) {
        const errMsg = fetchErr instanceof Error ? fetchErr.message : 'timeout';
        modelErrors.push(`${model}(network): ${errMsg}`);
        console.error(`[classify-repair] Model ${model} fetch error: ${errMsg}`);
      }
    }

    if (!geminiJson) {
      return new Response(
        JSON.stringify({
          error: `Gemini API failed: ${modelErrors.join(' | ')}`,
        }),
        {
          status: 502,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const rawText: string =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson);
    const category = VALID_CATEGORIES.includes(parsed.category)
      ? parsed.category
      : 'Appliance Repair';
    const confidence = Math.max(
      0,
      Math.min(100, Math.round(Number(parsed.confidence) || 82))
    );

    return new Response(
      JSON.stringify({
        category,
        confidence,
        isRepairIssue: Boolean(parsed.isRepairIssue ?? true),
        issueTitle: String(parsed.issueTitle || 'Household Repair Issue'),
        summary: String(
          parsed.summary ||
            'Photo analyzed. Please confirm the category and share details with your worker.'
        ),
        suggestedTools: Array.isArray(parsed.suggestedTools)
          ? parsed.suggestedTools.slice(0, 4).map(String)
          : [],
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected classification error.';
    console.error('[classify-repair] Unhandled error:', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
