import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  ArrowUpRight,
  Eraser,
  Highlighter,
  PenTool,
  RotateCcw,
  Square,
  Trash2,
  Type as TypeIcon,
  Wand2,
} from 'lucide-react';
import type { ContentFormat } from '../types';

export type DrawTool = 'pen' | 'highlighter' | 'arrow' | 'rect' | 'text' | 'eraser';

interface StrokeElement {
  id: string;
  tool: DrawTool;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
  text?: string;
}

export interface ScribbleCanvasHandle {
  hasDrawings: () => boolean;
  exportCompositeDataUrl: () => string;
  clear: () => void;
}

interface ScribbleCanvasProps {
  format: ContentFormat;
  backgroundPhotoUrl: string | null;
  onChangeCount?: (count: number) => void;
}

const INK_COLORS = [
  { hex: '#0F172A', name: 'Slate Ink' },
  { hex: '#1D4ED8', name: 'Cobalt' },
  { hex: '#DC2626', name: 'Crimson' },
  { hex: '#16A34A', name: 'Forest' },
  { hex: '#D97706', name: 'Amber' },
  { hex: '#FFFFFF', name: 'White Chalk' },
];

const WIDTH_OPTIONS = [
  { value: 2.5, label: 'Fine' },
  { value: 5, label: 'Medium' },
  { value: 9, label: 'Bold' },
];

const CANVAS_W = 840;
const CANVAS_H = 520;

export const ScribbleCanvas = forwardRef<ScribbleCanvasHandle, ScribbleCanvasProps>(
  function ScribbleCanvas({ format, backgroundPhotoUrl, onChangeCount }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const bgImageRef = useRef<HTMLImageElement | null>(null);

    const [tool, setTool] = useState<DrawTool>('pen');
    const [color, setColor] = useState<string>('#0F172A');
    const [strokeWidth, setStrokeWidth] = useState<number>(5);
    const [elements, setElements] = useState<StrokeElement[]>([]);
    const [activeElement, setActiveElement] = useState<StrokeElement | null>(null);
    const [bgLoadedKey, setBgLoadedKey] = useState<string>('');
    const [pendingTextPos, setPendingTextPos] = useState<{ x: number; y: number } | null>(null);
    const [textDraft, setTextDraft] = useState<string>('');

    useEffect(() => {
      onChangeCount?.(elements.length);
    }, [elements.length, onChangeCount]);

    useEffect(() => {
      if (!backgroundPhotoUrl) {
        bgImageRef.current = null;
        setBgLoadedKey('none');
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        bgImageRef.current = img;
        setBgLoadedKey(`${backgroundPhotoUrl}-${Date.now()}`);
      };
      img.onerror = () => {
        bgImageRef.current = null;
        setBgLoadedKey('err');
      };
      img.src = backgroundPhotoUrl;
    }, [backgroundPhotoUrl]);

    const drawElement = useCallback((ctx: CanvasRenderingContext2D, el: StrokeElement) => {
      if (el.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (el.tool === 'highlighter') {
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = el.color;
        ctx.lineWidth = el.width * 3.2;
      } else if (el.tool === 'eraser') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = el.width * 3.5;
      } else {
        ctx.strokeStyle = el.color;
        ctx.fillStyle = el.color;
        ctx.lineWidth = el.width;
      }

      if (el.tool === 'text' && el.text) {
        const pt = el.points[0];
        ctx.font = `600 ${Math.max(20, el.width * 4.2)}px "Bricolage Grotesque", sans-serif`;
        ctx.fillStyle = el.color;
        ctx.fillText(el.text, pt.x, pt.y);
        ctx.restore();
        return;
      }

      if (el.tool === 'rect' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
        ctx.restore();
        return;
      }

      if (el.tool === 'arrow' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();

        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const headLen = 14 + el.width * 1.4;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle - Math.PI / 6),
          end.y - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle + Math.PI / 6),
          end.y - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(el.points[0].x, el.points[0].y);
      for (let i = 1; i < el.points.length; i++) {
        ctx.lineTo(el.points[i].x, el.points[i].y);
      }
      if (el.points.length === 1) {
        ctx.lineTo(el.points[0].x + 0.5, el.points[0].y + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    }, []);

    const renderScene = useCallback(
      (includeGuides: boolean) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Draw subtle studio dot grid when no photo backdrop
        if (!bgImageRef.current) {
          ctx.fillStyle = '#CBD5E1';
          for (let gx = 24; gx < CANVAS_W; gx += 24) {
            for (let gy = 24; gy < CANVAS_H; gy += 24) {
              ctx.fillRect(gx, gy, 1.5, 1.5);
            }
          }
        } else {
          const img = bgImageRef.current;
          const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const dx = (CANVAS_W - drawW) / 2;
          const dy = (CANVAS_H - drawH) / 2;
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          ctx.drawImage(img, dx, dy, drawW, drawH);
        }

        // Subtle aspect framing guide (only in live editor, omitted on clean export if desired)
        if (includeGuides) {
          ctx.save();
          ctx.strokeStyle = 'rgba(29, 78, 216, 0.22)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 1.5;
          if (format === 'reel' || format === 'story') {
            const frameW = Math.round(CANVAS_H * (9 / 16));
            const frameX = Math.round((CANVAS_W - frameW) / 2);
            ctx.strokeRect(frameX, 12, frameW, CANVAS_H - 24);
          } else {
            const frameW = Math.round(CANVAS_H * 0.92);
            const frameX = Math.round((CANVAS_W - frameW) / 2);
            ctx.strokeRect(frameX, 16, frameW, CANVAS_H - 32);
          }
          ctx.restore();
        }

        elements.forEach((el) => drawElement(ctx, el));
        if (activeElement) {
          drawElement(ctx, activeElement);
        }
      },
      [elements, activeElement, drawElement, format, bgLoadedKey]
    );

    useEffect(() => {
      renderScene(true);
    }, [renderScene]);

    useImperativeHandle(
      ref,
      () => ({
        hasDrawings: () => elements.length > 0 || Boolean(bgImageRef.current),
        exportCompositeDataUrl: () => {
          renderScene(false);
          const url = canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
          renderScene(true);
          return url;
        },
        clear: () => {
          setElements([]);
          setActiveElement(null);
          setPendingTextPos(null);
        },
      }),
      [elements.length, renderScene]
    );

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
        y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pt = getCanvasPoint(e);
      if (tool === 'text') {
        setPendingTextPos(pt);
        setTextDraft('');
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveElement({
        id: `el-${Date.now()}`,
        tool,
        color,
        width: strokeWidth,
        points: [pt],
      });
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!activeElement) return;
      const pt = getCanvasPoint(e);
      if (activeElement.tool === 'arrow' || activeElement.tool === 'rect') {
        setActiveElement({
          ...activeElement,
          points: [activeElement.points[0], pt],
        });
      } else {
        setActiveElement({
          ...activeElement,
          points: [...activeElement.points, pt],
        });
      }
    };

    const handlePointerUp = () => {
      if (!activeElement) return;
      setElements((prev) => [...prev, activeElement]);
      setActiveElement(null);
    };

    const commitTextAnnotation = () => {
      if (pendingTextPos && textDraft.trim()) {
        setElements((prev) => [
          ...prev,
          {
            id: `txt-${Date.now()}`,
            tool: 'text',
            color,
            width: strokeWidth,
            points: [pendingTextPos],
            text: textDraft.trim().slice(0, 60),
          },
        ]);
      }
      setPendingTextPos(null);
      setTextDraft('');
    };

    const insertQuickWireframe = () => {
      const now = Date.now();
      const preset: StrokeElement[] =
        format === 'reel'
          ? [
              {
                id: `q1-${now}`,
                tool: 'rect',
                color: '#1D4ED8',
                width: 3,
                points: [
                  { x: 280, y: 40 },
                  { x: 560, y: 480 },
                ],
              },
              {
                id: `q2-${now}`,
                tool: 'text',
                color: '#0F172A',
                width: 6,
                points: [{ x: 315, y: 110 }],
                text: 'HOOK: 3-SEC REVEAL',
              },
              {
                id: `q3-${now}`,
                tool: 'arrow',
                color: '#DC2626',
                width: 4,
                points: [
                  { x: 140, y: 240 },
                  { x: 270, y: 240 },
                ],
              },
              {
                id: `q4-${now}`,
                tool: 'text',
                color: '#DC2626',
                width: 5,
                points: [{ x: 60, y: 215 }],
                text: 'Fast cut + zoom',
              },
              {
                id: `q5-${now}`,
                tool: 'text',
                color: '#1D4ED8',
                width: 5,
                points: [{ x: 325, y: 440 }],
                text: 'CTA: Link in bio',
              },
            ]
          : format === 'story'
            ? [
                {
                  id: `q1-${now}`,
                  tool: 'rect',
                  color: '#1D4ED8',
                  width: 3,
                  points: [
                    { x: 285, y: 36 },
                    { x: 555, y: 484 },
                  ],
                },
                {
                  id: `q2-${now}`,
                  tool: 'text',
                  color: '#0F172A',
                  width: 6,
                  points: [{ x: 325, y: 115 }],
                  text: 'SLIDE 1: LAUNCH',
                },
                {
                  id: `q3-${now}`,
                  tool: 'rect',
                  color: '#D97706',
                  width: 4,
                  points: [
                    { x: 325, y: 295 },
                    { x: 515, y: 375 },
                  ],
                },
                {
                  id: `q4-${now}`,
                  tool: 'text',
                  color: '#D97706',
                  width: 5,
                  points: [{ x: 345, y: 343 }],
                  text: 'POLL: YES / TELL ME',
                },
              ]
            : [
                {
                  id: `q1-${now}`,
                  tool: 'rect',
                  color: '#1D4ED8',
                  width: 3,
                  points: [
                    { x: 185, y: 50 },
                    { x: 655, y: 470 },
                  ],
                },
                {
                  id: `q2-${now}`,
                  tool: 'text',
                  color: '#0F172A',
                  width: 6,
                  points: [{ x: 245, y: 115 }],
                  text: 'NEW RELEASE HERO',
                },
                {
                  id: `q3-${now}`,
                  tool: 'arrow',
                  color: '#16A34A',
                  width: 4,
                  points: [
                    { x: 60, y: 280 },
                    { x: 290, y: 265 },
                  ],
                },
                {
                  id: `q4-${now}`,
                  tool: 'text',
                  color: '#16A34A',
                  width: 5,
                  points: [{ x: 42, y: 250 }],
                  text: 'Highlight key craft',
                },
              ];
      setElements((prev) => [...prev, ...preset]);
    };

    const toolsList: Array<{ key: DrawTool; label: string; icon: React.ReactNode }> = [
      { key: 'pen', label: 'Pen', icon: <PenTool className="w-3.5 h-3.5" /> },
      { key: 'highlighter', label: 'Marker', icon: <Highlighter className="w-3.5 h-3.5" /> },
      { key: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
      { key: 'rect', label: 'Frame', icon: <Square className="w-3.5 h-3.5" /> },
      { key: 'text', label: 'Label', icon: <TypeIcon className="w-3.5 h-3.5" /> },
      { key: 'eraser', label: 'Eraser', icon: <Eraser className="w-3.5 h-3.5" /> },
    ];

    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Canvas Toolbar */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 flex-wrap">
            {toolsList.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTool(item.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  tool === item.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Ink Swatches */}
            <div className="flex items-center gap-1.5" role="group" aria-label="Ink color">
              {INK_COLORS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  onClick={() => setColor(swatch.hex)}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    color === swatch.hex
                      ? 'scale-110 ring-2 ring-blue-600 ring-offset-1 border-slate-400'
                      : 'border-slate-300 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>

            <div className="h-4 w-px bg-slate-200" />

            {/* Stroke Width */}
            <div className="flex items-center gap-1">
              {WIDTH_OPTIONS.map((w) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={() => setStrokeWidth(w.value)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    strokeWidth === w.value
                      ? 'bg-slate-200 text-slate-900'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-slate-200" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={insertQuickWireframe}
                title="Drop a quick layout scribble onto the canvas"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Quick Sketch</span>
              </button>
              <button
                type="button"
                onClick={() => setElements((prev) => prev.slice(0, -1))}
                disabled={elements.length === 0}
                title="Undo last stroke"
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg disabled:opacity-40 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setElements([]);
                  setPendingTextPos(null);
                }}
                disabled={elements.length === 0}
                title="Clear all scribbles"
                className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-40 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Drawing Surface */}
        <div className="relative bg-white">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-auto block touch-none cursor-crosshair select-none"
          />

          {/* Subtle Framing Label */}
          <div className="pointer-events-none absolute top-3 left-4 text-xs text-slate-500 bg-white/85 backdrop-blur-xs px-2 py-0.5 rounded border border-slate-200/80">
            {format === 'post'
              ? 'Feed Post guide · 4:5 / 1:1'
              : format === 'reel'
                ? 'Reel safe frame · 9:16'
                : 'Story safe frame · 9:16'}
            {elements.length > 0 ? ` · ${elements.length} strokes` : ' · Draw freely or annotate photo'}
          </div>

          {/* Inline Text Annotation Popover */}
          {pendingTextPos && (
            <div
              className="absolute z-10 bg-white border border-slate-300 shadow-lg rounded-lg p-2 flex items-center gap-2"
              style={{
                left: `${Math.min(72, Math.max(4, (pendingTextPos.x / CANVAS_W) * 100))}%`,
                top: `${Math.min(78, Math.max(8, (pendingTextPos.y / CANVAS_H) * 100))}%`,
              }}
            >
              <input
                type="text"
                autoFocus
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTextAnnotation();
                  if (e.key === 'Escape') setPendingTextPos(null);
                }}
                placeholder="Add sketch note..."
                className="text-xs px-2 py-1 border border-slate-200 rounded w-40 focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={commitTextAnnotation}
                className="px-2.5 py-1 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Place
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
);
