import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Film,
  ImagePlus,
  Layers,
  LayoutGrid,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X as XIcon,
} from 'lucide-react';
import { ScribbleCanvas, type ScribbleCanvasHandle } from './ScribbleCanvas';
import {
  FORMAT_OPTIONS,
  GENERATED_ASSETS,
  PLATFORM_OPTIONS,
  SAMPLE_STUDIO_PHOTOS,
  TONE_OPTIONS,
} from '../lib/constants';
import { compressImageToThumbnail, imageUrlToDataUrl } from '../lib/workspaceData';
import type {
  ContentFormat,
  GeneratedContentResponse,
  PlatformVariant,
  PublishDispatchResult,
  SocialAccount,
  SocialPost,
  ToneOption,
} from '../types';

interface UploadedPhoto {
  id: string;
  name: string;
  url: string;
}

interface ScribbleStudioProps {
  accounts: SocialAccount[];
  brandName: string;
  timezone: string;
  isSignedIn: boolean;
  onSavePost: (
    post: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<SocialPost | null>;
  onNavigateTab: (tab: 'schedule' | 'analytics' | 'accounts') => void;
}

function toDatetimeLocalString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function ScribbleStudio({
  accounts,
  brandName,
  timezone,
  isSignedIn,
  onSavePost,
  onNavigateTab,
}: ScribbleStudioProps) {
  const canvasRef = useRef<ScribbleCanvasHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [format, setFormat] = useState<ContentFormat>('post');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    'Instagram',
    'LinkedIn',
    'X',
    'Facebook',
  ]);
  const [includeOtherPlatform, setIncludeOtherPlatform] = useState<boolean>(false);
  const [otherPlatformName, setOtherPlatformName] = useState<string>('');
  const [prompt, setPrompt] = useState<string>('');
  const [tone, setTone] = useState<ToneOption>('Editorial');

  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [canvasBgPhotoId, setCanvasBgPhotoId] = useState<string | null>(null);
  const [strokeCount, setStrokeCount] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string>('');
  const [generated, setGenerated] = useState<GeneratedContentResponse | null>(null);
  const [activeVariantIndex, setActiveVariantIndex] = useState<number>(0);
  const [scheduledForInput, setScheduledForInput] = useState<string>(() =>
    toDatetimeLocalString(new Date(Date.now() + 18 * 3600 * 1000))
  );
  const [newHashtagInput, setNewHashtagInput] = useState<string>('');

  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [isScheduling, setIsScheduling] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    dispatches?: PublishDispatchResult[];
  } | null>(null);

  const activeBackgroundUrl = useMemo(() => {
    if (!canvasBgPhotoId) return null;
    return photos.find((p) => p.id === canvasBgPhotoId)?.url || null;
  }, [canvasBgPhotoId, photos]);

  const effectivePlatforms = useMemo(() => {
    const list = [...selectedPlatforms];
    if (includeOtherPlatform && otherPlatformName.trim()) {
      list.push(otherPlatformName.trim());
    }
    return Array.from(new Set(list));
  }, [selectedPlatforms, includeOtherPlatform, otherPlatformName]);

  const togglePlatform = (label: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const selectAllConnectedHandles = () => {
    const connectedNames = accounts
      .filter((a) => a.status === 'connected')
      .map((a) => {
        if (a.platform === 'other' && a.customPlatformName) return a.customPlatformName;
        const found = PLATFORM_OPTIONS.find((p) => p.key === a.platform);
        return found ? found.label : a.platform;
      });
    if (connectedNames.length > 0) {
      const standard = connectedNames.filter((name) =>
        PLATFORM_OPTIONS.some((p) => p.label.toLowerCase() === name.toLowerCase())
      );
      const custom = connectedNames.find(
        (name) => !PLATFORM_OPTIONS.some((p) => p.label.toLowerCase() === name.toLowerCase())
      );
      setSelectedPlatforms(Array.from(new Set(standard)));
      if (custom) {
        setIncludeOtherPlatform(true);
        setOtherPlatformName(custom);
      }
    } else {
      setSelectedPlatforms(['Instagram', 'LinkedIn', 'X', 'Facebook']);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 3 - photos.length);
    Array.from(files)
      .slice(0, remainingSlots)
      .forEach((file) => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (!dataUrl) return;
          const id = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          setPhotos((prev) => {
            const next = [...prev, { id, name: file.name, url: dataUrl }];
            if (prev.length === 0) setCanvasBgPhotoId(id);
            return next;
          });
        };
        reader.readAsDataURL(file);
      });
    e.target.value = '';
  };

  const attachSamplePhoto = (sample: (typeof SAMPLE_STUDIO_PHOTOS)[number]) => {
    if (photos.length >= 3) return;
    const id = `sample-${sample.id}-${Date.now()}`;
    setPhotos((prev) => {
      const next = [...prev, { id, name: sample.label, url: sample.url }];
      if (prev.length === 0) setCanvasBgPhotoId(id);
      return next;
    });
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    if (canvasBgPhotoId === id) {
      setCanvasBgPhotoId(null);
    }
  };

  const handleGenerate = async () => {
    setGenerateError('');
    setActionNotice(null);

    if (effectivePlatforms.length === 0) {
      setGenerateError('Select at least one target platform (Instagram, LinkedIn, X, Facebook, or Other).');
      return;
    }

    const hasCanvas = Boolean(canvasRef.current?.hasDrawings());
    if (!prompt.trim() && !hasCanvas && photos.length === 0) {
      setGenerateError('Scribble a layout, upload a photo, or write a quick prompt to generate content.');
      return;
    }

    setIsGenerating(true);
    try {
      const scribbleDataUrl = hasCanvas ? canvasRef.current?.exportCompositeDataUrl() || '' : '';
      const photoDataUrls = await Promise.all(
        photos.slice(0, 3).map((photo) => imageUrlToDataUrl(photo.url))
      );

      const accountAnalytics = accounts.map((acc) => ({
        platform: acc.platform === 'other' ? acc.customPlatformName || 'Other' : acc.platform,
        handle: acc.handle,
        followers: acc.followers,
        engagementRate: acc.engagementRate,
        peakHours: acc.peakHours,
      }));

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          format,
          platforms: effectivePlatforms,
          tone,
          brandName,
          timezone,
          scribbleDataUrl,
          photoDataUrls,
          accountAnalytics,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Content generation failed.');
      }

      setGenerated(data as GeneratedContentResponse);
      setActiveVariantIndex(0);

      const offsetHours = Number(data?.bestUnifiedSlot?.isoOffsetHours) || 18;
      setScheduledForInput(toDatetimeLocalString(new Date(Date.now() + offsetHours * 3600 * 1000)));
    } catch (err: unknown) {
      setGenerateError(err instanceof Error ? err.message : 'Unable to generate post content.');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateActiveVariant = (patch: Partial<PlatformVariant>) => {
    if (!generated) return;
    setGenerated({
      ...generated,
      variants: generated.variants.map((v, idx) =>
        idx === activeVariantIndex ? { ...v, ...patch } : v
      ),
    });
  };

  const addHashtagToActive = () => {
    if (!generated || !newHashtagInput.trim()) return;
    const raw = newHashtagInput.trim().replace(/\s+/g, '');
    const formatted = raw.startsWith('#') ? raw : `#${raw}`;
    const current = generated.variants[activeVariantIndex];
    if (!current || current.hashtags.includes(formatted)) {
      setNewHashtagInput('');
      return;
    }
    updateActiveVariant({ hashtags: [...current.hashtags, formatted] });
    setNewHashtagInput('');
  };

  const buildMediaThumbnail = async (): Promise<string> => {
    const firstPhoto = photos[0];
    if (firstPhoto && firstPhoto.url.startsWith('/src/assets/')) {
      return firstPhoto.url;
    }
    if (canvasRef.current?.hasDrawings()) {
      const composite = canvasRef.current.exportCompositeDataUrl();
      return compressImageToThumbnail(composite, 440);
    }
    if (firstPhoto) {
      return compressImageToThumbnail(firstPhoto.url, 440);
    }
    return '';
  };

  const handleSaveScheduleOrDraft = async (mode: 'scheduled' | 'draft') => {
    if (!generated) return;
    setIsScheduling(true);
    setActionNotice(null);
    try {
      const mediaPreviewUrl = await buildMediaThumbnail();
      const isoSchedule =
        mode === 'scheduled' && scheduledForInput
          ? new Date(scheduledForInput).toISOString()
          : '';

      await onSavePost({
        title: generated.title || 'Untitled Campaign',
        prompt: prompt.trim() || generated.visualSummary,
        format,
        tone,
        visualSummary: generated.visualSummary,
        mediaPreviewUrl,
        platforms: generated.variants.map((v) => v.platform),
        variants: generated.variants,
        status: mode,
        scheduledFor: isoSchedule,
        publishedAt: '',
        metrics: { impressions: 0, likes: 0, comments: 0, shares: 0, saves: 0, clicks: 0 },
      });

      setActionNotice({
        type: 'success',
        text:
          mode === 'scheduled'
            ? `Scheduled across ${generated.variants.length} platform${
                generated.variants.length > 1 ? 's' : ''
              } for ${new Date(isoSchedule).toLocaleString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}.`
            : 'Saved to drafts in your publishing queue.',
      });
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save post.',
      });
    } finally {
      setIsScheduling(false);
    }
  };

  const handlePublishAllNow = async () => {
    if (!generated) return;
    setIsPublishing(true);
    setActionNotice(null);
    try {
      const targets = generated.variants.map((variant) => {
        const matchedAccount = accounts.find(
          (acc) =>
            acc.status === 'connected' &&
            (acc.platform.toLowerCase() === variant.platformKey.toLowerCase() ||
              acc.customPlatformName.toLowerCase() === variant.platform.toLowerCase())
        );
        return {
          platform: variant.platform,
          handle: matchedAccount?.handle || `@${(brandName || 'brand').toLowerCase().replace(/\s+/g, '')}`,
          webhookUrl: matchedAccount?.autoPublishEnabled ? matchedAccount.webhookUrl : '',
        };
      });

      const pubRes = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postTitle: generated.title,
          format,
          variants: generated.variants,
          targets,
        }),
      });
      const pubData = await pubRes.json();
      if (!pubRes.ok) {
        throw new Error(pubData.error || 'Publishing request failed.');
      }

      const mediaPreviewUrl = await buildMediaThumbnail();
      const nowIso = pubData.publishedAt || new Date().toISOString();

      await onSavePost({
        title: generated.title || 'Published Multi-Platform Post',
        prompt: prompt.trim() || generated.visualSummary,
        format,
        tone,
        visualSummary: generated.visualSummary,
        mediaPreviewUrl,
        platforms: generated.variants.map((v) => v.platform),
        variants: generated.variants,
        status: 'published',
        scheduledFor: nowIso,
        publishedAt: nowIso,
        metrics: { impressions: 0, likes: 0, comments: 0, shares: 0, saves: 0, clicks: 0 },
      });

      setActionNotice({
        type: 'success',
        text: `Published simultaneously to ${targets.length} handle${targets.length > 1 ? 's' : ''}.`,
        dispatches: pubData.results as PublishDispatchResult[],
      });
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Publishing failed.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const activeVariant = generated?.variants[activeVariantIndex] || null;
  const previewVisual = activeBackgroundUrl || photos[0]?.url || '';
  const activeCharCount = activeVariant
    ? activeVariant.caption.length +
      (activeVariant.hashtags.length > 0 ? activeVariant.hashtags.join(' ').length + 1 : 0)
    : 0;
  const activePlatformMeta = activeVariant
    ? PLATFORM_OPTIONS.find(
        (p) =>
          p.key === activeVariant.platformKey ||
          p.label.toLowerCase() === activeVariant.platform.toLowerCase()
      )
    : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT WORKBENCH: Format + Platforms + Scribble Canvas + Photos + Prompt */}
      <div className="xl:col-span-7 space-y-5">
        {/* Step 1: Format & Target Platforms */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                1. Choose format and target platforms
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tell Zinq whether you are building a Post, Reel, or Story and which channels to tailor it for.
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 self-start sm:self-auto">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFormat(opt.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    format === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.key === 'post' && <LayoutGrid className="w-3.5 h-3.5" />}
                  {opt.key === 'reel' && <Film className="w-3.5 h-3.5" />}
                  {opt.key === 'story' && <Layers className="w-3.5 h-3.5" />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-medium text-slate-700">
                Which social platforms is this {format} for?
              </span>
              <button
                type="button"
                onClick={selectAllConnectedHandles}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Select all connected handles
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PLATFORM_OPTIONS.map((p) => {
                const isSelected = selectedPlatforms.includes(p.label);
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => togglePlatform(p.label)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-blue-700" />}
                    <span>{p.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIncludeOtherPlatform((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  includeOtherPlatform
                    ? 'bg-blue-50 border-blue-600 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {includeOtherPlatform && <Check className="w-3.5 h-3.5 text-blue-700" />}
                <span>Other platform</span>
              </button>
            </div>

            {includeOtherPlatform && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={otherPlatformName}
                  onChange={(e) => setOtherPlatformName(e.target.value)}
                  maxLength={50}
                  placeholder="Enter platform name (e.g. Pinterest, Bluesky, Substack Notes)"
                  className="w-full sm:w-80 text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
            )}
          </div>
        </section>

        {/* Step 2: Interactive Scribble Artboard */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                2. Scribble your idea and attach photos
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sketch a rough layout, circle a focal point over an uploaded photo, or jot callouts directly on the board.
              </p>
            </div>
            {canvasBgPhotoId && (
              <button
                type="button"
                onClick={() => setCanvasBgPhotoId(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Remove photo from board
              </button>
            )}
          </div>

          <ScribbleCanvas
            ref={canvasRef}
            format={format}
            backgroundPhotoUrl={activeBackgroundUrl}
            onChangeCount={setStrokeCount}
          />

          {/* Photo Attachments Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-900">Photos</span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span className="font-mono tabular-nums">{photos.length}/3 attached</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photos.length >= 3}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Upload Photos</span>
                </button>
              </div>
            </div>

            {photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {photos.map((photo) => {
                  const isBg = canvasBgPhotoId === photo.id;
                  return (
                    <div
                      key={photo.id}
                      className={`relative rounded-lg overflow-hidden border ${
                        isBg ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-24 object-cover bg-slate-100"
                      />
                      <div className="p-2 bg-white flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setCanvasBgPhotoId(isBg ? null : photo.id)}
                          className="text-[11px] font-medium text-blue-700 hover:underline truncate"
                        >
                          {isBg ? 'On board' : 'Annotate on board'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removePhoto(photo.id)}
                          aria-label={`Remove ${photo.name}`}
                          className="text-slate-400 hover:text-red-600 p-0.5 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Upload your own product or lifestyle photos, or test quickly with a studio image:
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {SAMPLE_STUDIO_PHOTOS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => attachSamplePhoto(sample)}
                      className="inline-flex items-center gap-2 pr-2.5 pl-1 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <img
                        src={sample.url}
                        alt={sample.label}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded object-cover"
                      />
                      <span>{sample.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Step 3: Prompt, Tone & Generate */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              3. Add context prompt and generate
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-slate-500 mr-1">Tone</span>
              {TONE_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    tone === t
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={2000}
            placeholder="Describe what you want to share, key product details, launch dates, or offers. You can also keep this brief if your scribble and photos tell the story."
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 focus:outline-none focus:bg-white focus:border-blue-600 resize-y"
          />

          {generateError && (
            <div className="flex items-center justify-between gap-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              <span>{generateError}</span>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0"
              >
                Try again
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              <span>{effectivePlatforms.length} platforms selected</span>
              <span className="mx-1.5">·</span>
              <span>{strokeCount > 0 ? 'Scribble included' : 'No scribble yet'}</span>
              <span className="mx-1.5">·</span>
              <span>
                {photos.length} photo{photos.length === 1 ? '' : 's'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing sketch & generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Captions & Hashtags</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* RIGHT PANEL: Tailored Platform Output, Optimal Timing & Publish All */}
      <aside className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        {!generated ? (
          <div className="p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h3 className="text-base font-semibold text-slate-900">
                Platform-ready output appears here
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Sketch a quick layout or upload photos on the left, then generate tailored copy, hashtags, Reel storyboards, or Story slides for every selected channel at once.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100 text-left space-y-3 text-xs text-slate-600">
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-900">Multimodal understanding</span>
                <span className="text-slate-500 text-right">Reads canvas scribbles + photos</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-900">Native channel formatting</span>
                <span className="text-slate-500 text-right">Instagram, LinkedIn, X, Facebook & more</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-900">Optimal time suggestions</span>
                <span className="text-slate-500 text-right">Grounded in your audience analytics</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-900">One-click publish all</span>
                <span className="text-slate-500 text-right">Post to all connected handles together</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* Campaign Title + Visual Understanding */}
            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="capitalize">{format} campaign</span>
                <span>{generated.variants.length} platform variants ready</span>
              </div>
              <input
                type="text"
                value={generated.title}
                onChange={(e) => setGenerated({ ...generated, title: e.target.value })}
                className="w-full text-lg font-display font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none pb-0.5"
              />
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                <span className="font-medium text-slate-800">Visual read: </span>
                {generated.visualSummary}
              </p>
            </div>

            {/* Platform Tabs */}
            <div className="px-5 pt-3 pb-2 bg-slate-50/70">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {generated.variants.map((variant, idx) => (
                  <button
                    key={`${variant.platform}-${idx}`}
                    type="button"
                    onClick={() => setActiveVariantIndex(idx)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      idx === activeVariantIndex
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {variant.platform}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Variant Preview & Editor */}
            {activeVariant && (
              <div className="p-5 space-y-4">
                {/* Native Preview Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={GENERATED_ASSETS.avatar}
                      alt="Brand profile"
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {brandName || 'Zinq Studio'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {activeVariant.platform} · {format.charAt(0).toUpperCase() + format.slice(1)}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`text-xs font-mono tabular-nums shrink-0 ${
                      activePlatformMeta && activeCharCount > activePlatformMeta.charLimit
                        ? 'text-red-600 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {activeCharCount}
                    {activePlatformMeta ? ` / ${activePlatformMeta.charLimit}` : ''} chars
                  </div>
                </div>

                {/* Visual Preview Thumbnail */}
                {previewVisual && (
                  <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100 max-h-48 flex items-center justify-center">
                    <img
                      src={previewVisual}
                      alt="Attached campaign visual"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-48 object-cover"
                    />
                  </div>
                )}

                {/* Editable Caption */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Caption ({activeVariant.platform})
                  </label>
                  <textarea
                    rows={5}
                    value={activeVariant.caption}
                    onChange={(e) => updateActiveVariant({ caption: e.target.value })}
                    className="w-full text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                {/* Call to Action */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Call to action
                  </label>
                  <input
                    type="text"
                    value={activeVariant.cta}
                    onChange={(e) => updateActiveVariant({ cta: e.target.value })}
                    className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                {/* Hashtags */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-slate-700">Hashtags</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {activeVariant.hashtags.length} tags
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-blue-700">
                    {activeVariant.hashtags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1 font-medium">
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveVariant({
                              hashtags: activeVariant.hashtags.filter((h) => h !== tag),
                            })
                          }
                          aria-label={`Remove ${tag}`}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <XIcon className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      value={newHashtagInput}
                      onChange={(e) => setNewHashtagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addHashtagToActive();
                        }
                      }}
                      placeholder="Add #hashtag"
                      className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg w-40 focus:outline-none focus:bg-white focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={addHashtagToActive}
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 px-2.5 py-1.5 border border-slate-200 rounded-lg whitespace-nowrap shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Reel Storyboard or Story Slide Sequence */}
                {format === 'reel' && activeVariant.reelScenes && activeVariant.reelScenes.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">Reel shot list</div>
                    <ol className="space-y-1.5 text-xs text-slate-600 list-decimal list-inside">
                      {activeVariant.reelScenes.map((scene, i) => (
                        <li key={i} className="leading-relaxed">
                          {scene}
                        </li>
                      ))}
                    </ol>
                    {activeVariant.formatNotes && (
                      <p className="text-xs text-slate-500 pt-1">
                        <span className="font-medium text-slate-700">Audio & pacing: </span>
                        {activeVariant.formatNotes}
                      </p>
                    )}
                  </div>
                )}

                {format === 'story' && activeVariant.storyFrames && activeVariant.storyFrames.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">Story slide sequence</div>
                    <ol className="space-y-1.5 text-xs text-slate-600 list-decimal list-inside">
                      {activeVariant.storyFrames.map((frame, i) => (
                        <li key={i} className="leading-relaxed">
                          {frame}
                        </li>
                      ))}
                    </ol>
                    {activeVariant.formatNotes && (
                      <p className="text-xs text-slate-500 pt-1">
                        <span className="font-medium text-slate-700">Layout cue: </span>
                        {activeVariant.formatNotes}
                      </p>
                    )}
                  </div>
                )}

                {format === 'post' && activeVariant.formatNotes && (
                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="font-medium text-slate-700">Framing note: </span>
                    {activeVariant.formatNotes}
                  </p>
                )}

                {/* Per-platform Optimal Time Insight */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Clock className="w-3.5 h-3.5 text-blue-700" />
                      <span>Optimal for {activeVariant.platform}: {activeVariant.optimalTimeLabel}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const offset = Number(activeVariant.recommendedIsoOffsetHours) || 18;
                        setScheduledForInput(
                          toDatetimeLocalString(new Date(Date.now() + offset * 3600 * 1000))
                        );
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      Use slot
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeVariant.optimalTimeRationale}
                  </p>
                </div>
              </div>
            )}

            {/* Schedule & One-Click Publish All Controls */}
            <div className="p-5 bg-slate-50/70 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="schedule-dt" className="text-xs font-semibold text-slate-900">
                    Unified schedule time
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const offset = Number(generated.bestUnifiedSlot.isoOffsetHours) || 18;
                      setScheduledForInput(
                        toDatetimeLocalString(new Date(Date.now() + offset * 3600 * 1000))
                      );
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                  >
                    Recommended: {generated.bestUnifiedSlot.label}
                  </button>
                </div>
                <input
                  id="schedule-dt"
                  type="datetime-local"
                  value={scheduledForInput}
                  onChange={(e) => setScheduledForInput(e.target.value)}
                  className="w-full text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-600"
                />
                <p className="text-[11px] text-slate-500">{generated.bestUnifiedSlot.rationale}</p>
              </div>

              {actionNotice && (
                <div
                  className={`rounded-lg p-3 text-xs border space-y-2 ${
                    actionNotice.type === 'success'
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <div className="font-medium">{actionNotice.text}</div>
                  {actionNotice.dispatches && actionNotice.dispatches.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-green-800">
                      {actionNotice.dispatches.map((d, i) => (
                        <li key={i} className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {d.platform} ({d.handle})
                          </span>
                          <span>{d.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {actionNotice.type === 'success' && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('schedule')}
                      className="text-xs font-semibold underline"
                    >
                      View in Schedule & Queue
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePublishAllNow}
                  disabled={isPublishing || isScheduling}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {isPublishing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Post to All {generated.variants.length} Handles Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveScheduleOrDraft('scheduled')}
                  disabled={isPublishing || isScheduling}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveScheduleOrDraft('draft')}
                  disabled={isPublishing || isScheduling}
                  className="inline-flex items-center justify-center px-3 py-2.5 text-xs font-medium bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  Draft
                </button>
              </div>

              {!isSignedIn && (
                <p className="text-[11px] text-slate-500">
                  Working in preview session. Sign in with Google in the top bar to sync schedules and analytics to your cloud workspace.
                </p>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
