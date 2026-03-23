# qwen-frontdesk-ai

A full-stack Qwen-powered job application copilot for Chinese office workers who do not know how to write prompts.

Instead of a generic chat wrapper, this version focuses on one workflow:

- paste a JD
- paste your current resume
- generate a tailored resume rewrite
- get JD match analysis
- prepare interview answers in the same workspace

## What changed

The project now behaves like a lightweight multi-entity product instead of a one-shot AI workbench:

- persistent `profile + applications + chat history` workspace
- ChatGPT-like layout with a structured job application flow
- backend `copilot` API for profile, applications, and AI generation
- saved outputs for `JD match`, `tailored resume`, and `interview pack`
- local JSON persistence that can be swapped for PostgreSQL/Prisma later

## Stack

- Frontend: React + Vite + TypeScript + Tailwind + Zustand
- Backend: Node.js + Express + TypeScript
- Model: Qwen via OpenAI-compatible API
- Streaming: SSE
- Persistence for this version: local JSON file at `backend/data/workspace.json`

## Project structure

```text
qwen-frontdesk-ai/
├─ backend/
│  ├─ data/
│  ├─ src/
│  │  ├─ routes/
│  │  │  ├─ ai.ts
│  │  │  └─ copilot.ts
│  │  ├─ services/
│  │  │  ├─ qwenClient.ts
│  │  │  └─ workspaceStore.ts
│  │  ├─ types/
│  │  │  ├─ ai.ts
│  │  │  └─ copilot.ts
│  │  └─ index.ts
│  └─ .env.example
├─ frontend/
│  └─ src/
│     ├─ components/
│     │  └─ ChatPanel.tsx
│     ├─ lib/
│     │  └─ sse.ts
│     ├─ store/
│     │  └─ useWorkbenchStore.ts
│     └─ App.tsx
└─ OFFICE-HOURS-DESIGN.md
```

## Quick start

```bash
npm install
cp backend/.env.example backend/.env
npm run dev
```

Fill `backend/.env`:

```env
QWEN_API_KEY=your_qwen_api_key_here
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_MODEL=qwen-plus
PORT=3002
FRONTEND_ORIGIN=http://localhost:5173
```

Then open:

- Frontend: `http://localhost:5173`
- Backend health: `http://localhost:3002/health`

## API

### Existing endpoints

- `POST /api/chat`
- `POST /api/code/explain`

### New copilot endpoints

- `GET /api/copilot/bootstrap`
- `PUT /api/copilot/profile`
- `POST /api/copilot/applications`
- `PATCH /api/copilot/applications/:applicationId`
- `POST /api/copilot/applications/:applicationId/generate`

## Why local JSON instead of a real DB

This repo did not yet include a database driver or ORM. To keep the first version runnable in one pass, the new architecture uses a persistence layer backed by JSON files.

That gives you:

- real product objects now
- a stable API shape now
- an easy upgrade path later

The intended next backend upgrade is:

1. replace `workspaceStore.ts` with Prisma repositories
2. migrate `profile`, `applications`, and `messages` into PostgreSQL
3. add auth and per-user data isolation

## Build verification

- `npm run build -w backend`
- `npm run build -w frontend`

## Next good steps

1. Replace JSON persistence with PostgreSQL + Prisma.
2. Add auth for true multi-user separation.
3. Add resume upload and export.
4. Track application outcomes like `applied`, `reply`, `interview`, `offer`.
