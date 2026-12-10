import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

type StudioTtsVoiceId =
  | 'kore_north'
  | 'zephyr_south'
  | 'charon_warm'
  | 'charon_south'
  | 'puck_bright'
  | 'fenrir_deep';

interface VoiceSpec {
  prebuiltVoice: 'Kore' | 'Zephyr' | 'Charon' | 'Puck' | 'Fenrir';
  styleVi: string;
  styleEn: string;
  azureVi: string;
  azureEn: string;
  azurePitch?: string;
  azureRate?: string;
  googleVi: string;
  googleEn: string;
  googlePitch?: number;
  googleRate?: number;
}

const VOICE_SPECS: Record<StudioTtsVoiceId, VoiceSpec> = {
  kore_north: {
    prebuiltVoice: 'Kore',
    styleVi:
      'Warm, smooth, articulate Vietnamese female editorial news anchor speaking natural standard Northern Vietnamese with gentle breathing, fluid phrasing, and calm radio studio clarity',
    styleEn:
      'Warm, smooth, articulate female editorial news anchor with natural conversational phrasing, gentle breathing, and refined studio broadcast clarity',
    azureVi: 'vi-VN-HoaiMyNeural',
    azureEn: 'en-US-JennyNeural',
    googleVi: 'vi-VN-Neural2-A',
    googleEn: 'en-US-Neural2-F',
    googlePitch: 0,
    googleRate: 1.0,
  },
  zephyr_south: {
    prebuiltVoice: 'Zephyr',
    styleVi:
      'Gentle, expressive, melodic Vietnamese female coffee podcast narrator with warm Southern Saigon tone, natural pauses, and intimate studio microphone presence',
    styleEn:
      'Gentle, melodic, expressive female lifestyle and coffee podcast narrator with effortless natural cadence and warm studio presence',
    azureVi: 'vi-VN-HoaiMyNeural',
    azureEn: 'en-US-AriaNeural',
    azurePitch: '-2%',
    azureRate: '-3%',
    googleVi: 'vi-VN-Neural2-A',
    googleEn: 'en-US-Neural2-C',
    googlePitch: -1.2,
    googleRate: 0.96,
  },
  charon_warm: {
    prebuiltVoice: 'Charon',
    styleVi:
      'Deep, calm, dignified Vietnamese male news broadcaster speaking natural standard Northern Vietnamese with rich studio warmth, steady unhurried cadence, and crystal-clear pronunciation',
    styleEn:
      'Deep, calm, authoritative male editorial narrator with rich documentary warmth, balanced pacing, and effortless studio diction',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-GuyNeural',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-D',
    googlePitch: 0,
    googleRate: 0.98,
  },
  charon_south: {
    prebuiltVoice: 'Charon',
    styleVi:
      'Warm, friendly, mellow Vietnamese male coffee podcast host speaking natural Southern Saigon Vietnamese with relaxed breathing, gentle warmth, and clear studio resonance',
    styleEn:
      'Warm, friendly, relaxed male coffee podcast host with inviting acoustic warmth and natural studio phrasing',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-AndrewNeural',
    azurePitch: '-3%',
    azureRate: '-2%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-A',
    googlePitch: -1.5,
    googleRate: 0.96,
  },
  puck_bright: {
    prebuiltVoice: 'Puck',
    styleVi:
      'Clear, engaging, natural Vietnamese male storyteller and cultural host speaking fluently with lively warmth and smooth transitions',
    styleEn:
      'Clear, engaging, conversational male documentary host with crisp articulation, lively warmth, and natural storytelling flow',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-ChristopherNeural',
    azurePitch: '+2%',
    azureRate: '+3%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-J',
    googlePitch: 1.0,
    googleRate: 1.03,
  },
  fenrir_deep: {
    prebuiltVoice: 'Fenrir',
    styleVi:
      'Rich, resonant, relaxing late-night Vietnamese male storytelling voice, unhurried, soothing, and deeply natural like an audio book studio recording',
    styleEn:
      'Rich, resonant, relaxing male audiobook narrator, unhurried and velvety with natural studio intimacy',
    azureVi: 'vi-VN-NamMinhNeural',
    azureEn: 'en-US-DavisNeural',
    azurePitch: '-6%',
    azureRate: '-5%',
    googleVi: 'vi-VN-Neural2-D',
    googleEn: 'en-US-Neural2-D',
    googlePitch: -3.0,
    googleRate: 0.93,
  },
};

interface CachedClip {
  buffer: Buffer;
  contentType: 'audio/mpeg' | 'audio/wav';
  provider: 'azure' | 'google_neural' | 'gemini';
}

const clipCache = new Map<string, CachedClip>();
const MAX_CACHE_ITEMS = 48;
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 60;

let cachedTtsAi: GoogleGenAI | null = null;
let cachedKey = '';

function getTtsAi(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedTtsAi || cachedKey !== apiKey) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }
  return cachedTtsAi;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function synthesizeViaAzure(
  text: string,
  voiceSpec: VoiceSpec,
  lang: 'vi' | 'en'
): Promise<Buffer | null> {
  const key = (process.env.AZURE_SPEECH_KEY || '').trim();
  const region = (process.env.AZURE_SPEECH_REGION || '').trim();
  if (!key || !region) return null;

  const voiceName = lang === 'en' ? voiceSpec.azureEn : voiceSpec.azureVi;
  const xmlLang = lang === 'en' ? 'en-US' : 'vi-VN';
  const prosodyAttrs = [
    voiceSpec.azureRate ? `rate="${voiceSpec.azureRate}"` : '',
    voiceSpec.azurePitch ? `pitch="${voiceSpec.azurePitch}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const inner = prosodyAttrs
    ? `<prosody ${prosodyAttrs}>${escapeXml(text)}</prosody>`
    : escapeXml(text);
  const ssml = `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${voiceName}">${inner}</voice></speak>`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
          'User-Agent': 'roar-coffee-studio-tts',
        },
        body: ssml,
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 256) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeViaGoogleCloud(
  text: string,
  voiceSpec: VoiceSpec,
  lang: 'vi' | 'en'
): Promise<Buffer | null> {
  const apiKey = (process.env.GOOGLE_TTS_API_KEY || '').trim();
  if (!apiKey) return null;

  const voiceName = lang === 'en' ? voiceSpec.googleEn : voiceSpec.googleVi;
  const languageCode = lang === 'en' ? 'en-US' : 'vi-VN';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text },
          voice: { languageCode, name: voiceName },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: voiceSpec.googleRate ?? 1.0,
            pitch: voiceSpec.googlePitch ?? 0,
          },
        }),
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as { audioContent?: string };
    if (!payload?.audioContent) return null;
    const buf = Buffer.from(payload.audioContent, 'base64');
    return buf.length >= 256 ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeViaGemini(
  text: string,
  voiceSpec: VoiceSpec,
  lang: 'vi' | 'en'
): Promise<Buffer> {
  const ttsAi = getTtsAi();
  if (!ttsAi) {
    const err = new Error('Chưa cấu hình GEMINI_API_KEY hoặc AZURE_SPEECH_KEY trên máy chủ.') as Error & {
      status?: number;
    };
    err.status = 503;
    throw err;
  }

  const models = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
  let lastErr: any = null;

  for (let i = 0; i < models.length; i += 1) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 600));
    }
    try {
      const response = await Promise.race([
        ttsAi.models.generateContent({
          model: models[i],
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: lang === 'en' ? voiceSpec.styleEn : voiceSpec.styleVi,
                  },
                } as any,
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voiceSpec.prebuiltVoice,
                },
              },
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('GEMINI_TTS_TIMEOUT')), 20000)
        ),
      ]);

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('EMPTY_AUDIO');
      }
      return Buffer.from(base64Audio, 'base64');
    } catch (err: any) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('TTS_UPSTREAM_ERROR');
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const alreadyParsed = (req as unknown as { body?: unknown }).body;
  if (alreadyParsed && typeof alreadyParsed === 'object') {
    return alreadyParsed as Record<string, unknown>;
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 32 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQ) {
    res.statusCode = 429;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Retry-After', '3');
    res.end(
      JSON.stringify({
        error: 'Bạn đang gửi yêu cầu đọc audio quá nhanh, vui lòng thử lại sau vài giây.',
        code: 'RATE_LIMITED',
      })
    );
    return;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Yêu cầu không hợp lệ.' }));
    return;
  }

  const rawText = typeof body.text === 'string' ? body.text : '';
  const cleanText = rawText.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanText || cleanText.length < 2) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Nội dung cần đọc không hợp lệ.', code: 'INVALID_TEXT' }));
    return;
  }
  if (cleanText.length > 1800) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Đoạn văn bản vượt quá 1800 ký tự.', code: 'TEXT_TOO_LONG' }));
    return;
  }

  const lang: 'vi' | 'en' = body.lang === 'en' ? 'en' : 'vi';
  const rawVoiceId = String(body.voiceId || 'kore_north');
  const voiceId: StudioTtsVoiceId = Object.prototype.hasOwnProperty.call(VOICE_SPECS, rawVoiceId)
    ? (rawVoiceId as StudioTtsVoiceId)
    : 'kore_north';
  const voiceSpec = VOICE_SPECS[voiceId];

  const cacheKey = crypto
    .createHash('sha256')
    .update(`${lang}|${voiceId}|${cleanText}`)
    .digest('hex');

  const cached = clipCache.get(cacheKey);
  if (cached) {
    clipCache.delete(cacheKey);
    clipCache.set(cacheKey, cached);
    res.statusCode = 200;
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Content-Length', String(cached.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.setHeader('X-TTS-Cache', 'HIT');
    res.setHeader('X-TTS-Provider', cached.provider);
    res.end(cached.buffer);
    return;
  }

  try {
    // 1. Optional ultra-fast Microsoft Azure Neural TTS fast-lane (500k free chars/mo, ~0.4s MP3)
    const azureMp3 = await synthesizeViaAzure(cleanText, voiceSpec, lang);
    let clip: CachedClip;
    if (azureMp3) {
      clip = { buffer: azureMp3, contentType: 'audio/mpeg', provider: 'azure' };
    } else {
      // 2. Optional Google Cloud Neural2 TTS fast-lane (1M free chars/mo, ~0.4s MP3)
      const googleMp3 = await synthesizeViaGoogleCloud(cleanText, voiceSpec, lang);
      if (googleMp3) {
        clip = { buffer: googleMp3, contentType: 'audio/mpeg', provider: 'google_neural' };
      } else {
        // 3. Built-in Gemini 3.8 Flash Lite / Flash Studio TTS
        const wav = await synthesizeViaGemini(cleanText, voiceSpec, lang);
        clip = { buffer: wav, contentType: 'audio/wav', provider: 'gemini' };
      }
    }

    clipCache.set(cacheKey, clip);
    while (clipCache.size > MAX_CACHE_ITEMS) {
      const oldest = clipCache.keys().next().value;
      if (!oldest) break;
      clipCache.delete(oldest);
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', clip.contentType);
    res.setHeader('Content-Length', String(clip.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.setHeader('X-TTS-Cache', 'MISS');
    res.setHeader('X-TTS-Provider', clip.provider);
    res.end(clip.buffer);
  } catch (err: any) {
    const msg = String(err?.message || '');
    const status =
      typeof err?.status === 'number'
        ? err.status
        : /429|RESOURCE_EXHAUSTED|quota/i.test(msg)
        ? 429
        : /503|UNAVAILABLE/i.test(msg)
        ? 503
        : /TIMEOUT/i.test(msg)
        ? 504
        : 502;
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (status === 429 || status === 503) {
      res.setHeader('Retry-After', '3');
    }
    res.end(
      JSON.stringify({
        error:
          status === 429 || status === 503
            ? 'Hệ thống tạo giọng đọc AI đang có nhiều lượt yêu cầu, vui lòng thử lại sau ít giây.'
            : 'Dịch vụ giọng đọc studio AI tạm thời bận, vui lòng thử lại sau vài giây.',
        code: 'TTS_UPSTREAM_ERROR',
      })
    );
  }
}
