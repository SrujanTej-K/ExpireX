import { useEffect, useState } from 'react';
import { FileText, ImageOff, Loader2 } from 'lucide-react';
import { resolveStorageUrl } from '../lib/supabase';

export default function StoragePreview({
  urlOrPath,
  fileName = 'Document',
  className = '',
  compact = false,
}) {
  const [resolvedUrl, setResolvedUrl] = useState(null);
  const [loading, setLoading] = useState(Boolean(urlOrPath));

  useEffect(() => {
    let active = true;
    if (!urlOrPath) {
      setResolvedUrl(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    resolveStorageUrl(urlOrPath)
      .then((url) => {
        if (active) setResolvedUrl(url);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [urlOrPath]);

  const isPdf =
    (fileName && fileName.toLowerCase().endsWith('.pdf')) ||
    (urlOrPath && urlOrPath.toLowerCase().includes('.pdf'));

  if (!urlOrPath) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-slate-400 ${
          compact ? 'h-32' : 'h-64'
        } ${className}`}
      >
        <ImageOff className="h-6 w-6 mb-1.5" />
        <span className="text-xs font-medium">No file attached</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 ${
          compact ? 'h-32' : 'h-64'
        } ${className}`}
      >
        <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (isPdf) {
    if (compact) {
      return (
        <div
          className={`flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 h-32 ${className}`}
        >
          <FileText className="h-8 w-8 text-rose-500 mb-1.5" />
          <span className="text-xs font-medium px-3 truncate max-w-full">{fileName}</span>
        </div>
      );
    }

    return (
      <iframe
        src={resolvedUrl}
        title={fileName}
        className={`w-full h-96 rounded-xl border border-slate-200 bg-white ${className}`}
      />
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={fileName}
      className={`w-full rounded-xl border border-slate-200 object-contain bg-slate-50 ${
        compact ? 'h-36 object-cover' : 'max-h-[420px]'
      } ${className}`}
    />
  );
}
