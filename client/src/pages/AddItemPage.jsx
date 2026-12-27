import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createWorker } from 'tesseract.js';
import {
  Apple,
  Pill,
  Laptop,
  UploadCloud,
  Sparkles,
  ScanLine,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ChevronDown,
  ChevronUp,
  Save,
  Loader2,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { uploadFileToStorage } from '../lib/supabase';
import { api } from '../lib/api';

const CATEGORIES = [
  {
    id: 'grocery',
    label: 'Grocery',
    desc: 'Food, dairy, snacks & pantry labels',
    icon: Apple,
    activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-800',
  },
  {
    id: 'medicine',
    label: 'Medicine',
    desc: 'Strips, syrups, supplements & Rx',
    icon: Pill,
    activeClass: 'border-violet-500 bg-violet-50 text-violet-800',
  },
  {
    id: 'electronics',
    label: 'Electronics',
    desc: 'Invoices, bills & warranty cards',
    icon: Laptop,
    activeClass: 'border-sky-500 bg-sky-50 text-sky-800',
  },
];

const INITIAL_FORM = {
  name: '',
  brand_or_manufacturer: '',
  batch_or_model_number: '',
  serial_number: '',
  manufacturing_date: '',
  purchase_date: '',
  expiry_date: '',
  warranty_start_date: '',
  warranty_end_date: '',
  notes: '',
};

async function prepareImageForVision(file, maxDimension = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const mimeType = file.type === 'image/png' && file.size < 1_500_000 ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.88);
        URL.revokeObjectURL(objectUrl);
        resolve({ base64: dataUrl, mimeType });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () =>
        resolve({ base64: reader.result, mimeType: file.type || 'image/jpeg' });
      reader.onerror = reject;
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
}

export default function AddItemPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [category, setCategory] = useState('grocery');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [visionPayload, setVisionPayload] = useState({ base64: null, mimeType: null });
  const [isDragging, setIsDragging] = useState(false);

  const [uploadedFileMeta, setUploadedFileMeta] = useState({
    image_url: '',
    document_url: '',
    document_name: '',
  });

  const [pipelineStage, setPipelineStage] = useState('idle'); // idle | ocr | ai | ready | error
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusText, setOcrStatusText] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [pipelineError, setPipelineError] = useState('');
  const [autoFilledFields, setAutoFilledFields] = useState(() => new Set());
  const [categoryAutoNotice, setCategoryAutoNotice] = useState(null);

  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setAutoFilledFields((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  };

  const applyExtractedData = (extracted, requestedCategory) => {
    const detected = extracted.detected_category;
    if (detected && ['grocery', 'medicine', 'electronics'].includes(detected) && detected !== requestedCategory) {
      setCategory(detected);
      setCategoryAutoNotice({
        from: requestedCategory,
        to: detected,
      });
    } else {
      setCategoryAutoNotice(null);
    }

    const nextForm = {
      name: extracted.name || '',
      brand_or_manufacturer: extracted.brand_or_manufacturer || '',
      batch_or_model_number: extracted.batch_or_model_number || '',
      serial_number: extracted.serial_number || '',
      manufacturing_date: extracted.manufacturing_date || '',
      purchase_date: extracted.purchase_date || '',
      expiry_date: extracted.expiry_date || '',
      warranty_start_date: extracted.warranty_start_date || '',
      warranty_end_date: extracted.warranty_end_date || '',
      notes: extracted.notes || '',
    };

    const filled = new Set(
      Object.entries(nextForm)
        .filter(([, val]) => Boolean(val && String(val).trim()))
        .map(([key]) => key)
    );

    setForm(nextForm);
    setAutoFilledFields(filled);
  };

  const runOcrAndAiPipeline = async (file, activeCategory) => {
    setPipelineError('');
    setAutoFilledFields(new Set());
    setCategoryAutoNotice(null);

    try {
      const isImage = file.type.startsWith('image/');

      if (!isImage) {
        setPipelineStage('ocr');
        setOcrProgress(50);
        setOcrStatusText('Uploading document securely to Supabase Storage...');
        const uploaded = await uploadFileToStorage(file, user.id);
        setUploadedFileMeta({
          image_url: '',
          document_url: uploaded.path,
          document_name: uploaded.fileName,
        });
        setOcrProgress(100);
        setPipelineStage('ready');
        setOcrStatusText('PDF saved to vault. Fill in details below or upload an image for auto-fill.');
        return;
      }

      // Step 1: Upload to Supabase Storage + Run Tesseract.js OCR + Prepare Vision payload in parallel
      setPipelineStage('ocr');
      setOcrProgress(5);
      setOcrStatusText('Uploading image & running Tesseract.js OCR...');

      const uploadPromise = uploadFileToStorage(file, user.id);
      const visionPromise = prepareImageForVision(file);

      const ocrPromise = (async () => {
        const worker = await createWorker('eng', 1, {
          logger: (m) => {
            if (m.status === 'recognizing text' && typeof m.progress === 'number') {
              setOcrProgress(Math.max(10, Math.round(m.progress * 100)));
            }
          },
        });
        try {
          const {
            data: { text },
          } = await worker.recognize(file);
          return (text || '').trim();
        } finally {
          await worker.terminate();
        }
      })();

      const [uploaded, vision, cleanedText] = await Promise.all([
        uploadPromise,
        visionPromise,
        ocrPromise,
      ]);

      setUploadedFileMeta({
        image_url: uploaded.path,
        document_url: uploaded.path,
        document_name: uploaded.fileName,
      });
      setVisionPayload(vision);
      setRawOcrText(cleanedText);
      setOcrProgress(100);

      // Step 2: Gemini AI Multimodal Vision + OCR Analysis
      setPipelineStage('ai');
      setOcrStatusText('Analyzing label & extracting dates with Gemini AI...');

      const aiRes = await api.post('/api/ai/parse-ocr', {
        ocrText: cleanedText,
        imageBase64: vision.base64,
        mimeType: vision.mimeType,
        category: activeCategory,
      });

      const extracted = aiRes.data || {};
      applyExtractedData(extracted, activeCategory);

      setPipelineStage('ready');
      setOcrStatusText('Form auto-filled — please verify details below.');
    } catch (err) {
      console.error('[SmartScan] Pipeline error:', err);
      setPipelineStage('error');
      setPipelineError(err.message || 'Automatic label extraction encountered an error.');
    }
  };

  const processSelectedFile = (file) => {
    if (!file) return;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : '');
    setRawOcrText('');
    setVisionPayload({ base64: null, mimeType: null });
    runOcrAndAiPipeline(file, category);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleRerunAiFromRawText = async () => {
    if (!rawOcrText.trim() && !visionPayload.base64) return;
    setPipelineError('');
    setPipelineStage('ai');
    setOcrStatusText('Analyzing label & extracting dates with Gemini AI...');
    try {
      const aiRes = await api.post('/api/ai/parse-ocr', {
        ocrText: rawOcrText,
        imageBase64: visionPayload.base64,
        mimeType: visionPayload.mimeType,
        category,
      });
      const extracted = aiRes.data || {};
      applyExtractedData(extracted, category);
      setPipelineStage('ready');
      setOcrStatusText('Form auto-filled — please verify details below.');
    } catch (err) {
      setPipelineStage('error');
      setPipelineError(err.message || 'Failed to parse label with Gemini AI.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError('');

    if (!form.name.trim()) {
      setSaveError('Please enter a product or device name.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category,
        ...form,
        image_url: uploadedFileMeta.image_url || null,
        document_url: uploadedFileMeta.document_url || null,
        document_name: uploadedFileMeta.document_name || null,
      };

      const res = await api.post('/api/items', payload);
      navigate(`/items/${res.data.id}`);
    } catch (err) {
      setSaveError(err.message || 'Failed to save item.');
    } finally {
      setSaving(false);
    }
  };

  const isRunning = pipelineStage === 'ocr' || pipelineStage === 'ai';

  const fieldInputClass = (fieldName) =>
    `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
      autoFilledFields.has(fieldName)
        ? 'border-emerald-300 bg-emerald-50/25 ring-2 ring-emerald-500/15 focus:border-emerald-500 focus:ring-emerald-500/25'
        : 'border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
    }`;

  const renderLabel = (labelText, fieldName) => (
    <div className="flex items-center justify-between mb-1.5">
      <label className="block text-xs font-semibold text-slate-700">{labelText}</label>
      {autoFilledFields.has(fieldName) && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
          <Sparkles className="h-2.5 w-2.5" />
          Auto-filled
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Add New Item with Smart Auto-Fill
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Drop or upload a product label, medicine strip, or invoice — OCR + Gemini Vision
          automatically extracts and fills the form.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="grid gap-3 sm:grid-cols-3">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isSelected = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setCategoryAutoNotice(null);
              }}
              className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? `${cat.activeClass} ring-2 ring-emerald-500/20 shadow-sm`
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-xs">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{cat.label}</p>
                <p className="text-xs opacity-80">{cat.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {categoryAutoNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-sky-600 shrink-0" />
            <span>
              Smart Category Detection switched from{' '}
              <strong className="capitalize">{categoryAutoNotice.from}</strong> to{' '}
              <strong className="capitalize">{categoryAutoNotice.to}</strong> based on the
              uploaded label.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCategory(categoryAutoNotice.from);
              setCategoryAutoNotice(null);
            }}
            className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 font-semibold text-sky-700 hover:bg-sky-100"
          >
            Switch back to {categoryAutoNotice.from}
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Drag & Drop Upload & Live Extraction Progress */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">1. Upload Photo or Invoice</h2>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : 'border-slate-300 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/30'
              }`}
            >
              <UploadCloud className="h-9 w-9 text-emerald-600 mb-2" />
              <span className="text-sm font-semibold text-slate-800">
                Drop image here or click to upload
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Auto-extracts immediately on upload (PNG, JPG, WEBP, or PDF)
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {/* Preview & Pipeline Progress */}
            {selectedFile && (
              <div className="mt-4 space-y-3">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Uploaded preview"
                    className="w-full max-h-64 rounded-xl border border-slate-200 object-contain bg-slate-50"
                  />
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <FileText className="h-7 w-7 text-rose-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                )}

                {/* Step-by-Step Progress Card */}
                {pipelineStage !== 'idle' && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5 text-slate-800">
                        {isRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                        ) : pipelineStage === 'ready' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                        )}
                        {ocrStatusText}
                      </span>
                      {pipelineStage === 'ocr' && (
                        <span className="text-emerald-700">{ocrProgress}%</span>
                      )}
                    </div>

                    {pipelineStage === 'ocr' && (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                          style={{ width: `${ocrProgress}%` }}
                        />
                      </div>
                    )}

                    {/* Mini 3-step indicator */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] font-semibold">
                      <div
                        className={`rounded-lg px-2 py-1 text-center ${
                          pipelineStage === 'ocr'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        1. OCR + Upload
                      </div>
                      <div
                        className={`rounded-lg px-2 py-1 text-center ${
                          pipelineStage === 'ai'
                            ? 'bg-emerald-600 text-white'
                            : pipelineStage === 'ready'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        2. Gemini AI
                      </div>
                      <div
                        className={`rounded-lg px-2 py-1 text-center ${
                          pipelineStage === 'ready'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        3. Auto-Filled
                      </div>
                    </div>
                  </div>
                )}

                {pipelineError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {pipelineError}
                  </div>
                )}

                {/* Re-scan Buttons */}
                {selectedFile.type.startsWith('image/') && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => runOcrAndAiPipeline(selectedFile, category)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ScanLine className="h-3.5 w-3.5" />
                      Re-scan Image
                    </button>
                    {(rawOcrText || visionPayload.base64) && (
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={handleRerunAiFromRawText}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Re-run Gemini AI
                      </button>
                    )}
                  </div>
                )}

                {/* Raw OCR Collapsible */}
                {rawOcrText && (
                  <div className="rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => setShowRawOcr((v) => !v)}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-700"
                    >
                      <span>Raw OCR Text ({rawOcrText.length} chars)</span>
                      {showRawOcr ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </button>
                    {showRawOcr && (
                      <div className="border-t border-slate-100 px-3.5 py-2.5">
                        <textarea
                          value={rawOcrText}
                          onChange={(e) => setRawOcrText(e.target.value)}
                          rows={5}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs font-mono text-slate-700 outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: User Verification Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                2. Verify &amp; Save {CATEGORIES.find((c) => c.id === category)?.label} Details
              </h2>
              {autoFilledFields.size > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Sparkles className="h-3 w-3" />
                  {autoFilledFields.size} field{autoFilledFields.size === 1 ? '' : 's'} auto-filled
                </span>
              )}
            </div>

            {/* Verification Banner */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <span className="font-semibold">Verification Required:</span> Please double-check
                all auto-extracted dates (especially Manufacturing vs. Expiry or Warranty dates)
                before clicking <strong>Save to ExpireX</strong>.
              </div>
            </div>

            {saveError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                {saveError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {renderLabel(
                  category === 'electronics' ? 'Device / Product Name *' : 'Product Name *',
                  'name'
                )}
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder={
                    category === 'grocery'
                      ? 'e.g., Organic Almond Milk'
                      : category === 'medicine'
                      ? 'e.g., Paracetamol 500mg'
                      : 'e.g., Sony WH-1000XM5 Headphones'
                  }
                  className={fieldInputClass('name')}
                />
              </div>

              <div>
                {renderLabel(
                  category === 'medicine' ? 'Manufacturer / Pharma' : 'Brand / Manufacturer',
                  'brand_or_manufacturer'
                )}
                <input
                  type="text"
                  value={form.brand_or_manufacturer}
                  onChange={(e) => updateField('brand_or_manufacturer', e.target.value)}
                  placeholder="e.g., Abbott, Sony, Amul"
                  className={fieldInputClass('brand_or_manufacturer')}
                />
              </div>

              <div>
                {renderLabel(
                  category === 'electronics' ? 'Model Number' : 'Batch / Lot Number',
                  'batch_or_model_number'
                )}
                <input
                  type="text"
                  value={form.batch_or_model_number}
                  onChange={(e) => updateField('batch_or_model_number', e.target.value)}
                  placeholder={category === 'electronics' ? 'e.g., WH1000XM5/B' : 'e.g., B-9021'}
                  className={fieldInputClass('batch_or_model_number')}
                />
              </div>

              {category === 'electronics' ? (
                <>
                  <div>
                    {renderLabel('Serial Number', 'serial_number')}
                    <input
                      type="text"
                      value={form.serial_number}
                      onChange={(e) => updateField('serial_number', e.target.value)}
                      placeholder="e.g., SN-4920183"
                      className={fieldInputClass('serial_number')}
                    />
                  </div>

                  <div>
                    {renderLabel('Purchase Date', 'purchase_date')}
                    <input
                      type="date"
                      value={form.purchase_date}
                      onChange={(e) => updateField('purchase_date', e.target.value)}
                      className={fieldInputClass('purchase_date')}
                    />
                  </div>

                  <div>
                    {renderLabel('Warranty Start Date', 'warranty_start_date')}
                    <input
                      type="date"
                      value={form.warranty_start_date}
                      onChange={(e) => updateField('warranty_start_date', e.target.value)}
                      className={fieldInputClass('warranty_start_date')}
                    />
                  </div>

                  <div>
                    {renderLabel('Warranty End Date', 'warranty_end_date')}
                    <input
                      type="date"
                      value={form.warranty_end_date}
                      onChange={(e) => updateField('warranty_end_date', e.target.value)}
                      className={fieldInputClass('warranty_end_date')}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    {renderLabel('Manufacturing / PKD Date', 'manufacturing_date')}
                    <input
                      type="date"
                      value={form.manufacturing_date}
                      onChange={(e) => updateField('manufacturing_date', e.target.value)}
                      className={fieldInputClass('manufacturing_date')}
                    />
                  </div>

                  <div>
                    {renderLabel('Purchase Date', 'purchase_date')}
                    <input
                      type="date"
                      value={form.purchase_date}
                      onChange={(e) => updateField('purchase_date', e.target.value)}
                      className={fieldInputClass('purchase_date')}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    {renderLabel('Expiry / Best Before Date', 'expiry_date')}
                    <input
                      type="date"
                      value={form.expiry_date}
                      onChange={(e) => updateField('expiry_date', e.target.value)}
                      className={fieldInputClass('expiry_date')}
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                {renderLabel('Notes & AI Inferences', 'notes')}
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="Storage tips, warranty coverage details, or OCR notes..."
                  className={fieldInputClass('notes')}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setForm(INITIAL_FORM);
                  setAutoFilledFields(new Set());
                  setCategoryAutoNotice(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear Form
              </button>
              <button
                type="submit"
                disabled={saving || isRunning}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save to ExpireX
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
