import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { parseOcrWithGemini } from '../services/geminiService.js';

const router = express.Router();

router.post('/parse-ocr', requireAuth, async (req, res) => {
  try {
    const { ocrText, imageBase64, mimeType, category } = req.body || {};

    const hasText = typeof ocrText === 'string' && ocrText.trim().length > 0;
    const hasImage = typeof imageBase64 === 'string' && imageBase64.trim().length > 0;

    if (!hasText && !hasImage) {
      return res.status(400).json({
        error: 'Provide either ocrText or imageBase64 (or both) for label extraction.',
      });
    }

    if (!['grocery', 'medicine', 'electronics'].includes(category)) {
      return res.status(400).json({
        error: 'category must be one of: grocery, medicine, electronics.',
      });
    }

    const extracted = await parseOcrWithGemini({
      ocrText: hasText ? ocrText.slice(0, 15000) : '',
      imageBase64: hasImage ? imageBase64 : null,
      mimeType: typeof mimeType === 'string' ? mimeType : null,
      category,
    });

    return res.json({ data: extracted });
  } catch (err) {
    console.error('[AI Route] parse-ocr error:', err);
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: err.message || 'Failed to parse label with Gemini AI.',
    });
  }
});

export default router;
