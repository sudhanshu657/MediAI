# MediScan AI

AI-powered Medical Report Analyzer that helps patients understand laboratory reports (CBC, LFT, KFT, Lipid Profile) in plain, accessible language.

> **Disclaimer:** MediScan AI is a medical report understanding assistant, **not** a medical device or a replacement for a qualified healthcare professional.

## Clean Deployment Architecture

```
frontend/  (Next.js + TypeScript + Tailwind CSS) ──▶ Deploy on Vercel
        │  POST /api/v1/reports/upload (multipart/form-data)
        ▼
backend/   (Python + FastAPI + LiteParse + OCRia-nano) ──▶ Deploy on Render
```

## API Endpoints (`backend/`)
- `GET /api/v1/health` (and `/health`) — Service & OCR backend status
- `POST /api/v1/reports/upload` — Validates PDF/JPG/JPEG/PNG (MIME, extension, magic bytes, 10 MB limit), extracts text/tables via **LiteParse + OCRia-nano** (+ PyMuPDF/pdfplumber fallback), classifies report type, and returns structured JSON
- `POST /api/v1/extract` — Internal extraction endpoint protected by `X-Internal-API-Key`

## Local Development

### 1. Backend (`backend/`)
```powershell
cd C:\Users\ASUS\Desktop\mediscan-ai\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (`frontend/`)
```powershell
cd C:\Users\ASUS\Desktop\mediscan-ai\frontend
npm install
npm run dev
```

## Deployment
- **Render (Backend):** Connect `backend/` as a Python Web Service (see `backend/render.yaml` & `backend/Procfile`). Set `CORS_ORIGINS` to your Vercel URL.
- **Vercel (Frontend):** Connect `frontend/` as a Next.js project (see `frontend/vercel.json`). Set `NEXT_PUBLIC_API_URL` to your Render backend URL.

## Instant AI Doctor Setup & Environment Variables
1. **Doctor Images:** Place `gp.png`, `pediatrician.png`, and `dermatologist.png` inside `frontend/public/doctors/`.
2. **Backend (`backend/.env`):**
   - `DATABASE_URL` — Neon Postgres connection string (`postgresql://USER:PASSWORD@HOST/neondb?sslmode=require`)
   - `ENCRYPTION_KEY` — 32-byte URL-safe base64 Fernet key for encrypting stored messages & reports at rest
   - `GROQ_API_KEY` & `GROQ_STT_MODEL=whisper-large-v3-turbo` — Speech-to-Text
   - `GEMINI_API_KEY` & `GEMINI_MODEL=gemini-3.5-flash-lite` — Doctor Chat & Report JSON
   - `ELEVENLABS_API_KEY` & `ELEVENLABS_MODEL_ID=eleven_multilingual_v2` — Natural Voice TTS (`ELEVENLABS_VOICE_GP`, `ELEVENLABS_VOICE_PEDIATRICIAN`, `ELEVENLABS_VOICE_DERMATOLOGIST`)
   - `TURN_RATE_LIMIT_PER_MINUTE` — Per-patient rate limit for `/consult/{id}/turn` (default `20`)
3. **Frontend (`frontend/.env.local`):**
   - `NEXT_PUBLIC_API_URL=http://localhost:8000` (or your Render URL in production)
