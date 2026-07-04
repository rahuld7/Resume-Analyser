# TODO - Resume Analyser Improvements

## Step 1: Update ATS logic (src/lib/ats.js)
- [x] Improve keyword matching (stemming + phrase matching)
- [ ] Return richer keyword analysis (exact/stem/phrase)
- [ ] Improve missing/critical keyword weighting
- [ ] Improve formatting detection reliability
- [ ] Improve optimized resume generation (fewer placeholders, rewrite-only bullets, no fabrication guarantee)

## Step 2: Harden server (server.js)
- [ ] Add helmet
- [ ] Add rate limiting for optimize endpoints
- [ ] Add input size validation for resumeText/jdText
- [ ] Reduce upload memory risk (disk storage/temp or stricter limits)
- [ ] Standardize error responses

## Step 3: Fix UI (public/app.js + views/history.ejs)
- [ ] Render skill gap using critical/missing keywords
- [ ] Use backend’s richer keyword explanation in UI blocks
- [ ] Fix history after-score rendering logic
- [ ] Add “Copy optimized resume” button

## Step 4: Update docs
- [ ] Update README with new behavior notes

## Step 5: Test
- [ ] Run node start + sanity check flows (text optimize, file optimize)
- [ ] Verify history saving and download

