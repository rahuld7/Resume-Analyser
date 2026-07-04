# Premium ATS Resume Optimizer (Full-Stack Express App)

## What it does
- Paste **Resume** + **Job Description**
- Computes an **ATS match score (0–100)** (deterministic heuristics)
- Shows **keyword analysis**, **skill gaps**, **experience & impact analysis**, and **ATS formatting review**
- Optionally generates an **ATS-friendly optimized resume** (structure + stronger, metrics-ready phrasing; **no fabricated experience**)
- Saves runs locally and provides **History** + **Download** exports

## Run (local)
### 1) Install dependencies
```bash
npm install
```

### 2) Start the server
```bash
npm start
```

### 3) Open
- http://localhost:3000/app

## Run (Docker)
### Build + start
```bash
docker compose up --build
```

### Open
- http://localhost:3000/app

## Notes
- Runs entirely with deterministic logic (no external LLM calls).
- Run history is stored locally in `data/history.json`.

