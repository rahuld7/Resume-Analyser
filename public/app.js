(function () {
  const el = (id) => document.getElementById(id);

  const output = el('output');
  const optBlock = el('optBlock');
  const finalScore = el('finalScore');

  let generateOptimized = true;

  function setGen(val) {
    generateOptimized = val;
    const yesBtn = el('genYes');
    const noBtn = el('genNo');
    if (!yesBtn || !noBtn) return;

    yesBtn.classList.toggle('active', val);
    noBtn.classList.toggle('active', !val);
  }

  setGen(true);

  el('genYes').addEventListener('click', () => setGen(true));
  el('genNo').addEventListener('click', () => setGen(false));

  el('clearBtn').addEventListener('click', () => {
    el('resume').value = '';
    el('jd').value = '';
    el('jobTitle').value = '';
    output.style.display = 'none';
    optBlock.style.display = 'none';
    finalScore.style.display = 'none';
    el('status').innerHTML = '<span class="spinner" id="spinner"></span><span>Ready. Paste inputs and click <b>Optimize</b>.</span>';
    const spinner = el('spinner');
    if (spinner) spinner.classList.remove('show');
  });

  function tokenize(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9+\-\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function renderList(html) {
    // html is already safe strings from server; set as innerHTML.
    return html;
  }

  function scoreBadge(score) {
    if (score >= 80) return { cls: 'badge good', text: 'Strong alignment' };
    if (score >= 55) return { cls: 'badge warn', text: 'Moderate alignment' };
    return { cls: 'badge bad', text: 'Needs optimization' };
  }

  function buildKeywordHTML(matched, partially, missing) {
    const take = (arr) => arr.slice(0, 10);
    return `
      <ul class="list">
        <li><b>✅ Matched Keywords:</b> ${take(matched).join(', ') || '—'}</li>
        <li><b>⚠️ Partially Matched Keywords:</b> ${take(partially).join(', ') || '—'}</li>
        <li><b>❌ Missing Critical Keywords:</b> ${take(missing).join(', ') || '—'}</li>
      </ul>
    `;
  }

  function buildSkillGapHTML(missing, beforeJdKeywords) {
    const missingSkills = missing.slice(0, 10);
    const recommended = missingSkills.slice(0, 6);
    const priority = beforeJdKeywords.slice(0, 8);
    return `
      <ul class="list">
        <li><b>Missing Skills:</b> ${missingSkills.length ? missingSkills.join(', ') : '—'}</li>
        <li><b>Recommended Skills to Add:</b> ${recommended.length ? recommended.join(', ') : '—'}</li>
        <li><b>Priority Skills (must-have for role):</b> ${priority.length ? priority.join(', ') : '—'}</li>
      </ul>
    `;
  }

  function buildExpHTML(before) {
    const issues = [];
    if (!before.fmt?.hasSections) issues.push('Missing clear ATS sections (Summary/Skills/Experience/Education).');
    if (!before.fmt?.hasBullets) issues.push('Bullets not detected—use hyphen/• bullets for each accomplishment.');
    if (!before.fmt?.hasNumbers) issues.push('Few/no metrics detected—add quantified outcomes (%, time, scale).');
    if (before.fmt?.longSingleBlock) issues.push('Resume appears as one long text block; ATS parses sections best with spacing/bullets.');

    const weakBullets = [];
    return `
      <ul class="list">
        <li><b>Relevant Experience:</b> ${/data|sql|analysis|model|python|excel/i.test((document.getElementById('resume').value || '').toLowerCase()) ? 'Some direct domain signals detected.' : 'Limited direct domain signals detected; strengthen JD-aligned keywords and bullets.'}</li>
        <li><b>Weak Bullet Points (rewrite them with improvements):</b> ${weakBullets.length ? '<br>' + weakBullets.join('<br>') : '—'}</li>
        <li><b>Missing Measurable Achievements:</b> ${[
          /automation|automated|workflow|manual/i.test(document.getElementById('resume').value) ? '' : 'Automated workflow / reduced manual effort',
          /performance|latency|throughput|speed/i.test(document.getElementById('resume').value) ? '' : 'Improved performance/latency/throughput',
          /revenue|cost|retention|conversion|reduced|improved/i.test(document.getElementById('resume').value) ? '' : 'Delivered measurable business impact'
        ].filter(Boolean).join('; ') || '—'}</li>
        <li><b>ATS readability issues:</b> ${issues.length ? issues.join(' ') : 'None major detected.'}</li>
      </ul>
    `;
  }

  function buildFmtHTML(before) {
    const issues = [];
    if (!before.fmt?.hasSections) issues.push('Missing clear ATS sections (Summary, Skills, Experience, Education).');
    if (!before.fmt?.hasBullets) issues.push('Bullets not detected—use hyphen/• bullets for each accomplishment.');
    if (!before.fmt?.hasNumbers) issues.push('Few/no metrics detected—add quantified outcomes (%, time, scale).');
    if (before.fmt?.longSingleBlock) issues.push('Resume appears as one long text block; ATS parses sections best with spacing/bullets.');

    return `
      <ul class="list">
        <li><b>ATS readability issues:</b> ${issues.length ? issues.join(' ') : 'None major detected.'}</li>
        <li><b>Formatting problems:</b> Use consistent headings and avoid tables/columns.</li>
        <li><b>Section improvements:</b> Ensure order: Summary → Core Skills → Experience → Projects (optional) → Education.</li>
      </ul>
    `;
  }

  function setSpinner(on) {
    const spinner = el('spinner');
    if (!spinner) return;
    if (on) spinner.classList.add('show');
    else spinner.classList.remove('show');
  }

  el('optBtn').addEventListener('click', async () => {
    const resumeText = el('resume').value || '';
    const resumeFile = el('resumeFile')?.files?.[0] || null;
    const jdText = el('jd').value || '';

    if (!jdText.trim()) {
      alert('Paste JOB DESCRIPTION text.');
      return;
    }

    if (!resumeFile && !resumeText.trim()) {
      alert('Paste RESUME text or upload a resume PDF/DOCX.');
      return;
    }

    output.style.display = 'block';
    optBlock.style.display = 'none';
    finalScore.style.display = 'none';

    // show spinner
    const statusEl = el('status');
    statusEl.innerHTML = '<span class="spinner show" id="spinner"></span><span>Analyzing…</span>';
    setSpinner(true);

    try {
      const experienceLevel = el('level').value;
      const endpoint = resumeFile ? '/api/optimize-file' : '/api/optimize';

      let resp;
      if (resumeFile) {
        const formData = new FormData();
        formData.append('resumeFile', resumeFile);
        formData.append('jdText', jdText);
        formData.append('experienceLevel', experienceLevel);
        formData.append('generateOptimized', generateOptimized ? 'true' : 'false');

        resp = await fetch(endpoint, { method: 'POST', body: formData });
      } else {
        const payload = {
          resumeText,
          jdText,
          experienceLevel,
          generateOptimized
        };

        resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      const data = await resp.json();

      if (!resp.ok) {
        throw new Error(data?.error || 'Optimization failed');
      }

      // Score
      const before = data.beforeScore;
      el('meter').style.setProperty('--deg', Math.round((before.total / 100) * 360) + 'deg');
      el('scoreNum').innerText = before.total;
      el('conf').innerText = `Confidence Level: ${before.confidence}`;
      el('brief').innerText = `Keyword score ${before.keywordScore}/40, skills ${before.skillsScore}/25, experience ${before.expScore}/20, formatting ${before.fmtScore}/15.`;

      const badge = scoreBadge(before.total);
      el('badges').innerHTML = `<div class="${badge.cls}">${badge.text}</div>`;

      // Keyword analysis
      const kw = data.keywordAnalysis;
      const missing = kw.missing || [];
      el('kwBlock').innerHTML = buildKeywordHTML(kw.matched || [], kw.partially || [], missing);

      // Skill gap
      el('skillBlock').innerHTML = buildSkillGapHTML(missing, kw.matched || []);

      // Experience/impact + formatting
      const beforeFull = before;
      el('expBlock').innerHTML = buildExpHTML(beforeFull);
      el('fmtBlock').innerHTML = buildFmtHTML(beforeFull);

      // Actionables
      const improvements = [];
      improvements.push('Add explicit JD keywords into Skills + at least 1 Experience bullet.');
      improvements.push('Rewrite vague bullets with: Action verb + What + How + Metric/Outcome.');
      improvements.push('Replace “helped/responsible for” with direct outcomes (reduced, improved, delivered).');

      const verbSuggestion = ['Built','Developed','Designed','Implemented','Optimized','Automated','Analyzed','Deployed','Improved','Led'].slice(0,5).join(', ');
      improvements.push(`Strong action verbs to use: ${verbSuggestion}`);
      improvements.push('Quantify at least 2 metrics (%, $, time saved, users/records, latency/accuracy).');

      el('actBlock').innerHTML = `<ul class="list">${improvements.map(x => `<li>${x}</li>`).join('')}</ul>`;

      // Optimized resume toggle behavior
      if (generateOptimized && data.optimizedResumeText) {
        optBlock.style.display = 'block';
        el('optNote').innerHTML = 'Optimized resume generated. Review/edit placeholders—no experience was fabricated.';
        el('optPre').textContent = data.optimizedResumeText;

        finalScore.style.display = 'block';
        el('finalBlock').innerHTML = `
          <ul class="list">
            <li><b>New Score:</b> ${data.afterScore?.total ?? 0}/100</li>
            <li><b>Improvement:</b> +${Math.max(0, (data.afterScore?.total ?? 0) - before.total)} points</li>
            <li><b>What changed:</b> Structure improvements + added JD keyword coverage + upgraded bullet phrasing with metric placeholders.</li>
          </ul>
        `;
      } else {
        // show the section but mark as not generated (per your requested behavior)
        optBlock.style.display = 'block';
        el('optNote').innerHTML = '<b>Not generated</b>: Generate optimized resume toggle is set to No.';
        el('optPre').textContent = '';
      }

      setSpinner(false);
      statusEl.innerHTML = '<span>Done.</span>';
    } catch (e) {
      setSpinner(false);
      statusEl.innerHTML = '<span>Failed.</span>';
      alert(e?.message || 'Unexpected error');
    }
  });
})();
