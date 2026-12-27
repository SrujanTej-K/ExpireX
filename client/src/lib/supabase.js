import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseClientConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase = isSupabaseClientConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const STORAGE_BUCKET = 'expirex-documents';

function sanitizeFilename(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function extractStoragePath(urlOrPath) {
  if (!urlOrPath) return null;
  if (!urlOrPath.startsWith('http')) return urlOrPath;
  const marker = `/${STORAGE_BUCKET}/`;
  const idx = urlOrPath.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(urlOrPath.slice(idx + marker.length).split('?')[0]);
}

export async function uploadFileToStorage(file, userId) {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Check client/.env.');
  }
  const safeName = sanitizeFilename(file.name || 'document');
  const filePath = `${userId}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data: signedData } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(filePath, 3600);

  return {
    path: filePath,
    signedUrl: signedData?.signedUrl || null,
    fileName: file.name,
  };
}

const signedUrlCache = new Map();

export async function resolveStorageUrl(urlOrPath) {
  if (!urlOrPath) return null;
  if (urlOrPath.startsWith('blob:') || urlOrPath.startsWith('data:')) {
    return urlOrPath;
  }

  const storagePath = extractStoragePath(urlOrPath);
  if (!storagePath || !supabase) {
    return urlOrPath;
  }

  const cached = signedUrlCache.get(storagePath);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 3600);

  if (error || !data?.signedUrl) {
    return urlOrPath;
  }

  signedUrlCache.set(storagePath, {
    url: data.signedUrl,
    expiresAt: Date.now() + 45 * 60 * 1000,
  });

  return data.signedUrl;
}

export async function downloadStorageFile(urlOrPath, fallbackName = 'document') {
  if (!urlOrPath) return;
  const storagePath = extractStoragePath(urlOrPath);

  if (storagePath && supabase) {
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .download(storagePath);

    if (!error && data) {
      const objectUrl = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      return;
    }
  }

  const resolved = await resolveStorageUrl(urlOrPath);
  if (resolved) {
    window.open(resolved, '_blank', 'noopener,noreferrer');
  }
}
