<div align="center">

  <img src="public/logo.svg" alt="AIDEN Logo" width="120" height="120" />

  <br />

  # 🤖 AIDEN – AI Chat Assistant
  ### *Personal AI chat assistant for coding, writing, learning and everyday productivity*

  <br />

  <p align="center">
    🔗 <b>Live:</b> <a href="https://aiden-76b0b.web.app">aiden-76b0b.web.app</a>
  </p>

  <p align="center">
    AIDEN is a browser-based AI chatbot. It uses Google Gemini first, then falls back to Groq and OpenRouter when needed.
  </p>

  <br />

  <!-- REPO & STATUS BADGES -->
  <p align="center">
    <a href="https://aiden-76b0b.web.app">
      <img src="https://img.shields.io/badge/LIVE_DEMO-AIDEN-4f46e5?style=for-the-badge&logo=firebase&logoColor=white" alt="Live Demo" />
    </a>
    &nbsp;
    <a href="https://github.com/syedmuhammadsaim/AIDEN">
      <img src="https://img.shields.io/badge/GitHub-AIDEN-1C1917?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repo" />
    </a>
    &nbsp;
    <img src="https://img.shields.io/badge/VERSION-1.0.0-9A3412?style=for-the-badge" alt="Version 1.0.0" />
  </p>

  <!-- TECH STACK BADGES -->
  <p align="center">
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" /></a>
    &nbsp;
    <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" /></a>
    &nbsp;
    <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" /></a>
    &nbsp;
    <a href="https://ai.google.dev/"><img src="https://img.shields.io/badge/Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Gemini" /></a>
    &nbsp;
    <a href="https://groq.com/"><img src="https://img.shields.io/badge/Groq-F55036?style=for-the-badge" alt="Groq" /></a>
    &nbsp;
    <a href="https://openrouter.ai/"><img src="https://img.shields.io/badge/OpenRouter-6B7280?style=for-the-badge" alt="OpenRouter" /></a>
  </p>

  <br />

  <!-- QUICK NAVIGATION LINKS -->
  <p align="center">
    <a href="#features"><b>✨ Features</b></a> &nbsp;•&nbsp;
    <a href="#quick-start"><b>🚀 Quick Start</b></a> &nbsp;•&nbsp;
    <a href="#structure"><b>📂 Project Structure</b></a> &nbsp;•&nbsp;
    <a href="#deployment"><b>🌐 Deployment & SEO</b></a> &nbsp;•&nbsp;
    <a href="#author"><b>👨‍💻 Author</b></a>
  </p>

  <br />

  <!-- LIVE WEBSITE PREVIEW -->
  <img src="public/start-page.png" alt="AIDEN Live Website Preview" width="100%" style="border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.2);" />

  <br />

  <p align="center">
    <em>🌐 <b>AIDEN Live Platform</b> &nbsp;•&nbsp; Deployed on Firebase Hosting &nbsp;•&nbsp; <a href="https://aiden-76b0b.web.app" target="_blank"><b>aiden-76b0b.web.app</b></a></em>
  </p>

</div>

<br />

---

<br />

<a id="features"></a>
## ✨ Features

<br />

| Module | What AIDEN Provides |
| :--- | :--- |
| **💬 Multi-provider chat** | Uses Gemini first, then falls back to Groq and OpenRouter for outages, rate limits, quota limits, network errors, empty responses and malformed streams. |
| **📚 Conversation history** | New chat, rename, delete, clear all, search and date grouping. |
| **⚡ Streaming replies** | Markdown, code highlighting, copy, regenerate, stop, edit and resend. |
| **🎨 Welcome screen** | Suggested prompts and quick start. |
| **⚙️ Settings** | Provider keys, models, default provider, fallback, themes, system prompt, verbosity, temperature and streaming. |
| **🔐 Google login** | Optional Firebase Google login with cloud chat history. |
| **🕵️ Incognito Mode** | Temporary private session after login. Chats stay in memory only. |
| **📱 Responsive UI** | Works on desktop, tablet and mobile. |
| **🧩 Companion setup** | Custom companion name, avatar and memory. |

<br />

---

<br />

<a id="quick-start"></a>
## 🚀 Quick Start & Installation

<br />

### 📋 Prerequisites

<br />

* **Node.js 18+**
* **npm**

<br />

### 1. Clone the Repository

<br />

```bash
git clone https://github.com/syedmuhammadsaim/AIDEN.git
cd AIDEN
```

<br />

### 2. Install Dependencies

<br />

```bash
npm install
```

<br />

### 3. Configure Environment (Optional)

<br />

Copy `.env.example` to `.env` and add your keys:

<br />

```bash
cp .env.example .env
```

<br />

### 4. Start the Development Server

<br />

```bash
npm run dev
```

<br />

Open `http://127.0.0.1:5173` in your browser.

<br />

---

<br />

<a id="structure"></a>
## 📂 Project Structure

<br />

```text
AIDEN/
├── index.html              # SEO metadata and app shell
├── package.json            # Scripts and dependencies
├── vite.config.js          # Vite configuration
├── firebase.json           # Firebase Hosting configuration
├── .firebaserc             # Firebase project mapping
├── public/
│   ├── favicon.svg         # AIDEN favicon
│   ├── logo.svg            # AIDEN logo
│   ├── manifest.json       # PWA manifest
│   ├── og-image.jpg        # Social sharing image
│   ├── robots.txt          # SEO robots file
│   └── sitemap.xml         # SEO sitemap
└── src/
    ├── components/         # UI components
    ├── context/            # Chat state and persistence
    ├── hooks/              # Browser helpers
    ├── services/           # Provider clients and fallback manager
    ├── styles/             # Application styles
    ├── test/               # Vitest tests
    └── utils/              # Storage, formatting and helpers
```

<br />

---

<br />

<a id="deployment"></a>
## 🌐 Deployment & SEO Setup

<br />

AIDEN is deployed on Firebase Hosting.

<br />

- Live URL: `https://aiden-76b0b.web.app/`
- Build command: `npm run build`
- Deploy command: `firebase deploy --only hosting`

<br />

### SEO already built into the app

<br />

- Rich `<title>`, meta description, canonical URL and robots directives
- Open Graph and Twitter `summary_large_image` card
- Schema.org `WebSite` and `WebApplication` JSON-LD
- `sitemap.xml` and `robots.txt`
- AIDEN favicon and application name

<br />

### Google Search Console

<br />

1. Add property: `https://aiden-76b0b.web.app/`
2. Verify ownership
3. Submit sitemap: `https://aiden-76b0b.web.app/sitemap.xml`
4. Use URL Inspection and request indexing

<br />

---

<br />

<a id="author"></a>
## 👨‍💻 Author

<br />

**Syed Muhammad Saim**

* **🌐 Live Platform:** [https://aiden-76b0b.web.app](https://aiden-76b0b.web.app)
* **GitHub:** [@syedmuhammadsaim](https://github.com/syedmuhammadsaim)
* **Email:** syedmuhammadsaim.contact@gmail.com
* **Repository:** [syedmuhammadsaim/AIDEN](https://github.com/syedmuhammadsaim/AIDEN)
* **Status:** Verified Active Production Platform
* **Contributions:** Open to Pull Requests, Code Reviews & Community Discussions

<br />

---

<br />

<div align="center">
  <sub>Built with ❤️ for natural conversations, coding help and everyday productivity.</sub>
</div>
