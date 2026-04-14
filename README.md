# LabelForge

**AI-native data labeling platform — upload data, let AI label the easy stuff, humans handle the hard stuff, AI checks the humans.**

LabelForge reduces annotation costs by 90% while automatically catching bad annotators. It combines LLM pre-labeling, human-in-the-loop verification, LLM-as-judge quality scoring, and smart task routing into a single full-stack platform.

Built with React/TypeScript, FastAPI, MongoDB, and OpenAI — the same stack and problem space as modern data labeling infrastructure at companies like Scale AI.

---

## How It Works

```
Upload CSV/JSON dataset
        │
        ▼
┌─────────────────────────────┐
│     LLM Pre-Labeling        │  ← gpt-4o-mini classifies every item
│  confidence + auto-approve  │     with calibrated confidence scores
└──────────┬──────────────────┘
           │
     ┌─────┴──────┐
     │             │
  ≥ 90%        < 90%
confidence    confidence
     │             │
     ▼             ▼
 Auto-Approved   Human Review Queue
  (skip human)        │
                      ▼
              ┌───────────────┐
              │ Smart Routing │  ← easy items → new annotators
              │  by difficulty │     hard items → expert annotators
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │  Annotation   │  ← clean UI with AI hints,
              │   Interface   │     timer, progress tracking
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │ LLM-as-Judge  │  ← second LLM evaluates each
              │   + Scoring   │     human annotation independently
              └───────┬───────┘
                      │
                      ▼
              ┌───────────────┐
              │   Analytics   │  ← accuracy, throughput, cost
              │   Dashboard   │     savings, annotator leaderboard
              └───────────────┘
```

---

## Demo: Tested on AG News Dataset

LabelForge was tested end-to-end on the [AG News benchmark dataset](https://huggingface.co/datasets/fancyzhx/ag_news) — 75 real news articles classified into 4 categories (World, Sports, Business, Sci/Tech).

**Results:**
- **58 of 75 items auto-approved** by LLM (77% automation rate)
- **17 items** routed to human annotators for review
- **88.4% average AI confidence** across all predictions
- **76.5% human accuracy** as scored by LLM-as-judge (on genuinely ambiguous news articles)
- **~90% cost reduction** vs fully manual annotation

<!-- Add your screenshots here -->
<!-- ![Dashboard](screenshots/dashboard.png) -->
<!-- ![Annotation Interface](screenshots/annotate.png) -->
<!-- ![Quality Metrics](screenshots/quality.png) -->

---

## Features

### LLM Pre-Labeling
Upload a CSV/JSON dataset and LabelForge classifies every item using gpt-4o-mini with calibrated confidence scores. Items above your confidence threshold (default 90%) are auto-approved — no human needed. The rest are queued for review with difficulty tags (easy/medium/hard) based on model confidence.

<img width="1145" height="1052" alt="Screenshot 2026-04-13 210954" src="https://github.com/user-attachments/assets/95b6e604-6336-4336-b718-422480c59ba0" />

<img width="1237" height="1204" alt="Screenshot 2026-04-13 211228" src="https://github.com/user-attachments/assets/29912c06-2f95-43f9-bcb8-92d7494669a4" />


### Smart Task Routing
Not all annotators are equal. LabelForge tracks annotator performance and routes tasks accordingly:
- **New annotators** (< 20 labels) get easy, high-confidence items as onboarding
- **Standard annotators** get medium-difficulty items
- **Expert annotators** get the hardest, lowest-confidence items where their skill matters most

Annotators are automatically promoted from new → standard → expert based on accuracy and volume.

<img width="623" height="567" alt="Screenshot 2026-04-13 211308" src="https://github.com/user-attachments/assets/7af6dcde-0fb7-44a7-b1c6-e41a8c301c2e" />


### Annotation Interface
Clean, focused labeling UI. One task at a time with the text prominently displayed, subtle AI suggestion as a hint (not the answer), label buttons, a running timer, and a progress counter. Auto-advances to the next task on submit.

<img width="1183" height="510" alt="Screenshot 2026-04-13 211358" src="https://github.com/user-attachments/assets/3ebd4857-63fa-49a8-beb7-d7f739bcd73b" />

<img width="1197" height="481" alt="Screenshot 2026-04-13 211800" src="https://github.com/user-attachments/assets/a6211fee-bfe0-4393-9251-78af5d1d7b5a" />


### Quality Engine
After humans label items, a second LLM call (LLM-as-judge) independently evaluates each annotation as correct, incorrect, or ambiguous. The system computes:
- Per-annotator accuracy (vs ground truth + vs judge)
- Inter-annotator agreement rate
- Anomaly detection — flags annotators with accuracy below 70% or suspiciously fast labeling speed (< 2 seconds/item)
  
<img width="1206" height="547" alt="Screenshot 2026-04-13 211854" src="https://github.com/user-attachments/assets/63a5c699-374e-4e74-bfd0-a79e5eeccb6f" />

### Analytics Dashboard
Real-time project analytics: progress breakdown (auto-approved vs human-labeled vs pending), difficulty distribution, cost comparison (AI-assisted vs manual-only), and an annotator leaderboard ranked by accuracy with flagged bad actors highlighted.

<img width="1177" height="641" alt="Screenshot 2026-04-13 211937" src="https://github.com/user-attachments/assets/6b754594-109a-40ec-8a72-1e0f871085f2" />


---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts, TanStack Query |
| Backend | Python 3.11+, FastAPI, Motor (async MongoDB driver), Pydantic v2 |
| Database | MongoDB |
| AI | OpenAI API (gpt-4o-mini for pre-labeling + judging) |
| DevOps | Docker, docker-compose |

---

## Run Locally

### Prerequisites
- Python 3.11+
- Node.js 18+
- Docker (for MongoDB)
- OpenAI API key

### Setup

```bash
# Clone the repo
git clone https://github.com/LalithSaieChennam/labelforge.git
cd labelforge

# Start MongoDB
docker compose up mongodb -d

# Backend
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Add your OPENAI_API_KEY
uvicorn app.main:app --port 8001 --reload

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) — demo data with 200 items and 4 annotators seeds automatically on first run.

### Test with Real Data

```bash
# Download 75 items from the AG News benchmark dataset
pip install datasets
python -c "
from datasets import load_dataset
import csv
ds = load_dataset('ag_news', split='test')
label_map = {0: 'World', 1: 'Sports', 2: 'Business', 3: 'Sci/Tech'}
with open('ag_news_test.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.writer(f)
    writer.writerow(['text', 'ground_truth'])
    for i, row in enumerate(ds):
        if i >= 75: break
        writer.writerow([row['text'], label_map[row['label']]])
print('Saved 75 rows to ag_news_test.csv')
"
```

Then create a new project in the UI, upload `ag_news_test.csv` with labels `World, Sports, Business, Sci/Tech`, and run the full flow: Pre-label → Annotate → Quality Check → Dashboard.

---

## Project Structure

```
labelforge/
├── frontend/                    # React + TypeScript + Vite
│   └── src/
│       ├── components/          # Layout, Toast, shared UI
│       ├── pages/               # ProjectsList, ProjectDetail, AnnotatePage,
│       │                        #   Dashboard, AnnotatorProfile, AnnotatorsList,
│       │                        #   CreateProject
│       ├── hooks/               # React Query hooks for all API calls
│       ├── api/                 # Axios client
│       └── types/               # TypeScript interfaces
├── backend/
│   └── app/
│       ├── routers/             # projects, items, annotators, quality, analytics
│       ├── services/            # prelabel, routing, quality, analytics
│       ├── models/              # Pydantic schemas
│       ├── database.py          # Motor async MongoDB connection
│       ├── seed.py              # Demo data: 200 items, 4 annotators, mock labels
│       └── main.py              # FastAPI entry point
├── docker-compose.yml           # MongoDB for local dev
└── README.md
```

---

## Seed Data

On first startup, LabelForge creates a demo project ("Customer Support Ticket Classification") with:
- **200 realistic support tickets** across 5 categories: billing, technical, account, shipping, general
- **146 auto-approved** by mock LLM predictions, **54 human-labeled**
- **4 annotators** with distinct performance profiles:

| Annotator | Accuracy | Avg Time | Tier | Status |
|-----------|----------|----------|------|--------|
| Sarah Chen | 91% | 3.5s | Standard | Clean |
| Marcus Johnson | 80% | 5.3s | Standard | Clean |
| Priya Patel | 77% | 6.3s | New | Clean |
| Jake Wilson | 53% | 0.9s | New | **Flagged** (low accuracy + too fast) |

The dashboard tells the story immediately — clear skill gradient, one bad actor automatically caught, 90% cost savings.


---


## License

MIT
