const messagesEl = document.querySelector('#messages');
const form = document.querySelector('#chatForm');
const questionEl = document.querySelector('#question');
const sendBtn = document.querySelector('#send');
const threadLabel = document.querySelector('#threadLabel');
const newChatBtn = document.querySelector('#newChat');

const THREAD_KEY = 'twelve-factor-thread-id';
let threadId = localStorage.getItem(THREAD_KEY) || '';
let busy = false;

const refreshThreadLabel = () => {
  threadLabel.textContent = threadId ? `thread ${threadId.slice(0, 8)}…` : 'новый чат';
};

const appendBubble = (role, text = '') => {
  const bubble = document.createElement('div');
  bubble.className = `bubble ${role}`;
  bubble.textContent = text;
  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return bubble;
};

const showDotLoader = (bubble) => {
  bubble.classList.add('loading');
  bubble.replaceChildren();
  const loader = document.createElement('div');
  loader.className = 'dot-loader';
  loader.setAttribute('aria-label', 'Печатает');
  loader.innerHTML = '<span></span><span></span><span></span>';
  bubble.appendChild(loader);
};

const clearLoader = (bubble) => {
  if (!bubble.classList.contains('loading')) return;
  bubble.classList.remove('loading');
  bubble.replaceChildren();
};

const setBusy = (value) => {
  busy = value;
  sendBtn.disabled = value;
  questionEl.disabled = value;
};

const resetChat = async () => {
  if (threadId) {
    try {
      await fetch(`/rag/threads/${encodeURIComponent(threadId)}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore network errors on reset
    }
  }
  threadId = '';
  localStorage.removeItem(THREAD_KEY);
  messagesEl.replaceChildren();
  refreshThreadLabel();
  appendBubble(
    'bot',
    'Привет! Я ассистент по Twelve-Factor. Могу объяснить факторы и отвечать с учётом истории этого чата.',
  );
};

const readSse = async (response, handlers) => {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const lines = part.split('\n');
      let event = 'message';
      let data = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      if (!data) continue;
      handlers[event]?.(JSON.parse(data));
    }
  }
};

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;

  const question = questionEl.value.trim();
  if (!question) return;

  appendBubble('user', question);
  questionEl.value = '';
  const botBubble = appendBubble('bot', '');
  showDotLoader(botBubble);
  setBusy(true);

  try {
    const response = await fetch('/rag/chat/stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        question,
        ...(threadId ? { threadId } : {}),
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(errText || `HTTP ${response.status}`);
    }

    await readSse(response, {
      meta: (payload) => {
        threadId = payload.threadId;
        localStorage.setItem(THREAD_KEY, threadId);
        refreshThreadLabel();
      },
      token: (payload) => {
        clearLoader(botBubble);
        botBubble.textContent += payload.text;
        messagesEl.scrollTop = messagesEl.scrollHeight;
      },
      done: (payload) => {
        clearLoader(botBubble);
        if (!botBubble.textContent && payload.answer) {
          botBubble.textContent = payload.answer;
        }
      },
      error: (payload) => {
        clearLoader(botBubble);
        botBubble.classList.add('error');
        botBubble.textContent = payload.message || 'Ошибка стрима';
      },
    });

    clearLoader(botBubble);
    if (!botBubble.textContent) {
      botBubble.textContent = 'Пустой ответ.';
    }
  } catch (error) {
    clearLoader(botBubble);
    botBubble.classList.add('error');
    botBubble.textContent =
      error instanceof Error ? error.message : 'Не удалось получить ответ';
  } finally {
    setBusy(false);
    questionEl.focus();
  }
});

newChatBtn.addEventListener('click', () => {
  void resetChat();
});

questionEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

refreshThreadLabel();
appendBubble(
  'bot',
  'Привет! Я ассистент по Twelve-Factor. Могу объяснить факторы и отвечать с учётом истории этого чата.',
);
