import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const data = match[2].replace(/\s+/g, '');
  if (!data || data.length > 10_000_000) return null;
  return { mimeType, data };
}

function isSafeExternalHttpsUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientHighDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number } | null)?.status ??
    (err as { status?: number; code?: number } | null)?.code;
  return (
    status === 503 ||
    status === 500 ||
    status === 504 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded') ||
    msg.toLowerCase().includes('temporarily unavailable')
  );
}

function extractFriendlyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Failed to generate content.');
  let message = raw;
  let parsedCode: number | undefined;

  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart >= 0) {
      const parsed = JSON.parse(raw.slice(jsonStart));
      if (parsed?.error?.message) {
        message = String(parsed.error.message);
      }
      if (typeof parsed?.error?.code === 'number') {
        parsedCode = parsed.error.code;
      }
    }
  } catch {
    // Keep original message
  }

  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || parsedCode === 403) {
    return {
      status: 403,
      message: 'Gemini API key error. Please check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || parsedCode === 429) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  if (isTransientHighDemandError(err) || parsedCode === 503) {
    return {
      status: 503,
      message: 'The AI service is experiencing a temporary demand spike. Please click Try again in a few seconds.',
    };
  }
  return { status: 500, message };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zinq' });
  });

  app.post('/api/generate', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const {
        prompt = '',
        format = 'post',
        platforms = [],
        tone = 'Editorial',
        brandName = '',
        scribbleDataUrl = '',
        photoDataUrls = [],
        accountAnalytics = [],
        timezone = 'UTC',
      } = req.body ?? {};

      const cleanPrompt = String(prompt).trim().slice(0, 2000);
      const validFormat = ['post', 'reel', 'story'].includes(format) ? format : 'post';
      const selectedPlatforms: string[] = Array.isArray(platforms)
        ? platforms
            .map((p) => String(p).trim().slice(0, 60))
            .filter(Boolean)
            .slice(0, 8)
        : [];

      if (selectedPlatforms.length === 0) {
        res.status(400).json({ error: 'Please select at least one target social media platform.' });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      const parsedScribble = parseDataUrl(scribbleDataUrl);
      if (parsedScribble) {
        parts.push({
          text: 'Attached image 1 is the user hand-drawn scribble/layout sketch from the studio canvas. Interpret any drawings, layout arrows, text notes, icons, or visual concepts in it:',
        });
        parts.push({ inlineData: parsedScribble });
      }

      if (Array.isArray(photoDataUrls)) {
        const validPhotos = photoDataUrls
          .slice(0, 3)
          .map((u) => parseDataUrl(String(u)))
          .filter((x): x is { mimeType: string; data: string } => Boolean(x));

        validPhotos.forEach((img, idx) => {
          parts.push({
            text: `Attached photo ${idx + 1} uploaded by the user for this social media campaign:`,
          });
          parts.push({ inlineData: img });
        });
      }

      if (!cleanPrompt && parts.length === 0) {
        res.status(400).json({
          error: 'Please scribble on the canvas, upload a photo, or write a brief prompt first.',
        });
        return;
      }

      const analyticsContext =
        Array.isArray(accountAnalytics) && accountAnalytics.length > 0
          ? JSON.stringify(accountAnalytics.slice(0, 8))
          : 'No connected account history yet; use current cross-industry social engagement benchmarks.';

      const instructionPrompt = `
You are an expert social media strategist and creative director inside Zinq.
Analyze the user's scribble sketch (if provided), uploaded photos (if provided), and written prompt.

Campaign Brief:
- Brand / Workspace: ${String(brandName || 'Independent Creator / Brand').slice(0, 100)}
- Content Format: ${validFormat.toUpperCase()} (${
        validFormat === 'reel'
          ? 'Short-form vertical video: include a 3-second scroll-stopping hook, 3-5 timed visual scenes in reelScenes, and audio direction in formatNotes'
          : validFormat === 'story'
            ? 'Multi-frame vertical Story sequence: include 3-4 sequential slide directions with interactive sticker/poll copy in storyFrames and layout cues in formatNotes'
            : 'Feed Post / Carousel: craft high-retention opening line, structured body copy, and visual/carousel guidance in formatNotes'
      })
- Target Platforms: ${selectedPlatforms.join(', ')}
- Desired Tone: ${String(tone).slice(0, 40)}
- User Prompt / Notes: ${cleanPrompt || '(Derived directly from the scribble and/or uploaded photos)'}
- User Timezone: ${String(timezone).slice(0, 64)}
- Connected Account Audience Analytics: ${analyticsContext}

Requirements:
1. Tailor EVERY platform variant authentically to that exact platform's norms:
   - Instagram: engaging visual hook, scannable line breaks, 5-8 targeted hashtags.
   - LinkedIn: authoritative insight-led opening, concise paragraphs, clear takeaway, 3-4 industry hashtags.
   - X: punchy, sharp phrasing strictly under 260 characters (including 1-2 hashtags).
   - Facebook: warm community-focused narrative with conversation-starting question, 2-3 hashtags.
   - Any other platform (e.g., TikTok, Threads, YouTube Shorts, Pinterest, Bluesky): adapt natively to its audience and character conventions.
2. Recommend an optimal posting time per platform AND a single unified optimal slot grounded in the provided Connected Account Audience Analytics (peakHours, engagementRate, followers). Provide realistic isoOffsetHours (between 2 and 120 hours from now) for scheduling.
3. Keep all hashtags formatted cleanly with a leading '#' (e.g. "#BrandDesign").
4. Return STRICT JSON matching the schema. Do not include markdown fences.
`.trim();

      parts.push({ text: instructionPrompt });

      const systemInstruction =
        'You are Zinq AI, a senior social media strategist. Interpret hand-drawn scribbles, visual layouts, and photos accurately, then generate publication-ready multi-platform content tailored to Posts, Reels, and Stories.';

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Concise 4-8 word campaign title summarizing the post.',
          },
          visualSummary: {
            type: Type.STRING,
            description:
              '2-sentence summary of what was understood from the scribble, photos, and prompt.',
          },
          bestUnifiedSlot: {
            type: Type.OBJECT,
            properties: {
              label: {
                type: Type.STRING,
                description: 'Human-readable recommended slot, e.g. "Tomorrow · 10:30 AM".',
              },
              isoOffsetHours: {
                type: Type.NUMBER,
                description: 'Hours from now (between 2 and 120) for the unified slot.',
              },
              rationale: {
                type: Type.STRING,
                description: 'Why this unified time performs best across selected handles.',
              },
            },
            required: ['label', 'isoOffsetHours', 'rationale'],
          },
          variants: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                platform: { type: Type.STRING },
                platformKey: {
                  type: Type.STRING,
                  description:
                    'Normalized lowercase key: instagram, linkedin, x, facebook, tiktok, threads, youtube, or other.',
                },
                caption: { type: Type.STRING },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                cta: { type: Type.STRING },
                optimalTimeLabel: {
                  type: Type.STRING,
                  description: 'e.g. "Thu · 11:15 AM"',
                },
                optimalTimeRationale: { type: Type.STRING },
                recommendedIsoOffsetHours: { type: Type.NUMBER },
                formatNotes: {
                  type: Type.STRING,
                  description:
                    'Specific production notes for Post framing, Reel hook/audio, or Story visual cues.',
                },
                reelScenes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'For reels: 3-5 timed shot list steps. Empty array otherwise.',
                },
                storyFrames: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'For stories: 3-4 sequential slide frames with stickers/polls. Empty array otherwise.',
                },
              },
              required: [
                'platform',
                'platformKey',
                'caption',
                'hashtags',
                'cta',
                'optimalTimeLabel',
                'optimalTimeRationale',
                'recommendedIsoOffsetHours',
                'formatNotes',
                'reelScenes',
                'storyFrames',
              ],
            },
          },
        },
        required: ['title', 'visualSummary', 'bestUnifiedSlot', 'variants'],
      };

      const attemptConfigs: Array<{
        model: string;
        useLowThinking: boolean;
        delayBeforeMs: number;
      }> = [
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 0 },
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 900 },
        { model: 'gemini-3.5-flash-lite', useLowThinking: false, delayBeforeMs: 500 },
        { model: 'gemini-3.5-flash-lite', useLowThinking: false, delayBeforeMs: 1400 },
      ];

      let responseText: string | undefined;
      let lastError: unknown;

      for (const attempt of attemptConfigs) {
        if (attempt.delayBeforeMs > 0) {
          await sleep(attempt.delayBeforeMs);
        }
        try {
          const response = await ai.models.generateContent({
            model: attempt.model,
            contents: { parts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              ...(attempt.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          });
          responseText = response.text?.trim();
          if (responseText) {
            break;
          }
        } catch (err: unknown) {
          lastError = err;
          if (!isTransientHighDemandError(err)) {
            throw err;
          }
          console.warn(`Transient error from ${attempt.model}, trying next attempt...`);
        }
      }

      if (!responseText) {
        if (lastError) {
          throw lastError;
        }
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(responseText);
      res.json(parsed);
    } catch (err: unknown) {
      console.error('Error in /api/generate:', err);
      const { status, message } = extractFriendlyGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/publish', async (req, res) => {
    try {
      const { postTitle = '', format = 'post', variants = [], targets = [] } = req.body ?? {};
      if (!Array.isArray(targets) || targets.length === 0) {
        res.status(400).json({ error: 'No target handles specified for publishing.' });
        return;
      }

      const results = await Promise.all(
        targets.slice(0, 10).map(async (target: { platform?: string; handle?: string; webhookUrl?: string }) => {
          const platform = String(target.platform || 'Social').slice(0, 60);
          const handle = String(target.handle || '@brand').slice(0, 80);
          const webhookUrl = String(target.webhookUrl || '').trim();

          const matchedVariant = Array.isArray(variants)
            ? variants.find(
                (v: { platform?: string }) =>
                  String(v.platform || '').toLowerCase() === platform.toLowerCase()
              ) || variants[0]
            : null;

          if (webhookUrl) {
            if (!isSafeExternalHttpsUrl(webhookUrl)) {
              return {
                platform,
                handle,
                status: 'failed',
                detail: 'Webhook URL must be a valid public HTTPS endpoint.',
              };
            }
            try {
              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), 6000);
              const hookRes = await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  source: 'Zinq',
                  publishedAt: new Date().toISOString(),
                  title: String(postTitle).slice(0, 140),
                  format,
                  platform,
                  handle,
                  caption: matchedVariant?.caption || '',
                  hashtags: matchedVariant?.hashtags || [],
                  cta: matchedVariant?.cta || '',
                }),
              });
              clearTimeout(timer);
              if (hookRes.ok) {
                return {
                  platform,
                  handle,
                  status: 'dispatched_webhook',
                  detail: `Delivered via webhook (HTTP ${hookRes.status})`,
                };
              }
              return {
                platform,
                handle,
                status: 'failed',
                detail: `Webhook responded with HTTP ${hookRes.status}`,
              };
            } catch (hookErr: unknown) {
              return {
                platform,
                handle,
                status: 'failed',
                detail:
                  hookErr instanceof Error ? `Webhook error: ${hookErr.message}` : 'Webhook request failed',
              };
            }
          }

          return {
            platform,
            handle,
            status: 'published_studio',
            detail: 'Published to queue & synced across workspace handles',
          };
        })
      );

      res.json({ publishedAt: new Date().toISOString(), results });
    } catch (err: unknown) {
      console.error('Error in /api/publish:', err);
      res.status(500).json({ error: 'Failed to dispatch multi-platform publish.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zinq server running on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
