import React, {useEffect, useState} from 'react';
import {Copy, FilePlus2, RotateCw, Trash2} from 'lucide-react';
import type {PdfEditorCopy} from '../../lib/pdfEditor/copy';
import {renderThumbnailDataUrl, type PdfJsDocumentProxy} from '../../lib/pdfEditor/renderEngine';
import type {PageDescriptor, PdfOutlineItem} from '../../lib/pdfEditor/types';

interface LeftSidebarProps {
  copy: PdfEditorCopy;
  pdfJsDoc: PdfJsDocumentProxy | null;
  pages: PageDescriptor[];
  activePageId: string | null;
  selectedPageIds: string[];
  outline: PdfOutlineItem[];
  onSelectPage: (pageId: string) => void;
  onTogglePageSelect: (pageId: string) => void;
  onReorderPages: (fromIdx: number, toIdx: number) => void;
  onAddBlankPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onRotatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onJumpToSourcePage: (sourcePageNumber: number) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  copy,
  pdfJsDoc,
  pages,
  activePageId,
  selectedPageIds,
  outline,
  onSelectPage,
  onTogglePageSelect,
  onReorderPages,
  onAddBlankPage,
  onDuplicatePage,
  onRotatePage,
  onDeletePage,
  onJumpToSourcePage,
}) => {
  const [tab, setTab] = useState<'thumbs' | 'outline'>('thumbs');
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!pdfJsDoc) return;
    let cancelled = false;
    const renderMissing = async () => {
      for (const p of pages) {
        if (cancelled) break;
        if (!p.sourcePageNumber) continue;
        const key = `${p.sourcePageNumber}:${p.rotation}`;
        if (thumbs[key]) continue;
        try {
          const url = await renderThumbnailDataUrl(pdfJsDoc, p.sourcePageNumber, p.rotation, 128);
          if (!cancelled) {
            setThumbs((prev) => ({...prev, [key]: url}));
          }
        } catch {
          // Skip failed thumb gracefully
        }
      }
    };
    void renderMissing();
    return () => {
      cancelled = true;
    };
  }, [pdfJsDoc, pages, thumbs]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('thumbs')}
          className={`min-h-[40px] text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'thumbs'
              ? 'border-b-2 border-[#06B6D4] text-cyan-700 dark:text-[#06B6D4]'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {copy.left.thumbnails} ({pages.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('outline')}
          className={`min-h-[40px] text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'outline'
              ? 'border-b-2 border-[#06B6D4] text-cyan-700 dark:text-[#06B6D4]'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {copy.left.outline}
        </button>
      </div>

      {tab === 'thumbs' ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {copy.left.dragHint}
            </span>
            <button
              type="button"
              onClick={onAddBlankPage}
              title={copy.left.addBlank}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
              <span>+</span>
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {pages.map((p, idx) => {
              const active = p.id === activePageId;
              const checked = selectedPageIds.includes(p.id);
              const thumbUrl = p.sourcePageNumber ? thumbs[`${p.sourcePageNumber}:${p.rotation}`] : '';
              return (
                <div
                  key={p.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) onReorderPages(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  onClick={() => onSelectPage(p.id)}
                  className={`group rounded-lg border p-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#06B6D4] bg-cyan-50/50 dark:bg-cyan-500/10'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-[#101A2B]/60'
                  }`}
                >
                  <div className="relative mx-auto flex aspect-[3/4] w-full max-w-[132px] items-center justify-center overflow-hidden rounded bg-white shadow-xs">
                    {thumbUrl ? (
                      <img src={thumbUrl} alt={`Page ${idx + 1}`} className="h-full w-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {p.sourcePageNumber ? `P${p.sourcePageNumber}` : 'Blank'}
                      </span>
                    )}
                    <input
                      type="checkbox"
                      checked={checked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => onTogglePageSelect(p.id)}
                      className="absolute top-1 left-1 h-4 w-4 accent-[#06B6D4]"
                      aria-label={`Select page ${idx + 1}`}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {idx + 1}
                    </span>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onRotatePage(p.id)}
                        title={copy.left.rotate}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <RotateCw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(p.id)}
                        title={copy.left.duplicate}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePage(p.id)}
                          title={copy.left.delete}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 text-xs">
          {outline.length === 0 ? (
            <p className="py-8 text-center text-slate-500 dark:text-slate-400">{copy.left.noOutline}</p>
          ) : (
            <OutlineList items={outline} onJump={onJumpToSourcePage} />
          )}
        </div>
      )}
    </aside>
  );
};

const OutlineList: React.FC<{
  items: PdfOutlineItem[];
  onJump: (pageNumber: number) => void;
}> = ({items, onJump}) => (
  <ul className="space-y-1">
    {items.map((it, idx) => (
      <li key={`${it.title}-${idx}`}>
        <button
          type="button"
          onClick={() => it.pageNumber && onJump(it.pageNumber)}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#101A2B] cursor-pointer"
        >
          <span className="truncate">{it.title}</span>
          {it.pageNumber && (
            <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
              {it.pageNumber}
            </span>
          )}
        </button>
        {it.items.length > 0 && (
          <div className="ml-3 border-l border-slate-200 pl-2 dark:border-slate-800">
            <OutlineList items={it.items} onJump={onJump} />
          </div>
        )}
      </li>
    ))}
  </ul>
);
