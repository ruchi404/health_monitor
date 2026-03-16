# 🔬 AI-Powered API Health Monitor

> Real-time API monitoring with **Isolation Forest** machine learning anomaly detection, WebSocket live streaming, and a full-stack React dashboard.

![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.5-F7931E?style=flat-square&logo=scikit-learn&logoColor=white)
![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

---

## 📌 Overview

Most API monitoring tools alert you **after** something breaks. This system uses a trained **Isolation Forest** model to learn what "normal" looks like for each endpoint — and flags anomalies **before** they impact users.

Key capabilities:
- **ML-based anomaly detection** — per-endpoint Isolation Forest model trained on rolling time-series telemetry
- **Real-time WebSocket streaming** — live metric updates pushed to the dashboard without polling
- **Async FastAPI backend** — non-blocking endpoint probing, SQLAlchemy async ORM
- **React dashboard** — response time sparklines, anomaly scatter plots, alert management
- **CI/CD pipeline** — GitHub Actions runs tests, linting, and Docker builds on every push
- **Docker Compose** — one command spins up the full stack

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        React Frontend                       │
│  Dashboard · Endpoints · Alerts · Analytics (Recharts)      │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP REST + WebSocket
┌────────────────────────▼────────────────────────────────────┐
│                    FastAPI Backend                           │
│                                                             │
│  ┌─────────────────┐   ┌──────────────────────────────┐    │
│  │  Monitor Service │   │   WebSocket Manager           │    │
│  │  (async probing) │──▶│   (broadcast to all clients) │    │
│  └────────┬────────┘   └──────────────────────────────┘    │
│           │                                                  │
│  ┌────────▼────────────────────────────────────────────┐    │
│  │              ML Anomaly Detector                     │    │
│  │  • Rolling window (50 samples) per endpoint         │    │
│  │  • Isolation Forest (scikit-learn)                  │    │
│  │  • Features: response_time, error_rate, rt_zscore   │    │
│  │  • Retrains every 10 new samples                    │    │
│  └────────┬────────────────────────────────────────────┘    │
│           │                                                  │
│  ┌────────▼────────┐                                         │
│  │  SQLite / MySQL  │  (async SQLAlchemy + aiosqlite)        │
│  │  MetricRecord    │                                         │
│  │  Alert           │                                         │
│  │  MonitoredEndpt  │                                         │
│  └─────────────────┘                                         │
└─────────────────────────────────────────────────────────────┘
```

---

## ⚙️ Tech Stack

| Layer | Technology |
|---|---|
| Backend API | Python 3.11, FastAPI, Uvicorn |
| ML / AI | scikit-learn (Isolation Forest), NumPy, Pandas |
| Database | SQLite (dev) / PostgreSQL (prod), SQLAlchemy async |
| Real-time | WebSockets (native FastAPI) |
| Frontend | React 18, Vite, Recharts, Tailwind CSS |
| DevOps | Docker, Docker Compose, GitHub Actions CI/CD |
| Testing | Pytest, pytest-asyncio |

---

## 🧠 How the ML Works

Each monitored endpoint gets its own **Isolation Forest** model. The detector:

1. **Collects** a rolling window of the last 50 metric samples
2. **Extracts 4 features** per sample:
   - `response_time_ms` — raw latency
   - `is_success` — binary (1/0)
   - `rolling_error_rate` — error % of last 10 requests
   - `rt_zscore` — how far this response time deviates from the endpoint's mean
3. **Trains** (or retrains) an Isolation Forest on the window once 20+ samples exist, refreshing every 10 new points
4. **Predicts** on each new request — scores closer to -1 indicate anomalies
5. **Normalizes** the raw Isolation Forest score to a 0–1 range for display
6. **Identifies contributing factors** (high latency spike, elevated error rate, etc.)

> Isolation Forest is ideal here because it's unsupervised, handles high-dimensional time-series well, and doesn't require labeled anomaly data.

---

## 🚀 Getting Started

### Option 1 — Docker Compose (Recommended)

```bash
git clone https://github.com/jainparyul21/api-health-monitor.git
cd api-health-monitor
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Interactive Docs: http://localhost:8000/docs

---

### Option 2 — Local Development

**Prerequisites:** Python 3.11+, Node.js 20+

```bash
git clone https://github.com/jainparyul21/api-health-monitor.git
cd api-health-monitor
chmod +x scripts/start.sh
./scripts/start.sh
```

This script will:
- Create a Python venv and install backend deps
- Run the test suite
- Start the FastAPI server on port 8000
- Install frontend deps and start Vite dev server on port 3000

---

### Manual Setup

**Backend:**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev
```

---

## 🧪 Running Tests

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

The test suite covers:
- Heuristic detection before model training
- Anomaly detection on response time spikes
- No false positives on normal traffic
- Anomaly score always in [0, 1]
- Separate model isolation per endpoint
- Model retraining stats

---

## 📡 API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/dashboard/overview` | Full dashboard summary |
| `GET` | `/api/v1/endpoints/` | List all monitored endpoints |
| `POST` | `/api/v1/endpoints/` | Add a new endpoint |
| `PATCH` | `/api/v1/endpoints/{id}` | Update / toggle endpoint |
| `DELETE` | `/api/v1/endpoints/{id}` | Remove endpoint |
| `GET` | `/api/v1/metrics/` | Raw metric records |
| `GET` | `/api/v1/metrics/summary` | Aggregated stats per endpoint |
| `GET` | `/api/v1/metrics/anomalies` | Anomaly-only records |
| `GET` | `/api/v1/alerts/` | Alert list (filterable) |
| `PATCH` | `/api/v1/alerts/{id}/resolve` | Resolve one alert |
| `PATCH` | `/api/v1/alerts/resolve-all` | Resolve all alerts |
| `WS` | `/ws/metrics` | Real-time metric stream |

Full interactive docs at `/docs` (Swagger UI).

---

## 📁 Project Structure

```
api-health-monitor/
├── backend/
│   ├── app/
│   │   ├── api/routes/          # FastAPI route handlers
│   │   │   ├── metrics.py
│   │   │   ├── alerts.py
│   │   │   ├── endpoints.py
│   │   │   └── dashboard.py
│   │   ├── core/
│   │   │   ├── config.py        # Pydantic settings
│   │   │   └── database.py      # Async SQLAlchemy engine
│   │   ├── ml/
│   │   │   └── anomaly_detector.py  # Isolation Forest engine
│   │   ├── models/
│   │   │   └── models.py        # SQLAlchemy ORM models
│   │   ├── services/
│   │   │   ├── monitor_service.py   # Background probing loop
│   │   │   ├── websocket_manager.py # WS broadcast
│   │   │   └── seed_service.py      # Demo data seeder
│   │   └── main.py              # App entry point + lifespan
│   ├── tests/
│   │   └── test_anomaly_detector.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── Layout.jsx       # Sidebar + nav + live feed
│   │   ├── hooks/
│   │   │   └── useWebSocket.js  # WS hook with auto-reconnect
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx    # Overview + sparkline
│   │   │   ├── Endpoints.jsx    # CRUD management
│   │   │   ├── Alerts.jsx       # Alert feed + resolve
│   │   │   └── Analytics.jsx    # Charts + ML stats
│   │   └── utils/
│   │       └── api.js           # Axios API client
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── Dockerfile
├── .github/
│   └── workflows/
│       └── ci.yml               # CI/CD pipeline
├── docker-compose.yml
├── scripts/
│   └── start.sh
└── README.md
```

---

## 🔧 Configuration

Create `backend/.env` to override defaults:

```env
DATABASE_URL=sqlite+aiosqlite:///./health_monitor.db
MONITOR_INTERVAL_SECONDS=15
ANOMALY_WINDOW_SIZE=50
ANOMALY_CONTAMINATION=0.1
RESPONSE_TIME_WARNING_MS=1000
RESPONSE_TIME_CRITICAL_MS=3000
ERROR_RATE_WARNING=0.05
ERROR_RATE_CRITICAL=0.15
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

---

## 🤝 Author

**Paryul Jain**
Full-Stack Developer · B.Tech CSE 2026 · Oriental Group of Institutes, Bhopal

- 📧 jainparyul21@gmail.com
- 📞 +91 7489673591
- 🔗 [LinkedIn](https://www.linkedin.com/in/paryul-jain-05533426b/)
- 🐙 [GitHub](https://github.com/jainparyul21)

---

## 📄 License

MIT License — free to use, modify, and distribute.
