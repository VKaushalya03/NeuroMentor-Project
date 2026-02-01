## NeuroMentor Backend — Setup & Run (Windows PowerShell)

This repository runs a small FastAPI service (`server.py`) that combines a rule-based exam engine with an optional Hugging Face model for error classification.

Prerequisites

- Windows Python installation (the included instructions use a local Windows Python with pip).
- Recommended: use the provided Windows venv (`.venv_win`) to avoid MSYS2 packaging restrictions.

Quick setup (PowerShell)

1. Create a Windows virtual environment (example uses a specific Windows Python if you have multiple Pythons):

```powershell
& 'C:\Users\vishw\AppData\Local\Python\bin\python.exe' -m venv .venv_win
```

2. Activate the venv and upgrade packaging tools:

```powershell
.\.venv_win\Scripts\Activate.ps1
python -m pip install --upgrade pip setuptools wheel
```

3. Install dependencies (the `requirements.txt` includes an extra index for the CPU-only PyTorch wheel):

```powershell
pip install -r requirements.txt
# or, if you prefer one command that honors the extra-index-url at install time:
pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt
```

Notes about PyTorch/CPU vs GPU

- The `requirements.txt` includes a CPU wheel for PyTorch (`torch==2.9.1+cpu`). If you want a GPU/CUDA build, remove the `--extra-index-url` line and follow the instructions at https://pytorch.org to install the correct wheel for your CUDA version (or use conda which often simplifies GPU installs).

MODEL PATH

- Edit the `MODEL_PATH` constant in `server.py` if your model is stored in a different location. The app will attempt to load a Hugging Face format model at startup if `transformers` and `torch` are available.

Run the server

```powershell
python -m uvicorn server:app --port 8080
# The server will run on http://127.0.0.1:8080
```

Quick test (POST to /predict)

```powershell
curl -X POST "http://127.0.0.1:8080/predict" -H "Content-Type: application/json" -d '{ "code": "int main(){ return 0; }", "user_id": "test" }'
```

Notes & troubleshooting

- The repo's `server.py` performs lazy imports for heavy ML packages so the server can run in a "rules-only" mode without `transformers` / `torch` installed. If you install the AI stack, the server will attempt to load `MODEL_PATH` at startup.
- If installation of `pydantic-core`, `watchfiles`, or other packages fails due to build requirements (Rust/maturin), prefer using the provided Windows Python + the CPU wheel index or use conda to get prebuilt binaries.

If you want, I can also add a `requirements-dev.txt` or an automated PowerShell script to create the venv and install everything.
