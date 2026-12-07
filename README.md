# RAG-nest

Обучающий проект: **RAG на NestJS + Chroma + Gemini** с ReAct-агентом, in-memory сессиями и SSE-чатом.

Цель — разобрать на практике пайплайн retrieval-augmented generation: банк данных → чанки → embeddings → векторный поиск → tool-calling → ответ LLM в рамках диалога.

## Цели проекта

- Понять, как устроен RAG end-to-end на основе NestJS
- Научиться индексировать markdown-банк данных в Chroma (`DefaultEmbeddingFunction`)
- Собрать ReAct-цикл: модель сама вызывает `search_twelve_factor`, когда нужны факты
- Добавить session memory по `threadId` и стриминг ответа (SSE)
- Сделать простой UI чата через `@nestjs/serve-static`

Проект учебный: не production-ready (история in-memory, без auth/SSO, без персистентного store).

## Стек

- NestJS 12 (ESM) + `@nestjs/ai` + `@ai-sdk/google` (Gemini)
- ChromaDB (Docker) + `@chroma-core/default-embed`
- Zod / ConfigModule
- Static chat UI + SSE

## Источник данных / Attribution

Банк данных для embeddings — [The Twelve-Factor App](https://github.com/heroku/12factor) (`content/en` и `content/ru`), локально в `data/12factor/`.

**Copyright (c) 2012 Adam Wiggins.** Распространяется по лицензии **MIT**.  
Полный текст лицензии: [`data/12factor/LICENSE`](data/12factor/LICENSE). Сводка third-party: [`NOTICE`](NOTICE).

## Roadmap запуска

### 1. Зависимости

```bash
yarn install
# или
npm install
```

### 2. Переменные окружения

Скопируй `.env.example` → `.env` в корне проекта и заполни:

```env
PORT=3000
CHROMA_HOST=localhost
CHROMA_PORT=8000

CHAT_MODEL_API_KEY=your_gemini_key
CHAT_MODEL=gemini-2.0-flash
CHAT_MODEL_PROVIDER=google_genai
# GEMINI_API_KEY=...   # fallback, если нет CHAT_MODEL_API_KEY
```

Ключ: [Google AI Studio](https://aistudio.google.com/apikey).

### 3. Chroma

```bash
docker compose up -d
```

Admin UI: http://localhost:8001  
В Setup connection string: `http://server:8000` (не `localhost` из контейнера admin).

### 4. Индексация банка данных

```bash
yarn embed
# или
npm run embed
# или после старта API:
# POST http://localhost:3000/rag/ingest
```

### 5. Запуск приложения

```bash
yarn start:dev
# или
npm run start:dev
```

- Chat UI: http://localhost:3000/chat/
- Health: http://localhost:3000/health

### 6. API (кратко)

| Method | Path | Описание |
| --- | --- | --- |
| `POST` | `/rag/ingest` | Переиндексация EN+RU банка данных |
| `POST` | `/rag/ask` | ReAct Q&A, JSON (`threadId` опционален) |
| `POST` | `/rag/chat/stream` | То же со SSE (`meta` → `token*` → `done`) |
| `DELETE` | `/rag/threads/:threadId` | Очистить сессию |

Пример:

```bash
curl -s -X POST http://localhost:3000/rag/ask \
  -H 'content-type: application/json' \
  -d '{"question":"Что такое config?"}'
```

Follow-up в той же сессии — передай `threadId` из ответа.

## Архитектура (кратко)

```text
MD data bank → chunk + stem → Chroma
                ↑
User → /rag/ask|stream → Gemini ReAct → tool search_twelve_factor
                ↓
         in-memory thread history
```

## Ссылки

- Данные: [github.com/heroku/12factor](https://github.com/heroku/12factor)
- NestJS Docs: [docs.nestjs.com](https://docs.nestjs.com) · [github.com/nestjs/docs.nestjs.com](https://github.com/nestjs/docs.nestjs.com)
- Репозиторий: [github.com/yasinskydew/RAG-nest](https://github.com/yasinskydew/RAG-nest)
- Автор: [LinkedIn — Vladimir Yasinsky](https://www.linkedin.com/in/vladimir-yasinsky-810771173)

## License

- Код этого репозитория: учебный / demo-проект.
- Банк данных 12factor: **MIT**, Copyright (c) 2012 Adam Wiggins — см. [`data/12factor/LICENSE`](data/12factor/LICENSE) и [`NOTICE`](NOTICE).
