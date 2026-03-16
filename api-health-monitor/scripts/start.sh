#!/usr/bin/env bash
# start.sh — One-command startup for local development

set -e

echo ""
echo "  ╔══════════════════════════════════════════╗"
echo "  ║   AI-Powered API Health Monitor          ║"
echo "  ║   by Paryul Jain                         ║"
echo "  ╚══════════════════════════════════════════╝"
echo ""

# ── Backend ─────────────────────────────────────────────
echo "→ Setting up Python backend..."
cd backend

if [ ! -d ".venv" ]; then
  python3 -m venv .venv
  echo "  Created virtual environment"
fi

source .venv/bin/activate
pip install -q -r requirements.txt
echo "  ✅ Backend dependencies installed"

echo "→ Running tests..."
pytest tests/ -q --tb=short
echo "  ✅ Tests passed"

echo "→ Starting FastAPI server on http://localhost:8000"
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

cd ..

# ── Frontend ─────────────────────────────────────────────
echo "→ Setting up React frontend..."
cd frontend

if [ ! -d "node_modules" ]; then
  npm install --silent
  echo "  ✅ Frontend dependencies installed"
fi

echo "→ Starting React dev server on http://localhost:3000"
npm run dev &
FRONTEND_PID=$!

cd ..

echo ""
echo "  ✅ Both servers running:"
echo "     Backend  → http://localhost:8000"
echo "     Frontend → http://localhost:3000"
echo "     API Docs → http://localhost:8000/docs"
echo ""
echo "  Press Ctrl+C to stop both servers."
echo ""

# Wait and clean up on exit
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo '  Servers stopped.'" EXIT
wait
