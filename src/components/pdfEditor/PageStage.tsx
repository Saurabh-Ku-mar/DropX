import React, {useEffect, useRef, useState} from 'react';
import {MessageSquare} from 'lucide-react';
import {renderPageToCanvas, type PdfJsDocumentProxy} from '../../lib/pdfEditor/renderEngine';
import {
  createObjectId,
  type ActiveTool,
  type OverlayObject,
  type PageDescriptor,
  type Point2D,
  type TextSearchMatch,
} from '../../lib/pdfEditor/types';

interface PageStageProps {
  pdfJsDoc: PdfJsDocumentProxy | null;
  page: PageDescriptor;
  zoom: number;
  activeTool: ActiveTool;
  overlays: OverlayObject[];
  selectedObjectId: string | null;
  searchHits: TextSearchMatch[];
  onSelectObject: (id: string | null) => void;
  onAddOverlay: (obj: OverlayObject) => void;
  onUpdateOverlay: (id: string, patch: Partial<OverlayObject>, commit?: boolean) => void;
  onDeleteObject: (id: string) => void;
  onSwitchToSelect: () => void;
}

export const PageStage: React.FC<PageStageProps> = ({
  pdfJsDoc,
  page,
  zoom,
  activeTool,
  overlays,
  selectedObjectId,
  searchHits,
  onSelectObject,
  onAddOverlay,
  onUpdateOverlay,
  onDeleteObject,
  onSwitchToSelect,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const isSwap = ((page.rotation % 360) + 360) % 360 === 90 || ((page.rotation % 360) + 360) % 360 === 270;
  const pageWidthPt = isSwap ? page.heightPt : page.widthPt;
  const pageHeightPt = isSwap ? page.widthPt : page.heightPt;
  const displayW = Math.max(120, Math.round(pageWidthPt * zoom));
  const displayH = Math.max(120, Math.round(pageHeightPt * zoom));

  const [draftRect, setDraftRect] = useState<{x: number; y: number; w: number; h: number} | null>(null);
  const [draftPoints, setDraftPoints] = useState<Point2D[] | null>(null);

  const interactionRef = useRef<{
    type: 'draw_shape' | 'draw_free' | 'move' | 'resize';
    startPt: Point2D;
    objId?: string;
    origin?: {x: number; y: number; w: number; h: number};
    aspectLocked?: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!page.sourcePageNumber || !pdfJsDoc) {
      const ctx = canvas.getContext('2d');
      canvas.width = displayW;
      canvas.height = displayH;
      canvas.style.width = `${displayW}px`;
      canvas.style.height = `${displayH}px`;
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, displayW, displayH);
      }
      return;
    }
    renderPageToCanvas(pdfJsDoc, page.sourcePageNumber, canvas, zoom, page.rotation).catch(() => {
      if (!cancelled) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pdfJsDoc, page.sourcePageNumber, page.rotation, zoom, displayW, displayH]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedObjectId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDeleteObject(selectedObjectId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedObjectId, onDeleteObject]);

  const clientToPdfPt = (clientX: number, clientY: number): Point2D => {
    const rect = stageRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(pageWidthPt, (clientX - rect.left) / zoom)),
      y: Math.max(0, Math.min(pageHeightPt, (clientY - rect.top) / zoom)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && activeTool === 'select') return;
    const pt = clientToPdfPt(e.clientX, e.clientY);

    if (activeTool === 'select') {
      onSelectObject(null);
      return;
    }

    // One-click placement tools
    if (
      activeTool === 'text' ||
      activeTool === 'cover_replace' ||
      activeTool === 'note' ||
      activeTool === 'form_text' ||
      activeTool === 'form_checkbox'
    ) {
      const obj: OverlayObject = {
        id: createObjectId(activeTool),
        pageId: page.id,
        kind: activeTool,
        x: Math.min(pageWidthPt - 140, Math.max(8, pt.x)),
        y: Math.min(pageHeightPt - 40, Math.max(8, pt.y)),
        width: activeTool === 'form_checkbox' ? 20 : activeTool === 'note' ? 140 : 180,
        height: activeTool === 'form_checkbox' ? 20 : activeTool === 'note' ? 90 : 30,
        rotation: 0,
        opacity: 1,
        text:
          activeTool === 'text'
            ? 'New text'
            : activeTool === 'cover_replace'
              ? 'Replacement text'
              : activeTool === 'note'
                ? 'Comment note'
                : '',
        fontFamily: 'Helvetica',
        fontSize: activeTool === 'note' ? 10 : 14,
        color: '#0f172a',
        backgroundColor: activeTool === 'cover_replace' ? '#ffffff' : undefined,
        fillColor: activeTool === 'note' ? '#fef08a' : undefined,
        align: 'left',
        fieldName: activeTool.startsWith('form_') ? `field_${Date.now().toString(36)}` : undefined,
        checked: false,
      };
      onAddOverlay(obj);
      onSwitchToSelect();
      return;
    }

    // Freehand draw
    if (activeTool === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      interactionRef.current = {type: 'draw_free', startPt: pt};
      setDraftPoints([pt]);
      return;
    }

    // Drag-box tools (shapes, highlight, underline, strike, whiteout, redact)
    e.currentTarget.setPointerCapture(e.pointerId);
    interactionRef.current = {type: 'draw_shape', startPt: pt};
    setDraftRect({x: pt.x, y: pt.y, w: 0, h: 0});
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const inter = interactionRef.current;
    if (!inter) return;
    const pt = clientToPdfPt(e.clientX, e.clientY);

    if (inter.type === 'draw_free') {
      setDraftPoints((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }

    if (inter.type === 'draw_shape') {
      setDraftRect({
        x: Math.min(inter.startPt.x, pt.x),
        y: Math.min(inter.startPt.y, pt.y),
        w: Math.abs(pt.x - inter.startPt.x),
        h: Math.abs(pt.y - inter.startPt.y),
      });
      return;
    }

    if (inter.type === 'move' && inter.objId && inter.origin) {
      const dx = pt.x - inter.startPt.x;
      const dy = pt.y - inter.startPt.y;
      onUpdateOverlay(
        inter.objId,
        {
          x: Math.max(0, Math.min(pageWidthPt - 10, inter.origin.x + dx)),
          y: Math.max(0, Math.min(pageHeightPt - 10, inter.origin.y + dy)),
        },
        false
      );
      return;
    }

    if (inter.type === 'resize' && inter.objId && inter.origin) {
      const dx = pt.x - inter.startPt.x;
      const dy = pt.y - inter.startPt.y;
      let nextW = Math.max(16, inter.origin.w + dx);
      let nextH = Math.max(12, inter.origin.h + dy);
      if (inter.aspectLocked && inter.origin.h > 0) {
        const ratio = inter.origin.w / inter.origin.h;
        nextH = Math.max(12, nextW / ratio);
      }
      onUpdateOverlay(inter.objId, {width: nextW, height: nextH}, false);
    }
  };

  const handleStagePointerUp = () => {
    const inter = interactionRef.current;
    interactionRef.current = null;
    if (!inter) return;

    if (inter.type === 'draw_free' && draftPoints && draftPoints.length > 1) {
      const xs = draftPoints.map((p) => p.x);
      const ys = draftPoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      onAddOverlay({
        id: createObjectId('draw'),
        pageId: page.id,
        kind: 'draw',
        x: minX,
        y: minY,
        width: Math.max(10, Math.max(...xs) - minX),
        height: Math.max(10, Math.max(...ys) - minY),
        rotation: 0,
        opacity: 1,
        strokeColor: '#0f172a',
        strokeWidth: 2,
        points: draftPoints,
      });
      setDraftPoints(null);
      return;
    }

    if (inter.type === 'draw_shape' && draftRect) {
      if (draftRect.w > 6 || draftRect.h > 6) {
        const kind = activeTool as OverlayObject['kind'];
        onAddOverlay({
          id: createObjectId(kind),
          pageId: page.id,
          kind,
          x: draftRect.x,
          y: draftRect.y,
          width: Math.max(14, draftRect.w),
          height: Math.max(kind === 'underline' || kind === 'strikethrough' ? 12 : 14, draftRect.h),
          rotation: 0,
          opacity: kind === 'highlight' ? 0.35 : 1,
          strokeColor:
            kind === 'underline' || kind === 'strikethrough'
              ? '#06b6d4'
              : kind === 'redact'
                ? '#000000'
                : '#06b6d4',
          fillColor:
            kind === 'highlight'
              ? '#fde047'
              : kind === 'whiteout'
                ? '#ffffff'
                : kind === 'redact'
                  ? '#000000'
                  : 'transparent',
          strokeWidth: 2,
        });
      }
      setDraftRect(null);
      return;
    }

    if ((inter.type === 'move' || inter.type === 'resize') && inter.objId) {
      onUpdateOverlay(inter.objId, {}, true);
    }
  };

  const startMove = (e: React.PointerEvent, obj: OverlayObject) => {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    stageRef.current?.setPointerCapture(e.pointerId);
    onSelectObject(obj.id);
    interactionRef.current = {
      type: 'move',
      startPt: clientToPdfPt(e.clientX, e.clientY),
      objId: obj.id,
      origin: {x: obj.x, y: obj.y, w: obj.width, h: obj.height},
    };
  };

  const startResize = (e: React.PointerEvent, obj: OverlayObject) => {
    e.stopPropagation();
    stageRef.current?.setPointerCapture(e.pointerId);
    interactionRef.current = {
      type: 'resize',
      startPt: clientToPdfPt(e.clientX, e.clientY),
      objId: obj.id,
      origin: {x: obj.x, y: obj.y, w: obj.width, h: obj.height},
      aspectLocked: obj.aspectLocked,
    };
  };

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text' || activeTool === 'cover_replace'
        ? 'cursor-text'
        : 'cursor-crosshair';

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      className={`relative mx-auto shrink-0 select-none bg-white shadow-xl ring-1 ring-slate-300/80 dark:ring-slate-700 ${cursorClass} ${
        activeTool !== 'select' ? 'touch-none' : ''
      }`}
      style={{width: displayW, height: displayH}}
    >
      <canvas ref={canvasRef} className="pointer-events-none block" />

      {/* Live Find Text match highlights */}
      {searchHits.map((hit) => (
        <div
          key={hit.id}
          className="pointer-events-none absolute rounded-xs bg-amber-300/45 ring-1 ring-amber-500/80"
          style={{
            left: hit.x * zoom,
            top: hit.y * zoom,
            width: Math.max(12, hit.width * zoom),
            height: Math.max(10, hit.height * zoom),
          }}
        />
      ))}

      {/* SVG layer for freehand, lines, arrows, and draft strokes */}
      <svg
        width={displayW}
        height={displayH}
        className="pointer-events-none absolute inset-0 overflow-visible"
      >
        {overlays
          .filter((o) => o.kind === 'draw' && o.points && o.points.length > 1)
          .map((o) => (
            <polyline
              key={o.id}
              fill="none"
              stroke={o.strokeColor || '#0f172a'}
              strokeWidth={(o.strokeWidth || 2) * zoom}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={o.opacity}
              points={o.points!.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
            />
          ))}
        {overlays
          .filter((o) => o.kind === 'line' || o.kind === 'arrow')
          .map((o) => {
            const sx = o.x * zoom;
            const sy = o.y * zoom;
            const ex = (o.x + o.width) * zoom;
            const ey = (o.y + o.height) * zoom;
            const ang = Math.atan2(ey - sy, ex - sx);
            const head = (10 + (o.strokeWidth || 2)) * zoom;
            return (
              <g key={o.id} opacity={o.opacity}>
                <line
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  stroke={o.strokeColor || '#06b6d4'}
                  strokeWidth={(o.strokeWidth || 2) * zoom}
                  strokeLinecap="round"
                />
                {o.kind === 'arrow' && (
                  <>
                    <line
                      x1={ex}
                      y1={ey}
                      x2={ex - head * Math.cos(ang - 0.5)}
                      y2={ey - head * Math.sin(ang - 0.5)}
                      stroke={o.strokeColor || '#06b6d4'}
                      strokeWidth={(o.strokeWidth || 2) * zoom}
                      strokeLinecap="round"
                    />
                    <line
                      x1={ex}
                      y1={ey}
                      x2={ex - head * Math.cos(ang + 0.5)}
                      y2={ey - head * Math.sin(ang + 0.5)}
                      stroke={o.strokeColor || '#06b6d4'}
                      strokeWidth={(o.strokeWidth || 2) * zoom}
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            );
          })}
        {draftPoints && draftPoints.length > 1 && (
          <polyline
            fill="none"
            stroke="#06b6d4"
            strokeWidth={2 * zoom}
            strokeLinecap="round"
            points={draftPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
          />
        )}
      </svg>

      {/* Interactive overlay DOM objects */}
      {overlays.map((obj) => {
        const selected = obj.id === selectedObjectId;
        const baseStyle: React.CSSProperties = {
          left: obj.x * zoom,
          top: obj.y * zoom,
          width: Math.max(16, obj.width * zoom),
          height: Math.max(14, obj.height * zoom),
          opacity: obj.opacity,
          transform: obj.rotation ? `rotate(${obj.rotation}deg)` : undefined,
        };

        return (
          <div
            key={obj.id}
            onPointerDown={(e) => startMove(e, obj)}
            style={baseStyle}
            className={`absolute ${
              activeTool === 'select' ? 'cursor-move touch-none' : 'pointer-events-none'
            } ${selected ? 'ring-2 ring-[#06B6D4] z-20' : 'z-10'}`}
          >
            {(obj.kind === 'text' || obj.kind === 'cover_replace') && (
              <div
                className="h-full w-full overflow-hidden whitespace-pre-wrap px-0.5 leading-tight"
                style={{
                  fontFamily:
                    obj.fontFamily === 'TimesRoman'
                      ? 'Georgia, serif'
                      : obj.fontFamily === 'Courier'
                        ? 'monospace'
                        : 'var(--font-sans)',
                  fontSize: (obj.fontSize || 14) * zoom,
                  fontWeight: obj.bold ? 700 : 400,
                  fontStyle: obj.italic ? 'italic' : 'normal',
                  textDecoration: obj.underline ? 'underline' : 'none',
                  color: obj.color || '#0f172a',
                  backgroundColor:
                    obj.kind === 'cover_replace' ? obj.backgroundColor || '#ffffff' : obj.backgroundColor,
                  textAlign: obj.align || 'left',
                }}
              >
                {obj.text}
              </div>
            )}

            {(obj.kind === 'image' || obj.kind === 'signature') && obj.dataUrl && (
              <img
                src={obj.dataUrl}
                alt={obj.kind}
                draggable={false}
                className="pointer-events-none h-full w-full object-contain"
              />
            )}

            {obj.kind === 'highlight' && (
              <div className="h-full w-full" style={{backgroundColor: obj.fillColor || '#fde047'}} />
            )}

            {obj.kind === 'whiteout' && (
              <div className="h-full w-full border border-dashed border-slate-300 bg-white" />
            )}

            {obj.kind === 'redact' && (
              <div className="flex h-full w-full items-center justify-center bg-black text-[9px] font-bold tracking-wider text-rose-400">
                REDACT
              </div>
            )}

            {obj.kind === 'underline' && (
              <div className="flex h-full w-full items-end">
                <div
                  className="w-full"
                  style={{
                    height: Math.max(2, (obj.strokeWidth || 2) * zoom),
                    backgroundColor: obj.strokeColor || '#06b6d4',
                  }}
                />
              </div>
            )}

            {obj.kind === 'strikethrough' && (
              <div className="flex h-full w-full items-center">
                <div
                  className="w-full"
                  style={{
                    height: Math.max(2, (obj.strokeWidth || 2) * zoom),
                    backgroundColor: obj.strokeColor || '#06b6d4',
                  }}
                />
              </div>
            )}

            {obj.kind === 'rect' && (
              <div
                className="h-full w-full"
                style={{
                  border: `${Math.max(1, (obj.strokeWidth || 2) * zoom)}px solid ${obj.strokeColor || '#06b6d4'}`,
                  backgroundColor: obj.fillColor && obj.fillColor !== 'transparent' ? obj.fillColor : 'transparent',
                }}
              />
            )}

            {obj.kind === 'circle' && (
              <div
                className="h-full w-full rounded-full"
                style={{
                  border: `${Math.max(1, (obj.strokeWidth || 2) * zoom)}px solid ${obj.strokeColor || '#06b6d4'}`,
                  backgroundColor: obj.fillColor && obj.fillColor !== 'transparent' ? obj.fillColor : 'transparent',
                }}
              />
            )}

            {obj.kind === 'note' && (
              <div
                className="flex h-full w-full flex-col overflow-hidden rounded-md border border-amber-500/70 p-1.5 text-slate-900 shadow-xs"
                style={{backgroundColor: obj.fillColor || '#fef08a', fontSize: Math.max(9, (obj.fontSize || 10) * zoom)}}
              >
                <MessageSquare className="mb-0.5 h-3 w-3 shrink-0 text-amber-700" />
                <span className="truncate whitespace-pre-wrap leading-tight">{obj.text}</span>
              </div>
            )}

            {obj.kind === 'form_text' && (
              <div className="flex h-full w-full items-center border border-cyan-600/80 bg-cyan-50/70 px-1 text-[11px] text-slate-800">
                {obj.text || obj.fieldName || 'Text field'}
              </div>
            )}

            {obj.kind === 'form_checkbox' && (
              <div className="flex h-full w-full items-center justify-center border border-cyan-600 bg-white text-xs font-bold text-cyan-700">
                {obj.checked ? '✓' : ''}
              </div>
            )}

            {/* Resize handle */}
            {selected && activeTool === 'select' && (
              <div
                onPointerDown={(e) => startResize(e, obj)}
                className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize rounded-sm border border-white bg-[#06B6D4] shadow"
                aria-label="Resize object"
              />
            )}
          </div>
        );
      })}

      {/* Live drag shape preview */}
      {draftRect && (
        <div
          className={`pointer-events-none absolute border-2 ${
            activeTool === 'redact'
              ? 'border-rose-500 bg-black/80'
              : activeTool === 'whiteout'
                ? 'border-slate-400 bg-white/90'
                : 'border-[#06B6D4] bg-[#06B6D4]/10'
          }`}
          style={{
            left: draftRect.x * zoom,
            top: draftRect.y * zoom,
            width: draftRect.w * zoom,
            height: draftRect.h * zoom,
          }}
        />
      )}
    </div>
  );
};
