# AIDEN — Your Personal AI Assistant

AIDEN is a browser-based AI chatbot. It runs entirely in the browser with no backend. It can use Google Gemini first, then fall back to Groq and OpenRouter when needed.

## Features

- Multi-provider chat with Gemini, Groq and OpenRouter.
- Automatic fallback for temporary outages, rate limits, quota limits, network errors, empty responses and malformed streams.
- Authentication and invalid-request errors are reported clearly and do not silently fall back.
- Conversation history with new chat, rename, delete, clear all, search and date grouping.
- Streaming responses, Markdown, code highlighting, copy, regenerate, stop and edit/resend.
- Welcome screen with suggested prompts.
- Settings for provider keys, models, default provider, fallback, themes, system prompt, verbosity, temperature and streaming.
- Connection tests for each provider.
- Import and export conversations as JSON.
- Light, dark and system themes.
- Responsive layout for desktop, tablet and mobile.

## Technology stack

- React 19
- Vite 8
- JavaScript (ES modules)
- CSS3
- Google Gemini API
- Groq API
- OpenRouter API
- Browser LocalStorage

No Node backend, database or server-side application code is used.

## Project structure

```text
src/
  components/      UI components
  context/         Chat state and persistence
  hooks/           Browser helpers
  services/        Provider clients and fallback manager
  styles/          Application styles
  test/            Vitest tests
  utils/           Storage, formatting and helpers
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Optional: copy `.env.example` to `.env` and add API keys:

```bash
cp .env.example .env
```

Vite only reads variables that start with `VITE_`. Use `VITE_GEMINI_API_KEY`, `VITE_GROQ_API_KEY` and `VITE_OPENROUTER_API_KEY`. Restart the dev server after editing `.env`.

3. Start the development server:

```bash
npm run dev
```

4. Open the local URL shown by Vite, usually `http://127.0.0.1:5173`.

5. Open Settings and add one or more API keys. Keys from `.env` are used automatically when the matching Settings field is empty.

Provider documentation:

- Gemini: https://aistudio.google.com/api-keys
- Groq: https://console.groq.com/keys
- OpenRouter: https://openrouter.ai/keys

Default models:

- Gemini: `gemini-helium`
- Groq: `openai/gpt-oss-120b`
- OpenRouter: `~openai/gpt-sol-latest`

## Google login and cloud chat history (Firebase)

AIDEN works without an account. Guests can chat normally. Guest chats stay only in the current browser session and are not saved to chat history or the cloud. Google login is optional.

To enable Google login and cloud chat history:

1. Create a Firebase project at https://console.firebase.google.com.
2. In Firebase Console, open **Authentication > Sign-in method** and enable **Google**.
3. Open **Firestore Database** and create a database.
4. Copy the web app config values into `.env`:

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

5. In Firebase Console, open **Firestore Database > Rules** and paste the contents of `firestore.rules`.
6. In Firebase Console, open **Authentication > Settings > Authorized domains** and add your deployed domain (and `localhost` for local testing).
7. Restart the dev server after editing `.env`.

Firestore stores each user's conversations under `users/{uid}/conversations/{conversationId}`. The rules allow a user to read and write only their own documents. Guests can import their current session chats after login. Guest chats are not deleted until the import succeeds.

## Incognito Mode

Open Incognito Mode from the sidebar after Google login. It is not available in guest mode. The interface switches to a dark theme and shows an Incognito indicator. Incognito messages stay in memory only.

- Incognito chats are not saved to LocalStorage or Firestore.
- Incognito chats are not added to guest or account history.
- Exiting Incognito Mode, switching back to Normal Mode, logging out, or closing the tab clears the incognito conversation.
- Logging in or out never saves an incognito chat.

Incognito Mode prevents AIDEN from saving conversations in its own chat history or account. It does not make you anonymous. Your AI provider may still process requests according to its own privacy and data retention policies.

## Security warning

AIDEN has no backend. API keys are stored only in the browser and are sent directly from the browser to each provider. Anyone with access to this browser can read saved keys. Do not use AIDEN on a shared device. Prefer restricted keys and do not commit keys to the repository.

Keys are kept in memory by default. They are saved to LocalStorage only when "Remember API keys in this browser" is enabled.

Keys from `.env` are embedded in the browser bundle at build time. Treat them as public client keys, not as secret server credentials.

## Tests

```bash
npm test
```

Production build:

```bash
npm run build
```

## Screenshots

Add screenshots here after deployment or local capture.

