import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractText } from 'unpdf';
import {
  answerLocalTutorQuestion,
  buildLocalLessonAnalysis,
  generateLocalQuizQuestions,
  translateLessonLocally,
} from './src/services/localAnalyzer.ts';
import type { DifficultyLevel, LanguageCode, LessonExplanations } from './src/types/eduvision.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, backend: 'local-node-preview', timestamp: Date.now() });
  });

  app.post('/api/analyze-pdf', async (req, res) => {
    try {
      const { fileName, base64Data, fileSize } = req.body as {
        fileName?: string;
        base64Data?: string;
        fileSize?: number;
      };

      if (!fileName || !base64Data) {
        return res.status(400).json({ error: 'Missing PDF file data.' });
      }
      if (fileSize && fileSize > 20 * 1024 * 1024) {
        return res.status(400).json({ error: 'PDF exceeds maximum allowed size of 20 MB.' });
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length < 16 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return res.status(400).json({ error: 'Invalid PDF file format. Please upload a valid .pdf document.' });
      }

      let extractedText = '';
      let totalPages = 1;
      let usedOcrFallback = false;

      try {
        const pdfResult = await extractText(new Uint8Array(buffer));
        totalPages = pdfResult.totalPages || 1;
        extractedText = Array.isArray(pdfResult.text)
          ? pdfResult.text.join('\n\n').trim()
          : String(pdfResult.text || '').trim();
      } catch (parseErr) {
        console.warn('PDF text extraction fallback:', parseErr);
      }

      if (extractedText.length < 40) {
        usedOcrFallback = true;
        if (!extractedText) {
          extractedText = `Scanned PDF document (${fileName}, ${totalPages} page(s)). Run locally with Python + PyMuPDF + Tesseract OCR in VS Code for full scanned-page OCR extraction.`;
        }
      }

      const result = buildLocalLessonAnalysis({
        fileName,
        extractedText,
        totalPages,
        usedOcrFallback,
        sourceKind: 'pdf',
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze PDF document.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/analyze-image', async (req, res) => {
    try {
      const { fileName, mimeType, base64Data } = req.body as {
        fileName?: string;
        mimeType?: string;
        base64Data?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: 'Missing image data or MIME type.' });
      }

      const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!allowedMimes.includes(mimeType.toLowerCase())) {
        return res.status(400).json({ error: 'Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP.' });
      }

      const cleanName = fileName || 'uploaded_diagram.jpg';
      const result = buildLocalLessonAnalysis({
        fileName: cleanName,
        extractedText: `Educational diagram image: ${cleanName}`,
        totalPages: 1,
        usedOcrFallback: true,
        sourceKind: 'image',
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to analyze uploaded image.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/translate', (req, res) => {
    try {
      const { lessonTitle, subject, explanations, targetLanguage } = req.body as {
        lessonTitle: string;
        subject: string;
        explanations: LessonExplanations;
        targetLanguage: LanguageCode;
      };

      if (!targetLanguage || !explanations) {
        return res.status(400).json({ error: 'Missing explanation content or target language.' });
      }

      return res.json(
        translateLessonLocally({
          lessonTitle,
          subject,
          explanations,
          targetLanguage,
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to translate lesson content.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/generate-quiz', (req, res) => {
    try {
      const { title, subject, sourceText, difficulty, language, count = 5 } = req.body as {
        title: string;
        subject: string;
        sourceText: string;
        difficulty: DifficultyLevel;
        language: LanguageCode;
        count?: number;
      };

      if (!title) {
        return res.status(400).json({ error: 'Missing topic for quiz generation.' });
      }

      const questions = generateLocalQuizQuestions({
        title,
        subject: subject || 'STEM',
        sourceText: sourceText || title,
        difficulty: difficulty || 'Medium',
        language: language || 'English',
        count,
      });

      return res.json({ questions });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate quiz.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/tts', (req, res) => {
    const { text } = req.body as { text?: string };
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Text is required for speech playback.' });
    }
    return res.json({ audioBase64: '', mimeType: 'audio/wav', useBrowserSpeech: true });
  });

  app.post('/api/ask-tutor', (req, res) => {
    try {
      const { question, lessonContext, language } = req.body as {
        question?: string;
        lessonContext?: string;
        language?: LanguageCode;
      };

      if (!question || !question.trim()) {
        return res.status(400).json({ error: 'Please provide a question.' });
      }

      const answer = answerLocalTutorQuestion({
        question,
        lessonContext: lessonContext || '',
        language: language || 'English',
      });

      return res.json({ answer });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to answer student question.';
      return res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}

export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export class ErrorOverlay {
  constructor() {}
}
`);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduVision 3D local server running on http://localhost:${PORT}`);
  });
}

startServer();
