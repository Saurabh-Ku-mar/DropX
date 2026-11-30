import React, {useEffect, useState} from 'react';
import {
  FileArchive,
  FileAudio,
  FileCode2,
  File as FileIcon,
  FileText,
  Film,
  Image as ImageIcon,
} from 'lucide-react';
import {detectFileCategory} from '../lib/format';

interface FilePreviewThumbProps {
  file?: File;
  mimeType: string;
  fileName: string;
}

export const FilePreviewThumb: React.FC<FilePreviewThumbProps> = ({file, mimeType, fileName}) => {
  const category = detectFileCategory(mimeType, fileName);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file || (category !== 'image' && category !== 'video')) {
      setPreviewUrl(null);
      return;
    }
    // Avoid creating object URLs for extremely huge video files if not needed,
    // though createObjectURL is reference-based and fast; limit video preview > 500MB just for mobile safety
    if (category === 'video' && file.size > 500 * 1024 * 1024) {
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, category]);

  if (previewUrl && category === 'image') {
    return (
      <img
        src={previewUrl}
        alt={fileName}
        referrerPolicy="no-referrer"
        className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700/80"
      />
    );
  }

  if (previewUrl && category === 'video') {
    return (
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-900 dark:border-slate-700/80">
        <video src={previewUrl} muted playsInline className="h-full w-full object-cover" />
        <Film className="absolute right-0.5 bottom-0.5 h-3 w-3 text-white drop-shadow" />
      </div>
    );
  }

  const iconMap = {
    image: ImageIcon,
    video: Film,
    audio: FileAudio,
    archive: FileArchive,
    document: FileText,
    code: FileCode2,
    other: FileIcon,
  };
  const Icon = iconMap[category];

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-cyan-600 dark:border-slate-700/80 dark:bg-[#0B1220] dark:text-[#06B6D4]">
      <Icon className="h-5 w-5" />
    </div>
  );
};
