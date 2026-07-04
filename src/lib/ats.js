const tokenize = (text) =>
  (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+\-\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const uniq = (arr) => [...new Set(arr)];

const topN = (tokens, n) => {
  const freq = new Map();
  for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map((x) => x[0]);
};

const PHRASES = [
  'machine learning',
  'data pipeline',
  'rest api',
  'api design',
  'natural language processing',
  'data warehouse',
  'cloud infrastructure',
  'continuous integration',
  'continuous delivery',
  'ci cd',
  'devops',
  'etl pipeline',
  'data engineering',
  'model deployment',
  'unit testing',
  'integration testing'
];

function normalizeToken(t) {
  // light stemming for better exact-ish match across resume/JD
  return (t || '')
    .toLowerCase()
    .replace(/(ing|ed|ly|s)$/g, '');
}

function extractKeywords(jdTokens) {
  // Heuristic keyword families: technologies/tools + responsibilities keywords
  const tech = new Set([
    'python', 'java', 'javascript', 'typescript', 'sql', 'nosql', 'react', 'angular', 'vue', 'node', 'django', 'flask',
    'spring', 'springboot', 'aws', 'gcp', 'azure', 'docker', 'kubernetes', 'k8s', 'terraform', 'jenkins', 'github',
    'git', 'rest', 'graphql', 'pandas', 'numpy', 'scikit', 'sklearn', 'ml', 'machine', 'learning', 'nlp', 'computer',
    'vision', 'tableau', 'powerbi', 'excel', 'airflow', 'spark', 'hadoop', 'kafka', 'redis', 'mongodb', 'postgres',
    'mysql', 'ci', 'cd', 'agile', 'scrum', 'oauth', 'sso', 'saas', 'etl', 'elt', 'data', 'warehouse', 'databricks', 'snowflake'
  ]);
  const resp = new Set([
    'build', 'develop', 'implement', 'design', 'deploy', 'maintain', 'improve', 'optimize', 'analyze', 'collaborate',
    'stakeholder', 'requirements', 'roadmap', 'documentation', 'testing', 'test', 'monitor', 'own', 'performance',
    'automation', 'lead', 'manage', 'mentoring', 'support', 'troubleshoot'
  ]);
  const levels = new Set(['fresher', 'entry', 'junior', 'mid', 'senior', 'lead', 'experienced']);

  const keep = [];
  for (const t of jdTokens) {
    if (tech.has(t) || resp.has(t) || levels.has(t)) keep.push(t);
  }

  const commonTechish = topN(jdTokens, 18);
  const fallback = commonTechish.filter(
    (t) => t.length >= 3 && !['the', 'and', 'for', 'with', 'that', 'this', 'from', 'will', 'you', 'are', 'our', 'your'].includes(t)
  );

  return uniq([...keep, ...fallback]).slice(0, 50);
}

function scoreATS(resumeText, jdText, level) {
  const rTok = tokenize(resumeText);
  const jTok = tokenize(jdText);

  const jdKeywords = extractKeywords(jTok);
  const resumeNormSet = new Set(rTok.map(normalizeToken));
  const resumeRawSet = new Set(rTok);

  const matched = [];
  const partially = [];
  const phraseMatched = [];

  // phrase match (string-level, to catch multi-word JD signals)
  const jdLower = (jdText || '').toLowerCase();
  for (const p of PHRASES) {
    if (!jdLower.includes(p)) continue;
    const resumeLower = (resumeText || '').toLowerCase();
    const ok = resumeLower.includes(p) || resumeLower.includes(p.replace(/\s+/g, ''));
    if (ok) phraseMatched.push(p);
  }

  for (const k of jdKeywords) {
    if (resumeRawSet.has(k)) matched.push(k);
    else {
      const stem = normalizeToken(k);
      if (stem && resumeNormSet.has(stem)) partially.push(k);
    }
  }

  // Fold phrase hits into coverage by giving them a small effective weight.
  const effectiveTotal = jdKeywords.length + Math.min(6, phraseMatched.length);
  const effectiveMatched = matched.length + Math.min(6, phraseMatched.length);
  const keywordCoverage = effectiveTotal ? effectiveMatched / effectiveTotal : 0;
  const keywordScore = Math.round(keywordCoverage * 40);

  const clusters = [
    { name: 'Data & Analytics', keys: ['sql', 'excel', 'tableau', 'powerbi', 'pandas', 'numpy', 'etl', 'warehouse', 'snowflake', 'databricks'] },
    { name: 'ML/NLP', keys: ['machine', 'learning', 'ml', 'nlp', 'sklearn', 'scikit', 'computer', 'vision'] },
    { name: 'Web Development', keys: ['react', 'angular', 'vue', 'node', 'javascript', 'typescript', 'rest', 'graphql'] },
    { name: 'Cloud/DevOps', keys: ['aws', 'gcp', 'azure', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci', 'cd', 'kafka'] }
  ];

  let best = { name: '', ratio: 0 };
  for (const c of clusters) {
    const hits = c.keys.filter((k) => resumeRawSet.has(k) || resumeNormSet.has(normalizeToken(k))).length;
    const ratio = c.keys.length ? hits / c.keys.length : 0;
    if (ratio > best.ratio) best = { name: c.name, ratio };
  }
  const skillsScore = Math.round(best.ratio * 25);

  const rLower = (resumeText || '').toLowerCase();
  const hasLevelWord =
    (level === 'fresher' && /(fresher|entry|junior)/.test(rLower)) ||
    (level === 'mid' && /(mid|3\+|4\+|experienced)/.test(rLower)) ||
    (level === 'senior' && /(senior|lead|manager|10\+|8+)/.test(rLower));

  const responsibilityHits = ['analyze', 'design', 'implement', 'build', 'deploy', 'own', 'manage', 'lead', 'optimize', 'automate', 'collaborate']
    .filter((v) => rLower.includes(v)).length;
  const expBase = Math.min(1, responsibilityHits / 6);
  const expLevelBoost = hasLevelWord ? 0.25 : 0;
  const expScore = Math.round((expBase * 0.75 + expLevelBoost) * 20);

  const fmt = {
    hasSections: /summary|experience|projects|skills|education|certifications/i.test(resumeText),
    hasBullets: /(\n[-•]\s+)/.test(resumeText) || /(\u2022)/.test(resumeText),
    hasNumbers: /\d+%|\$|\d+\+|\d+\s?(ms|sec|s|users|requests|latency|improvement|reduction)/i.test(resumeText),
    longSingleBlock: resumeText.split(/\n/).filter((l) => l.trim()).length < 6
  };

  let fmtRatio = 0;
  fmtRatio += fmt.hasSections ? 0.4 : 0;
  fmtRatio += fmt.hasBullets ? 0.35 : 0;
  fmtRatio += fmt.hasNumbers ? 0.25 : 0;
  if (fmt.longSingleBlock) fmtRatio -= 0.15;
  fmtRatio = Math.max(0, Math.min(1, fmtRatio));
  const fmtScore = Math.round(fmtRatio * 15);

  const total = Math.max(0, Math.min(100, keywordScore + skillsScore + expScore + fmtScore));

  const confidence =
    (jdKeywords.length + phraseMatched.length) < 10 || keywordCoverage < 0.1 ? 'Low' : (jdKeywords.length + phraseMatched.length) < 25 ? 'Medium' : 'High';

  return {
    total,
    keywordScore,
    skillsScore,
    expScore,
    fmtScore,
    confidence,
    matched,
    partially,
    jdKeywords,
    fmt,
    phraseMatched
  };
}

function generateOptimizedResume(resumeText, jdText, experienceLevel, generateOptimized) {
  const rTok = tokenize(resumeText);
  const jTok = tokenize(jdText);

  const jdKeywords = extractKeywords(jTok);
  const resumeSet = new Set(rTok);

  const matched = [];
  const partially = [];
  for (const k of jdKeywords) {
    if (resumeSet.has(k)) matched.push(k);
    else {
      const stem = k.replace(/(ing|ed|s)$/,'');
      if (stem && resumeSet.has(stem)) partially.push(k);
    }
  }

  const keywordCoverage = jdKeywords.length ? matched.length / jdKeywords.length : 0;
  const keywordScore = Math.round(keywordCoverage * 40);

  const clusters = [
    { name: 'Data & Analytics', keys: ['sql', 'excel', 'tableau', 'powerbi', 'pandas', 'numpy', 'etl', 'warehouse', 'snowflake', 'databricks'] },
    { name: 'ML/NLP', keys: ['machine', 'learning', 'ml', 'nlp', 'sklearn', 'scikit', 'computer', 'vision'] },
    { name: 'Web Development', keys: ['react', 'angular', 'vue', 'node', 'javascript', 'typescript', 'rest', 'graphql'] },
    { name: 'Cloud/DevOps', keys: ['aws', 'gcp', 'azure', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci', 'cd', 'kafka'] }
  ];

  let best = { name: '', ratio: 0 };
  for (const c of clusters) {
    const hits = c.keys.filter((k) => resumeSet.has(k)).length;
    const ratio = c.keys.length ? hits / c.keys.length : 0;
    if (ratio > best.ratio) best = { name: c.name, ratio };
  }
  const skillsScore = Math.round(best.ratio * 25);

  const rLower = (resumeText || '').toLowerCase();
  const hasLevelWord =
    (level === 'fresher' && /(fresher|entry|junior)/.test(rLower)) ||
    (level === 'mid' && /(mid|3\+|4\+|experienced)/.test(rLower)) ||
    (level === 'senior' && /(senior|lead|manager|10\+|8+)/.test(rLower));

  const responsibilityHits = ['analyze', 'design', 'implement', 'build', 'deploy', 'own', 'manage', 'lead', 'optimize', 'automate', 'collaborate']
    .filter((v) => rLower.includes(v)).length;
  const expBase = Math.min(1, responsibilityHits / 6);
  const expLevelBoost = hasLevelWord ? 0.25 : 0;
  const expScore = Math.round((expBase * 0.75 + expLevelBoost) * 20);

  const fmt = {
    hasSections: /summary|experience|projects|skills|education|certifications/i.test(resumeText),
    hasBullets: /(\n[-•]\s+)/.test(resumeText) || /(\u2022)/.test(resumeText),
    hasNumbers: /\d+%|\$|\d+\+|\d+\s?(ms|sec|s|users|requests|latency|improvement|reduction)/i.test(resumeText),
    longSingleBlock: resumeText.split(/\n/).filter((l) => l.trim()).length < 6
  };

  let fmtRatio = 0;
  fmtRatio += fmt.hasSections ? 0.4 : 0;
  fmtRatio += fmt.hasBullets ? 0.35 : 0;
  fmtRatio += fmt.hasNumbers ? 0.25 : 0;
  if (fmt.longSingleBlock) fmtRatio -= 0.15;
  fmtRatio = Math.max(0, Math.min(1, fmtRatio));
  const fmtScore = Math.round(fmtRatio * 15);

  const total = Math.max(0, Math.min(100, keywordScore + skillsScore + expScore + fmtScore));

  const confidence =
    jdKeywords.length < 10 || keywordCoverage < 0.1 ? 'Low' : jdKeywords.length < 25 ? 'Medium' : 'High';

  return {
    total,
    keywordScore,
    skillsScore,
    expScore,
    fmtScore,
    confidence,
    matched,
    partially,
    jdKeywords,
    fmt
  };
}

function generateOptimizedResume(resumeText, jdText, experienceLevel, generateOptimized) {
  if (!generateOptimized) return null;

  const nameLine = (resumeText.match(/^[A-Z][A-Za-z\s.]{2,}$/m)?.[0] || 'YOUR NAME').trim();
  const titleGuess =
    ((resumeText.match(/(software engineer|data analyst|data scientist|ml engineer|product manager|backend engineer)/i)?.[0]) || 'TARGET ROLE');

  const jdKeywords = extractKeywords(tokenize(jdText));
  const top = jdKeywords.slice(0, 18);

  const resumeTok = tokenize(resumeText);
  const skillsFromResume = [];
  for (const k of top) {
    if (resumeTok.includes(k)) skillsFromResume.push(k);
  }
  const missingForSkills = top.filter((k) => !skillsFromResume.includes(k));
  const skillsLine = uniq([...skillsFromResume, ...missingForSkills.slice(0, 10)]).join(' · ');

  const bullets = resumeText
    .split(/\n/)
    .filter((l) => /^\s*[-•]\s+/.test(l))
    .slice(0, 8);

  const transformed = bullets.length
    ? bullets.map((b) => b.replace(/^\s*[-•]\s+/,'').trim())
      .map((t) => {
        const action = t.match(/^(built|developed|implemented|designed|analyzed|managed|led|optimized|created|improved)/i);
        const lead = action ? '' : 'Led ';
        const hasDigits = /\d/.test(t);
        return `- ${lead}${t}${hasDigits ? '' : ' (add measurable impact e.g., X% improvement, Y hours saved)'}`;
      })
    : [
        `- ${titleGuess} contributions aligned to JD keywords: ${top.slice(0, 6).join(', ')} (add measurable impact).`,
        '- Delivered projects end-to-end: requirements → implementation → testing → documentation (add metrics).',
        '- Collaborated with stakeholders and improved performance/quality (add measurable outcomes).'
      ];

  return (
`${nameLine}\n` +
`${titleGuess} · Location · Email · Phone · LinkedIn/GitHub\n\n` +
`PROFESSIONAL SUMMARY\n` +
`ATS-targeted summary (edit with your actual years + domain). ${titleGuess} with experience in ${top.slice(0, 5).join(', ')}. Proven ability to analyze requirements, implement solutions, and deliver measurable improvements in performance and quality.\n\n` +
`CORE SKILLS\n` +
`${skillsLine}\n\n` +
`EXPERIENCE\n` +
`[Company Name] — [Job Title] | [MM YYYY] – [MM YYYY]\n` +
`${transformed.join('\n')}\n\n` +
`[Company Name] — [Job Title] | [MM YYYY] – [MM YYYY]\n` +
`- [Rewrite with strong action verb] (add measurable impact).\n` +
`- [Rewrite with strong action verb] (add measurable impact).\n\n` +
`PROJECTS (optional but recommended for ${experienceLevel === 'fresher' ? 'freshers' : 'your level'})\n` +
`- [Project Name]: ${top.slice(0, 6).join(', ')} — impact/result (metrics).\n\n` +
`EDUCATION\n` +
`[Degree], [School] — [Year]\n\n` +
`CERTIFICATIONS (optional)\n` +
`- [Cert name] — [Year]\n`
  );
}

async function optimizeResumeFlow({ resumeText, jdText, experienceLevel, generateOptimized }) {
  const before = scoreATS(resumeText, jdText, experienceLevel);
  const optimizedResumeText = generateOptimized ? generateOptimizedResume(resumeText, jdText, experienceLevel, true) : null;

  // If we generated, compute "after" score with optimized text; otherwise return before only
  const after = optimizedResumeText ? scoreATS(optimizedResumeText, jdText, experienceLevel) : null;

  const missing = before.jdKeywords.filter((k) => !before.matched.includes(k) && !before.partially.includes(k));

  return {
    beforeScore: before,
    afterScore: after,
    optimizedResumeText,
    keywordAnalysis: {
      matched: before.matched,
      partially: before.partially,
      missing
    }
  };
}

module.exports = { optimizeResumeFlow };
