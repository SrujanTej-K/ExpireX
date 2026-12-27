import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';

const VALID_CATEGORIES = new Set(['grocery', 'medicine', 'electronics']);

const extractionSchema = {
  type: SchemaType.OBJECT,
  properties: {
    detected_category: {
      type: SchemaType.STRING,
      nullable: true,
      description:
        'Detected category of the product based on the image and text: exactly one of "grocery", "medicine", or "electronics".',
    },
    name: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Product or device name extracted from the label or invoice.',
    },
    brand_or_manufacturer: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Brand, manufacturer, or pharmaceutical company name.',
    },
    batch_or_model_number: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Batch/Lot number for groceries or medicines, or Model number for electronics.',
    },
    serial_number: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Device serial number (S/N or IMEI) if present, otherwise null.',
    },
    manufacturing_date: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Manufacturing / PKD / MFD date in strict YYYY-MM-DD format, or null if absent/unclear.',
    },
    purchase_date: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Purchase / invoice / billing date in strict YYYY-MM-DD format, or null if absent/unclear.',
    },
    expiry_date: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Expiry / Use By / Best Before date in strict YYYY-MM-DD format, or null if absent/unclear.',
    },
    warranty_start_date: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Warranty start date in strict YYYY-MM-DD format, or null if absent/unclear.',
    },
    warranty_end_date: {
      type: SchemaType.STRING,
      nullable: true,
      description: 'Warranty end / expiration date in strict YYYY-MM-DD format, or null if absent/unclear.',
    },
    notes: {
      type: SchemaType.STRING,
      nullable: true,
      description:
        'Helpful inferred context such as best-before duration, warranty period calculation, storage instructions, or OCR uncertainty warnings.',
    },
  },
  required: [
    'detected_category',
    'name',
    'brand_or_manufacturer',
    'batch_or_model_number',
    'serial_number',
    'manufacturing_date',
    'purchase_date',
    'expiry_date',
    'warranty_start_date',
    'warranty_end_date',
    'notes',
  ],
};

function normalizeDate(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

function normalizeString(value) {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  return str.length > 0 ? str : null;
}

function parseDataUrl(imageBase64, fallbackMime = 'image/jpeg') {
  if (!imageBase64 || typeof imageBase64 !== 'string') return null;
  const trimmed = imageBase64.trim();
  if (!trimmed) return null;

  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1],
      data: dataUrlMatch[2],
    };
  }
  return {
    mimeType: fallbackMime,
    data: trimmed,
  };
}

async function generateWithFallback(genAI, parts) {
  const candidates = Array.from(
    new Set(
      [process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean)
    )
  );

  let lastError = null;
  for (const modelName of candidates) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: extractionSchema,
          temperature: 0.1,
        },
      });
      return await model.generateContent(parts);
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      const isModelNotFound = err?.status === 404 || msg.includes('404') || msg.includes('not found');
      if (!isModelNotFound) {
        throw err;
      }
    }
  }
  throw lastError || new Error('No compatible Gemini model available.');
}

export async function parseOcrWithGemini({ ocrText = '', imageBase64 = null, mimeType = null, category = 'grocery' }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('your-gemini-api-key')) {
    const error = new Error('GEMINI_API_KEY is not configured in server/.env.');
    error.statusCode = 503;
    throw error;
  }

  const normalizedCategory = VALID_CATEGORIES.has(category) ? category : 'grocery';
  const parsedImage = parseDataUrl(imageBase64, mimeType || 'image/jpeg');

  const genAI = new GoogleGenerativeAI(apiKey);

  const prompt = `You are an expert multimodal OCR and label-extraction assistant for ExpireX, a smart household expiry and warranty tracker.
The user selected the tab "${normalizedCategory}" and uploaded a product label, curved medicine strip, grocery packaging, receipt, invoice, or warranty card.
${parsedImage ? 'An image of the label/document is attached — inspect the image directly (especially faint dot-matrix stamps, curved text, small print, batch numbers, and logos) AND cross-reference the raw Tesseract.js OCR text below.' : 'Analyze the raw Tesseract.js OCR text below.'}

Rules:
1. Return ALL dates strictly as YYYY-MM-DD or null.
2. Detect the true product category ("grocery", "medicine", or "electronics") and return it in detected_category:
   - "medicine": tablets, capsules, syrups, ointments, prescriptions, Rx, pharmaceutical strips, supplements, dosage instructions (mg/mcg/IP/BP).
   - "electronics": laptops, phones, headphones, appliances, TVs, chargers, invoices with GST/IMEI/Serial No./Model No./Warranty coverage.
   - "grocery": packaged foods, beverages, dairy, snacks, spices, sauces, household pantry items.
3. Carefully distinguish between:
   - Manufacturing date (MFD, MFG, PKD, Packed On) -> manufacturing_date
   - Expiry date (EXP, Use By, Best Before) -> expiry_date
   - Purchase / Invoice / Bill date -> purchase_date
   - Warranty start date -> warranty_start_date
   - Warranty end date -> warranty_end_date
4. If a grocery or medicine label states a relative shelf life (e.g., "Best before 6 months from PKD" or "Use within 24 months of manufacture") AND a manufacturing_date is visible without an explicit expiry_date, calculate expiry_date from manufacturing_date and explain the calculation in notes.
5. If an electronics bill/warranty card states a warranty duration (e.g., "1 Year Warranty from Purchase Date", "24 Months Warranty") AND a purchase_date or warranty_start_date is visible without an explicit warranty_end_date, set warranty_start_date (defaulting to purchase_date if unspecified) and compute warranty_end_date, explaining it in notes.
6. If a date only has month and year (e.g., "EXP 08/2027" or "AUG 27"), use the last day of that month for expiry_date/warranty_end_date (e.g., 2027-08-31) or the 1st day for manufacturing_date (e.g., 2027-08-01), and mention that the day was inferred in notes.
7. If any field or date is missing, illegible, or ambiguous, return null — never guess random dates.
8. For electronics, prefer extracting purchase_date, warranty_start_date, warranty_end_date, batch_or_model_number (model number), and serial_number; leave expiry_date as null unless explicitly relevant.
9. For grocery/medicine, leave serial_number, warranty_start_date, and warranty_end_date as null unless explicitly present.

Raw Tesseract.js OCR Text:
"""
${ocrText ? ocrText.trim() : '(No OCR text extracted — rely on the attached image)'}
"""`;

  const parts = parsedImage
    ? [
        prompt,
        {
          inlineData: {
            data: parsedImage.data,
            mimeType: parsedImage.mimeType,
          },
        },
      ]
    : [prompt];

  const result = await generateWithFallback(genAI, parts);
  const responseText = result.response.text();
  const parsed = JSON.parse(responseText);

  const detectedCat = VALID_CATEGORIES.has(parsed.detected_category)
    ? parsed.detected_category
    : normalizedCategory;

  return {
    detected_category: detectedCat,
    name: normalizeString(parsed.name),
    brand_or_manufacturer: normalizeString(parsed.brand_or_manufacturer),
    batch_or_model_number: normalizeString(parsed.batch_or_model_number),
    serial_number: normalizeString(parsed.serial_number),
    manufacturing_date: normalizeDate(parsed.manufacturing_date),
    purchase_date: normalizeDate(parsed.purchase_date),
    expiry_date: normalizeDate(parsed.expiry_date),
    warranty_start_date: normalizeDate(parsed.warranty_start_date),
    warranty_end_date: normalizeDate(parsed.warranty_end_date),
    notes: normalizeString(parsed.notes),
  };
}
