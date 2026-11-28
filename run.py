"""
EduVision 3D — One-Command VS Code Launcher (Python + React/Vite)

How to run in VS Code:
  1. Open this folder in VS Code.
  2. Open `run.py` and click the Run (▶) button, OR press F5, OR run `python run.py` in the terminal.
"""

from __future__ import annotations

import os
import shutil
import signal
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV_DIR = ROOT / ".venv"


def get_venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def has_module(py_exe: str, module_name: str) -> bool:
    try:
        res = subprocess.run(
            [py_exe, "-c", f"import {module_name}"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        return res.returncode == 0
    except Exception:
        return False


def pip_install(py_exe: str, packages: list[str]) -> bool:
    cmd = [
        py_exe,
        "-m",
        "pip",
        "install",
        "--timeout",
        "120",
        "--retries",
        "5",
        "--prefer-binary",
        *packages,
    ]
    try:
        subprocess.check_call(cmd)
        return True
    except subprocess.CalledProcessError:
        return False


def ensure_python_env() -> tuple[str, bool]:
    """
    Create .venv (if needed) and install Python dependencies with resilient timeouts.
    Returns (python_executable, use_fastapi).
    If PyPI times out, is offline, or lacks wheels for newer Python (e.g. 3.15),
    gracefully falls back to the built-in zero-dependency Python backend.
    """
    venv_py = get_venv_python()
    if not venv_py.exists():
        print("[EduVision] Creating Python virtual environment in .venv...")
        try:
            subprocess.check_call([sys.executable, "-m", "venv", str(VENV_DIR)])
        except subprocess.CalledProcessError:
            print("[EduVision] Could not create .venv; using current Python interpreter.")
            venv_py = Path(sys.executable)

    py_exe = str(venv_py if venv_py.exists() else sys.executable)

    has_fastapi = has_module(py_exe, "fastapi") and has_module(py_exe, "uvicorn")
    if not has_fastapi:
        print("[EduVision] Installing Python web server (FastAPI + Uvicorn)...")
        if pip_install(py_exe, ["fastapi>=0.115.0", "uvicorn>=0.32.0"]):
            has_fastapi = has_module(py_exe, "fastapi") and has_module(py_exe, "uvicorn")
        else:
            print(
                "[EduVision] FastAPI/Uvicorn could not be downloaded (network timeout or Python version wheel unavailable)."
            )

    if has_fastapi:
        missing_optional = []
        if not has_module(py_exe, "fitz"):
            missing_optional.append("pymupdf>=1.24.0")
        if not has_module(py_exe, "PIL"):
            missing_optional.append("pillow>=10.4.0")
        if not has_module(py_exe, "pytesseract"):
            missing_optional.append("pytesseract>=0.3.13")

        if missing_optional:
            print(f"[EduVision] Installing optional PDF/OCR tools ({', '.join(missing_optional)})...")
            if not pip_install(py_exe, missing_optional):
                print(
                    "[EduVision] Optional PDF/OCR packages skipped (network timeout or unsupported wheel); "
                    "using built-in pure-Python PDF extractor instead."
                )

    return py_exe, has_fastapi


def main() -> None:
    os.chdir(ROOT)
    py_exe, use_fastapi = ensure_python_env()
    npm_cmd = (shutil.which("npm.cmd") if os.name == "nt" else None) or shutil.which("npm")
    has_dist = (ROOT / "dist" / "index.html").exists()

    processes: list[subprocess.Popen[bytes]] = []

    def cleanup(*_args: object) -> None:
        print("\n[EduVision] Stopping servers...")
        for proc in processes:
            if proc.poll() is None:
                proc.terminate()
        sys.exit(0)

    signal.signal(signal.SIGINT, cleanup)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, cleanup)

    def build_backend_cmd(serve_dist: bool) -> tuple[list[str], dict[str, str]]:
        env = os.environ.copy()
        env["EDUVISION_SERVE_DIST"] = "1" if serve_dist else "0"
        env["PYTHONUNBUFFERED"] = "1"
        if use_fastapi:
            return (
                [py_exe, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload"],
                env,
            )
        return ([py_exe, "-m", "backend.stdlib_server"], env)

    if npm_cmd:
        if not (ROOT / "node_modules").exists():
            print("[EduVision] Installing frontend packages (npm install)...")
            subprocess.check_call([npm_cmd, "install"], cwd=str(ROOT))

        backend_cmd, backend_env = build_backend_cmd(serve_dist=False)
        mode_label = "FastAPI" if use_fastapi else "built-in zero-dependency Python"
        print(f"[EduVision] Starting {mode_label} backend on http://127.0.0.1:8000 ...")
        backend_proc = subprocess.Popen(backend_cmd, cwd=str(ROOT), env=backend_env)
        processes.append(backend_proc)

        frontend_env = os.environ.copy()
        frontend_env["VITE_PYTHON_API"] = "true"
        print("[EduVision] Starting React + Vite frontend on http://localhost:5173 ...")
        frontend_proc = subprocess.Popen(
            [npm_cmd, "run", "dev:frontend"],
            cwd=str(ROOT),
            env=frontend_env,
        )
        processes.append(frontend_proc)

        time.sleep(2.5)
        try:
            webbrowser.open("http://localhost:5173")
        except Exception:
            pass

        print("\nEduVision 3D is running!")
        print("  Frontend:   http://localhost:5173")
        print("  Python API: http://127.0.0.1:8000/api/health")
        print("Press Ctrl+C to stop.\n")

        try:
            while True:
                if backend_proc.poll() is not None or frontend_proc.poll() is not None:
                    break
                time.sleep(1)
        except KeyboardInterrupt:
            cleanup()
    elif has_dist:
        backend_cmd, backend_env = build_backend_cmd(serve_dist=True)
        print("[EduVision] Starting Python server (serving built frontend) on http://localhost:8000 ...")
        backend_proc = subprocess.Popen(backend_cmd, cwd=str(ROOT), env=backend_env)
        processes.append(backend_proc)
        time.sleep(2.0)
        try:
            webbrowser.open("http://localhost:8000")
        except Exception:
            pass
        backend_proc.wait()
    else:
        print("Error: Node.js/npm is required to run or build the frontend (or prebuild dist/ first).")
        sys.exit(1)


if __name__ == "__main__":
    main()
