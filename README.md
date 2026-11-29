# EduVision 3D — Offline Multilingual 3D STEM Learning Platform

**Tagline:** Learn Visually. Understand Easily. Anywhere.

EduVision 3D runs **100% locally** with a **Python FastAPI + PyMuPDF + SQLite** backend and **React + Three.js** frontend—**no external AI API keys required**.

---

## Easiest Way to Run in VS Code (Using Python)

### Option 1: One-Click in VS Code
1. Open this project folder in **VS Code**.
2. Open `run.py` and click the **Run Python File (`▶`)** button in the top-right corner — **or press `F5`** (`Run EduVision 3D (Python + Frontend)`).
3. `run.py` automatically:
   - Creates `.venv` and installs Python dependencies (`FastAPI`, `Uvicorn`, `PyMuPDF`, `Pillow`, `pytesseract`)
   - Installs frontend packages (`npm install`) if needed
   - Starts the Python backend (`http://127.0.0.1:8000`) and React frontend (`http://localhost:5173`) and opens your browser!

### Option 2: VS Code Integrated Terminal
```bash
python run.py
# Or on macOS/Linux:
python3 run.py
```

Or double-click / run:
- **Windows:** `run_vscode.bat`
- **macOS / Linux:** `bash run_vscode.sh`

*(Optional for scanned image OCR: install [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) on your computer if you want full OCR on scanned bitmap pages; the app still runs cleanly without it.)*

---

## Project Structure
- `backend/main.py` — Python FastAPI server (PyMuPDF PDF extraction, Pillow/Tesseract OCR, SQLite `backend/eduvision.db`, local STEM analysis, translations, quizzes, and Q&A)
- `backend/stem_data.py` — Local STEM curriculum knowledge base, 3D model matcher, and 7-language glossary
- `src/` — React, TypeScript, Tailwind CSS, Three.js 3D Learning Studio, and IndexedDB offline PWA
- `run.py` & `.vscode/` — Preconfigured VS Code launcher and debugger

---

## Features Implemented
- **12 Complete Pages:** Landing Page, Student Dashboard, PDF Upload, Image & Diagram Lab, Document Analysis, 3D Learning Studio, Regional Languages, Voice Tutor, Quizzes, Offline Library, Student Profile, and Settings.
- **Interactive 3D Studio (10 Models):** Human Heart, Human Brain, Human Skeleton, Solar System, Plant Cell, Animal Cell, DNA Double Helix, Water Molecule (H₂O), DC Electric Motor, and Earth Interior Structure.
- **Regional Languages & Voice:** English, Kannada, Hindi, Tamil, Telugu, Malayalam, and Marathi with offline caching and browser speech synthesis.
- **Offline-First Storage:** Local SQLite (`backend/eduvision.db`) + browser `IndexedDB` + PWA Service Worker.


extract the that file eduvision-3D.zip in vs code or antigravity

