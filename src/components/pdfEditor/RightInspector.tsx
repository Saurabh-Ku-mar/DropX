import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Search,
  Trash2,
  Underline,
} from 'lucide-react';
import type {PdfEditorCopy} from '../../lib/pdfEditor/copy';
import type {
  CropMarginsPct,
  FontFamilyKey,
  OverlayObject,
  PageDescriptor,
} from '../../lib/pdfEditor/types';

interface RightInspectorProps {
  copy: PdfEditorCopy;
  selectedObject: OverlayObject | null;
  activePage: PageDescriptor | null;
  findQuery: string;
  replaceText: string;
  matchCount: number;
  searching: boolean;
  onChangeFindQuery: (val: string) => void;
  onChangeReplaceText: (val: string) => void;
  onRunFind: () => void;
  onReplaceMatches: () => void;
  onUpdateObject: (id: string, patch: Partial<OverlayObject>, commit?: boolean) => void;
  onDeleteObject: (id: string) => void;
  onUpdatePageCrop: (pageId: string, crop: CropMarginsPct, applyAll: boolean) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  copy,
  selectedObject,
  activePage,
  findQuery,
  replaceText,
  matchCount,
  searching,
  onChangeFindQuery,
  onChangeReplaceText,
  onRunFind,
  onReplaceMatches,
  onUpdateObject,
  onDeleteObject,
  onUpdatePageCrop,
}) => {
  const isTextLike =
    selectedObject &&
    (selectedObject.kind === 'text' ||
      selectedObject.kind === 'cover_replace' ||
      selectedObject.kind === 'note' ||
      selectedObject.kind === 'form_text');
  const isShapeLike =
    selectedObject &&
    (selectedObject.kind === 'rect' ||
      selectedObject.kind === 'circle' ||
      selectedObject.kind === 'line' ||
      selectedObject.kind === 'arrow' ||
      selectedObject.kind === 'draw' ||
      selectedObject.kind === 'underline' ||
      selectedObject.kind === 'strikethrough' ||
      selectedObject.kind === 'highlight');
  const isMediaLike =
    selectedObject && (selectedObject.kind === 'image' || selectedObject.kind === 'signature');

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
      <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
          {copy.right.inspector}
        </h2>
      </div>

      <div className="space-y-5 p-4 text-xs">
        {!selectedObject ? (
          <p className="leading-relaxed text-slate-500 dark:text-slate-400">
            {copy.right.noSelection}
          </p>
        ) : (
          <div className="space-y-3 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold capitalize text-slate-900 dark:text-[#F8FAFC]">
                {copy.tools[selectedObject.kind]}
              </span>
              <button
                type="button"
                onClick={() => onDeleteObject(selectedObject.id)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-rose-500/35 px-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.right.deleteObj}</span>
              </button>
            </div>

            {selectedObject.kind === 'redact' && (
              <p className="rounded-lg border border-rose-500/35 bg-rose-50 p-2.5 text-[11px] leading-relaxed text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
                {copy.honestNotices.redactPermanent}
              </p>
            )}

            {selectedObject.kind === 'whiteout' && (
              <p className="rounded-lg border border-amber-500/35 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                {copy.honestNotices.whiteoutVsRedact}
              </p>
            )}

            {isTextLike && (
              <>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {copy.right.textContent}
                  </span>
                  <textarea
                    rows={3}
                    value={selectedObject.text || ''}
                    onChange={(e) => onUpdateObject(selectedObject.id, {text: e.target.value}, true)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {copy.right.font}
                    </span>
                    <select
                      value={selectedObject.fontFamily || 'Helvetica'}
                      onChange={(e) =>
                        onUpdateObject(
                          selectedObject.id,
                          {fontFamily: e.target.value as FontFamilyKey},
                          true
                        )
                      }
                      className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                    >
                      <option value="Helvetica">Helvetica</option>
                      <option value="TimesRoman">Times Serif</option>
                      <option value="Courier">Courier Mono</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {copy.right.size}
                    </span>
                    <input
                      type="number"
                      min={6}
                      max={96}
                      value={selectedObject.fontSize || 14}
                      onChange={(e) =>
                        onUpdateObject(
                          selectedObject.id,
                          {fontSize: Math.max(6, Math.min(96, Number(e.target.value || 14)))},
                          true
                        )
                      }
                      className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateObject(selectedObject.id, {bold: !selectedObject.bold}, true)}
                    className={`rounded-md border p-2 cursor-pointer ${
                      selectedObject.bold
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateObject(selectedObject.id, {italic: !selectedObject.italic}, true)}
                    className={`rounded-md border p-2 cursor-pointer ${
                      selectedObject.italic
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateObject(selectedObject.id, {underline: !selectedObject.underline}, true)
                    }
                    className={`rounded-md border p-2 cursor-pointer ${
                      selectedObject.underline
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Underline className="h-3.5 w-3.5" />
                  </button>
                  <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
                  {(['left', 'center', 'right'] as const).map((al) => {
                    const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                    return (
                      <button
                        key={al}
                        type="button"
                        onClick={() => onUpdateObject(selectedObject.id, {align: al}, true)}
                        className={`rounded-md border p-2 cursor-pointer ${
                          (selectedObject.align || 'left') === al
                            ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {copy.right.color}
                    </span>
                    <input
                      type="color"
                      value={selectedObject.color || '#0f172a'}
                      onChange={(e) => onUpdateObject(selectedObject.id, {color: e.target.value}, true)}
                      className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      {copy.right.bgColor}
                    </span>
                    <input
                      type="color"
                      value={selectedObject.backgroundColor || selectedObject.fillColor || '#ffffff'}
                      onChange={(e) =>
                        onUpdateObject(
                          selectedObject.id,
                          selectedObject.kind === 'note'
                            ? {fillColor: e.target.value}
                            : {backgroundColor: e.target.value},
                          true
                        )
                      }
                      className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                    />
                  </label>
                </div>
              </>
            )}

            {isShapeLike && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {copy.right.stroke}
                  </span>
                  <input
                    type="color"
                    value={selectedObject.strokeColor || '#06b6d4'}
                    onChange={(e) =>
                      onUpdateObject(selectedObject.id, {strokeColor: e.target.value}, true)
                    }
                    className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {copy.right.fill}
                  </span>
                  <input
                    type="color"
                    value={
                      selectedObject.fillColor && selectedObject.fillColor !== 'transparent'
                        ? selectedObject.fillColor
                        : '#fde047'
                    }
                    onChange={(e) =>
                      onUpdateObject(selectedObject.id, {fillColor: e.target.value}, true)
                    }
                    className="h-9 w-full rounded border border-slate-300 dark:border-slate-700"
                  />
                </label>
                <label className="col-span-2 block space-y-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {copy.right.strokeWidth}: {selectedObject.strokeWidth || 2}px
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={selectedObject.strokeWidth || 2}
                    onChange={(e) =>
                      onUpdateObject(
                        selectedObject.id,
                        {strokeWidth: Number(e.target.value)},
                        true
                      )
                    }
                    className="w-full accent-[#06B6D4]"
                  />
                </label>
              </div>
            )}

            {isMediaLike && (
              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={selectedObject.aspectLocked ?? true}
                  onChange={(e) =>
                    onUpdateObject(selectedObject.id, {aspectLocked: e.target.checked}, true)
                  }
                />
                <span>{copy.right.aspectLock}</span>
              </label>
            )}

            {selectedObject.kind === 'form_checkbox' && (
              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(selectedObject.checked)}
                  onChange={(e) =>
                    onUpdateObject(selectedObject.id, {checked: e.target.checked}, true)
                  }
                />
                <span>Checked</span>
              </label>
            )}

            <label className="block space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                {copy.right.opacity}: {Math.round((selectedObject.opacity ?? 1) * 100)}%
              </span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selectedObject.opacity ?? 1}
                onChange={(e) =>
                  onUpdateObject(selectedObject.id, {opacity: Number(e.target.value)}, true)
                }
                className="w-full accent-[#06B6D4]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                {copy.right.rotation}: {Math.round(selectedObject.rotation || 0)}°
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedObject.rotation || 0}
                onChange={(e) =>
                  onUpdateObject(selectedObject.id, {rotation: Number(e.target.value)}, true)
                }
                className="w-full accent-[#06B6D4]"
              />
            </label>
          </div>
        )}

        {/* Find & Cover/Replace */}
        <section className="space-y-2 border-b border-slate-200 pb-5 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-[#F8FAFC]">{copy.right.findTitle}</h3>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => onChangeFindQuery(e.target.value)}
              placeholder={copy.right.findPlaceholder}
              className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={onRunFind}
              disabled={searching}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg bg-cyan-600 px-3 text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
          {matchCount > 0 && (
            <p className="font-mono text-[11px] text-cyan-700 dark:text-[#06B6D4]">
              {matchCount} {copy.right.matchesFound}
            </p>
          )}
          <input
            type="text"
            value={replaceText}
            onChange={(e) => onChangeReplaceText(e.target.value)}
            placeholder={copy.right.replacePlaceholder}
            className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
          />
          <button
            type="button"
            disabled={matchCount === 0}
            onClick={onReplaceMatches}
            className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:border-cyan-500/40 disabled:opacity-45 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
          >
            {copy.right.replaceSelected}
          </button>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {copy.honestNotices.overlayText}
          </p>
        </section>

        {/* Active Page Crop Settings */}
        {activePage && (
          <section className="space-y-2.5">
            <h3 className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {copy.right.pageSettings}
            </h3>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {Math.round(activePage.widthPt)} × {Math.round(activePage.heightPt)} pt ·{' '}
              {activePage.rotation}°
            </p>
            <p className="font-medium text-slate-600 dark:text-slate-400">
              {copy.right.cropMargins}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <label key={side} className="space-y-0.5 capitalize text-slate-600 dark:text-slate-400">
                  <span>{side}</span>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={activePage.crop[side]}
                    onChange={(e) =>
                      onUpdatePageCrop(
                        activePage.id,
                        {...activePage.crop, [side]: Math.min(40, Math.max(0, Number(e.target.value || 0)))},
                        false
                      )
                    }
                    className="min-h-[34px] w-full rounded border border-slate-300 bg-white px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onUpdatePageCrop(activePage.id, activePage.crop, true)}
              className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
            >
              {copy.right.applyCropAll}
            </button>
          </section>
        )}
      </div>
    </aside>
  );
};
