import React from 'react';
import {
  Download,
  FileText,
  FlipHorizontal,
  FlipVertical,
  LayoutGrid,
  RotateCcw,
  RotateCw,
  Wand2,
} from 'lucide-react';
import type {CscWorkspaceCopy} from '../../lib/cscStudio/copy';
import {
  computePassportGridCapacity,
  PASSPORT_PRESETS,
  type BgReplaceMode,
  type ImageEditState,
  type ImageOutputFormat,
  type PassportPresetId,
  type PassportSheetConfig,
  type SheetPaperId,
} from '../../lib/cscStudio/imageEngine';

interface ImageEditorControlsProps {
  copy: CscWorkspaceCopy;
  lang: 'en' | 'hi';
  state: ImageEditState;
  passport: PassportSheetConfig;
  naturalWidth: number;
  naturalHeight: number;
  busy: boolean;
  onChangeState: (patch: Partial<ImageEditState>) => void;
  onResetState: () => void;
  onChangePassport: (patch: Partial<PassportSheetConfig>) => void;
  onSaveImage: () => void;
  onConvertToPdf: () => void;
  onExportPassportPdf: () => void;
  onExportPassportImage: () => void;
}

export const ImageEditorControls: React.FC<ImageEditorControlsProps> = ({
  copy,
  lang,
  state,
  passport,
  naturalWidth,
  naturalHeight,
  busy,
  onChangeState,
  onResetState,
  onChangePassport,
  onSaveImage,
  onConvertToPdf,
  onExportPassportPdf,
  onExportPassportImage,
}) => {
  const capacity = computePassportGridCapacity(passport);

  const applyAspectPreset = (ratio: number | null) => {
    if (!ratio || naturalWidth <= 0 || naturalHeight <= 0) {
      onChangeState({crop: {top: 0, right: 0, bottom: 0, left: 0}});
      return;
    }
    const natRatio = naturalWidth / naturalHeight;
    if (natRatio > ratio) {
      // Crop left & right symmetrically
      const keepPct = (ratio / natRatio) * 100;
      const trimEach = Math.min(38, Math.max(0, Math.round((100 - keepPct) / 2)));
      onChangeState({crop: {top: 0, right: trimEach, bottom: 0, left: trimEach}});
    } else {
      // Crop top & bottom symmetrically
      const keepPct = (natRatio / ratio) * 100;
      const trimEach = Math.min(38, Math.max(0, Math.round((100 - keepPct) / 2)));
      onChangeState({crop: {top: trimEach, right: 0, bottom: trimEach, left: 0}});
    }
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
          {passport.enabled ? copy.imagePanel.passportMaker : 'Image Properties'}
        </h2>
        <button
          type="button"
          onClick={onResetState}
          className="text-[11px] font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4] cursor-pointer"
        >
          Reset
        </button>
      </div>

      <div className="space-y-5 p-4 text-xs">
        {/* Passport Photo Maker Toggle */}
        <section className="space-y-3 rounded-xl border border-cyan-500/35 bg-cyan-50/50 p-3 dark:bg-cyan-500/10">
          <label className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={passport.enabled}
              onChange={(e) => onChangePassport({enabled: e.target.checked})}
              className="h-4 w-4 accent-[#06B6D4]"
            />
            <LayoutGrid className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{copy.imagePanel.enablePassport}</span>
          </label>

          {passport.enabled && (
            <div className="space-y-2.5">
              <select
                value={passport.preset}
                onChange={(e) => onChangePassport({preset: e.target.value as PassportPresetId})}
                className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
              >
                {(Object.keys(PASSPORT_PRESETS) as PassportPresetId[]).map((id) => (
                  <option key={id} value={id}>
                    {lang === 'hi' ? PASSPORT_PRESETS[id].labelHi : PASSPORT_PRESETS[id].label}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-300">Sheet Paper</span>
                  <select
                    value={passport.paper}
                    onChange={(e) => onChangePassport({paper: e.target.value as SheetPaperId})}
                    className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
                  >
                    <option value="A4">A4 (210×297 mm)</option>
                    <option value="A3">A3 (297×420 mm)</option>
                    <option value="4x6">4×6 in Photo</option>
                    <option value="Legal">Legal</option>
                    <option value="Letter">Letter</option>
                    <option value="Custom">Custom mm</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600 dark:text-slate-300">
                    Copies (max {capacity.maxFit})
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={capacity.maxFit}
                    value={Math.min(passport.copies, capacity.maxFit)}
                    onChange={(e) =>
                      onChangePassport({
                        copies: Math.max(1, Math.min(capacity.maxFit, Number(e.target.value || 1))),
                      })
                    }
                    className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-500">Gap (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={passport.gapMm}
                    onChange={(e) => onChangePassport({gapMm: Math.max(0, Math.min(20, Number(e.target.value || 0)))})}
                    className="min-h-[34px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">Margin (mm)</span>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    value={passport.marginMm}
                    onChange={(e) => onChangePassport({marginMm: Math.max(2, Math.min(30, Number(e.target.value || 2)))})}
                    className="min-h-[34px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={passport.showCutGuides}
                    onChange={(e) => onChangePassport({showCutGuides: e.target.checked})}
                    className="h-3.5 w-3.5 accent-[#06B6D4]"
                  />
                  <span>Cut lines</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={passport.showPhotoBorder}
                    onChange={(e) => onChangePassport({showPhotoBorder: e.target.checked})}
                    className="h-3.5 w-3.5 accent-[#06B6D4]"
                  />
                  <span>Border</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onExportPassportPdf}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-cyan-600 px-2 text-[11px] font-bold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Sheet PDF</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onExportPassportImage}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Sheet Img</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Crop & Rotate */}
        <section className="space-y-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {copy.imagePanel.cropRotate}
          </h3>
          <div className="flex flex-wrap gap-1">
            {[
              {label: 'Free', ratio: null},
              {label: '1:1', ratio: 1},
              {label: '35×45', ratio: 35 / 45},
              {label: '2×2"', ratio: 1},
              {label: 'A4', ratio: 210 / 297},
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyAspectPreset(p.ratio)}
                className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
              <label key={side} className="space-y-0.5 capitalize text-slate-500">
                <span>
                  {side}: {state.crop[side]}%
                </span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={state.crop[side]}
                  onChange={(e) =>
                    onChangeState({crop: {...state.crop, [side]: Number(e.target.value)}})
                  }
                  className="w-full accent-[#06B6D4]"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeState({rotation: (state.rotation + 270) % 360})}
              title="Rotate left 90°"
              className="flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 hover:border-cyan-500/50 dark:border-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeState({rotation: (state.rotation + 90) % 360})}
              title="Rotate right 90°"
              className="flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 hover:border-cyan-500/50 dark:border-slate-700 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeState({flipH: !state.flipH})}
              title="Flip horizontal"
              className={`flex min-h-[36px] items-center justify-center rounded-lg border cursor-pointer ${
                state.flipH ? 'border-[#06B6D4] bg-cyan-500/15' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeState({flipV: !state.flipV})}
              title="Flip vertical"
              className={`flex min-h-[36px] items-center justify-center rounded-lg border cursor-pointer ${
                state.flipV ? 'border-[#06B6D4] bg-cyan-500/15' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <FlipVertical className="h-3.5 w-3.5" />
            </button>
          </div>

          <label className="block space-y-0.5 text-slate-500">
            <span>Straighten: {state.straighten}°</span>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.5}
              value={state.straighten}
              onChange={(e) => onChangeState({straighten: Number(e.target.value)})}
              className="w-full accent-[#06B6D4]"
            />
          </label>
        </section>

        {/* Resize */}
        <section className="space-y-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <label className="flex items-center gap-2 font-semibold text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={state.resizeEnabled}
              onChange={(e) =>
                onChangeState({
                  resizeEnabled: e.target.checked,
                  targetWidth: state.targetWidth || naturalWidth || 800,
                  targetHeight: state.targetHeight || naturalHeight || 1000,
                })
              }
              className="h-3.5 w-3.5 accent-[#06B6D4]"
            />
            <span>{copy.imagePanel.resize}</span>
          </label>
          {state.resizeEnabled && (
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-500">Width</span>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={state.targetWidth}
                  onChange={(e) => {
                    const w = Math.max(16, Number(e.target.value || 16));
                    if (state.aspectLocked && naturalWidth > 0) {
                      onChangeState({
                        targetWidth: w,
                        targetHeight: Math.max(16, Math.round((w * naturalHeight) / naturalWidth)),
                      });
                    } else {
                      onChangeState({targetWidth: w});
                    }
                  }}
                  className="min-h-[34px] w-full rounded border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Height</span>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={state.targetHeight}
                  onChange={(e) => {
                    const h = Math.max(16, Number(e.target.value || 16));
                    if (state.aspectLocked && naturalHeight > 0) {
                      onChangeState({
                        targetHeight: h,
                        targetWidth: Math.max(16, Math.round((h * naturalWidth) / naturalHeight)),
                      });
                    } else {
                      onChangeState({targetHeight: h});
                    }
                  }}
                  className="min-h-[34px] w-full rounded border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                />
              </label>
              <label className="col-span-2 inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.aspectLocked}
                  onChange={(e) => onChangeState({aspectLocked: e.target.checked})}
                  className="h-3.5 w-3.5 accent-[#06B6D4]"
                />
                <span>Lock aspect ratio</span>
              </label>
            </div>
          )}
        </section>

        {/* Adjustments */}
        <section className="space-y-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {copy.imagePanel.adjustments}
          </h3>
          <label className="block space-y-0.5 text-slate-500">
            <span>
              {copy.imagePanel.brightness}: {state.brightness}%
            </span>
            <input
              type="range"
              min={50}
              max={180}
              value={state.brightness}
              onChange={(e) => onChangeState({brightness: Number(e.target.value)})}
              className="w-full accent-[#06B6D4]"
            />
          </label>
          <label className="block space-y-0.5 text-slate-500">
            <span>
              {copy.imagePanel.contrast}: {state.contrast}%
            </span>
            <input
              type="range"
              min={50}
              max={180}
              value={state.contrast}
              onChange={(e) => onChangeState({contrast: Number(e.target.value)})}
              className="w-full accent-[#06B6D4]"
            />
          </label>
          <label className="block space-y-0.5 text-slate-500">
            <span>
              {copy.imagePanel.saturation}: {state.saturation}%
            </span>
            <input
              type="range"
              min={0}
              max={200}
              value={state.saturation}
              onChange={(e) => onChangeState({saturation: Number(e.target.value)})}
              className="w-full accent-[#06B6D4]"
            />
          </label>
          <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={state.grayscale}
              onChange={(e) => onChangeState({grayscale: e.target.checked})}
              className="h-3.5 w-3.5 accent-[#06B6D4]"
            />
            <span>{copy.imagePanel.grayscale}</span>
          </label>
        </section>

        {/* Background Tools */}
        <section className="space-y-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
            <Wand2 className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{copy.imagePanel.background}</span>
          </h3>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                {id: 'none', label: 'Original'},
                {id: 'white', label: 'White'},
                {id: 'blue', label: 'Sky Blue'},
                {id: 'gray', label: 'Soft Gray'},
                {id: 'transparent', label: 'Clear PNG'},
                {id: 'custom', label: 'Custom'},
              ] as Array<{id: BgReplaceMode; label: string}>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onChangeState({
                    bgMode: opt.id,
                    ...(opt.id === 'transparent' ? {outputFormat: 'image/png'} : {}),
                  })
                }
                className={`min-h-[32px] rounded-md border text-[10px] font-semibold cursor-pointer ${
                  state.bgMode === opt.id
                    ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {state.bgMode === 'custom' && (
            <input
              type="color"
              value={state.bgCustomColor}
              onChange={(e) => onChangeState({bgCustomColor: e.target.value})}
              className="h-8 w-full rounded border border-slate-300 dark:border-slate-700"
            />
          )}
          {state.bgMode !== 'none' && (
            <label className="block space-y-0.5 text-slate-500">
              <span>
                {copy.imagePanel.tolerance}: {state.bgTolerance}
              </span>
              <input
                type="range"
                min={5}
                max={95}
                value={state.bgTolerance}
                onChange={(e) => onChangeState({bgTolerance: Number(e.target.value)})}
                className="w-full accent-[#06B6D4]"
              />
            </label>
          )}
          <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
            {copy.imagePanel.bgNote}
          </p>
        </section>

        {/* Format Conversion & Save */}
        <section className="space-y-2.5">
          <h3 className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {copy.imagePanel.formatExport}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={state.outputFormat}
              onChange={(e) => onChangeState({outputFormat: e.target.value as ImageOutputFormat})}
              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
            >
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
            </select>
            {state.outputFormat !== 'image/png' && (
              <label className="flex flex-col justify-center text-[10px] text-slate-500">
                <span>Quality {Math.round(state.quality * 100)}%</span>
                <input
                  type="range"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={state.quality}
                  onChange={(e) => onChangeState({quality: Number(e.target.value)})}
                  className="w-full accent-[#06B6D4]"
                />
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onSaveImage}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-3 text-xs font-bold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.imagePanel.saveImage}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConvertToPdf}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{copy.imagePanel.convertToPdf}</span>
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
};
