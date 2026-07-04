const path = require('path');
const fs = require('fs');
const express = require('express');

const { optimizeResumeFlow } = require('./src/lib/ats');
const { readHistory, appendHistory, writeHistory } = require('./src/lib/history');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => res.redirect('/app'));

app.get('/app', (req, res) => {
  res.render('app', { title: 'Premium ATS Resume Optimizer' });
});

app.get('/history', (req, res) => {
  const history = readHistory();
  res.render('history', { title: 'Optimization History', history });
});

const multer = require('multer');
const { extractTextFromFile } = require('./src/lib/extractText');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

app.post('/api/optimize', async (req, res) => {
  try {
    const resume = (req.body?.resumeText || '').toString();
    const jd = (req.body?.jdText || '').toString();
    const level = (req.body?.experienceLevel || 'mid').toString();
    const generateOptimized = (req.body?.generateOptimized ?? true) === true || req.body?.generateOptimized === 'true';

    if (!resume.trim() || !jd.trim()) {
      return res.status(400).json({ error: 'Missing resumeText or jdText.' });
    }

    const result = await optimizeResumeFlow({ resumeText: resume, jdText: jd, experienceLevel: level, generateOptimized });

    const id = appendHistory({
      createdAt: new Date().toISOString(),
      level,
      generateOptimized,
      resumeText: resume,
      jdText: jd,
      result
    });

    return res.json({ id, ...result });
  } catch (e) {
    return res.status(500).json({ error: e?.message || 'Internal error' });
  }
});

app.post('/api/optimize-file', upload.single('resumeFile'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'Missing resumeFile upload.' });

    const jd = (req.body?.jdText || '').toString();
    const level = (req.body?.experienceLevel || 'mid').toString();
    const generateOptimized = (req.body?.generateOptimized ?? true) === true || req.body?.generateOptimized === 'true';

    if (!jd.trim()) {
      return res.status(400).json({ error: 'Missing jdText.' });
    }

    const resumeText = await extractTextFromFile({
      originalname: file.originalname,
      buffer: file.buffer,
      mimetype: file.mimetype
    });

    if (!resumeText.trim()) {
      return res.status(400).json({ error: 'Could not extract text from the uploaded resume. Try a different file.' });
    }

    const result = await optimizeResumeFlow({ resumeText, jdText: jd, experienceLevel: level, generateOptimized });

    const id = appendHistory({
      createdAt: new Date().toISOString(),
      level,
      generateOptimized,
      resumeText,
      jdText: jd,
      result
    });

    return res.json({ id, ...result });
  } catch (e) {
    return res.status(500).json({ error: e?.message || 'Internal error' });
  }
});

app.get('/download/:id', (req, res) => {
  const id = req.params.id;
  const history = readHistory();
  const item = history.find(x => x.id === id);

  if (!item) return res.status(404).send('Not found');
  const optimized = item?.result?.optimizedResumeText;

  if (!optimized) {
    return res.status(400).send('Optimized resume not available for this run.');
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="optimized-resume-${id}.txt"`);
  res.send(optimized);
});

app.use((req, res) => {
  res.status(404).render('error', { title: 'Not Found', message: 'Route not found.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
});
