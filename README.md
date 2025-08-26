# 🎮 Crowdora
*Complete Streaming Engagement Platform with Twitch Extension Support*

[![React](https://img.shields.io/badge/React-18.3.1-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue.svg)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Backend-green.svg)](https://supabase.com/)
[![Playwright](https://img.shields.io/badge/E2E-Playwright-red.svg)](https://playwright.dev/)

---

## 📖 Table of Contents

- [🚀 Quick Start](#-quick-start)
- [⚙️ Configuration](#️-configuration)
- [🌟 Core Features](#-core-features)
- [🏗️ Technical Architecture](#️-technical-architecture)
- [🧪 Testing & Quality](#-testing--quality)
- [🌐 Browser Support](#-browser-support)
- [🚀 Deployment](#-deployment)
- [🔐 Security](#-security)
- [🤝 Contributing](#-contributing)

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ 
- **npm** package manager
- **Supabase** project (automatically configured in Lovable)

### Installation & Development
```bash
# Install dependencies
npm install

# Start development server
npm run dev
# → Opens http://localhost:8080

# Production preview
npm run build && npm run preview
# → Opens http://127.0.0.1:4173
```

### Project Structure
```
crowdora/
├── src/
│   ├── components/     # UI components
│   ├── pages/          # Route components
│   ├── hooks/          # Custom React hooks
│   └── integrations/   # Supabase client
├── supabase/
│   └── functions/      # Edge functions
├── tests/
│   └── e2e/           # Playwright tests
└── docs/              # Documentation
```

---

## ⚙️ Configuration

<details>
<summary><strong>🔧 Environment Setup</strong></summary>

### Required Variables
```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
```

### Optional Monitoring
**Sentry Error Tracking:**
```html
<!-- Option 1: HTML meta tag -->
<meta name="sentry-dsn" content="https://your-sentry-dsn" />
```
```js
// Option 2: Runtime configuration
localStorage.setItem('sentry_dsn', 'https://your-sentry-dsn');
```

### Supabase Secrets
*Configured automatically in Lovable environment:*
- `OPENAI_API_KEY` - AI engagement features
- `TWITCH_CLIENT_ID` + `TWITCH_CLIENT_SECRET` - OAuth integration
- `TWITCH_EXTENSION_CLIENT_ID` + `TWITCH_EXTENSION_SECRET` - Extension auth
- `SENTRY_DSN` - Error monitoring

</details>

---

## 🌟 Core Features

### 🎯 **Streaming Dashboard** · `/dashboard`
> Real-time analytics and engagement hub for streamers

| Component | Description |
|-----------|-------------|
| **📊 Live Stats** | Real-time viewer count, chat activity, sentiment analysis |
| **💰 Revenue Tracking** | Points awarded, redemptions, viewer loyalty metrics |
| **📈 Stream Health** | Duration, peak activity, comparative analytics |
| **⚡ Quick Actions** | Create polls, manage rewards, view leaderboards |

**🔄 How it Works:**
1. Connects to Twitch via OAuth for live stream data
2. Real-time updates via Supabase subscriptions  
3. Aggregates viewer engagement into actionable insights
4. Auto-refreshes every 30 seconds for live data

---

### 🎮 **Twitch Extensions** · *Production Ready*

#### 📱 **Panel Extension** · `/ext/panel`
*Interactive viewer panel embedded in Twitch streams*

```
┌─────────────────────────┐
│  👤 Viewer Profile      │
│  🗳️  Active Polls       │  
│  🎁 Rewards Store       │
│  🏆 Leaderboard         │
└─────────────────────────┘
```

**Features:**
- Viewer loyalty points, level, achievements
- Real-time poll voting with live results
- Channel rewards browsing and redemption
- Top viewers by engagement points

#### 🎭 **Overlay Extension** · `/ext/overlay`
*Live sentiment and poll overlay for stream*

```
┌─────────────────────────┐
│  😊 +0.75  Chat Happy   │ ← Sentiment Display
│  ─────────────────────  │
│  📊 Poll: Favorite Game │ ← Active Poll Bar
│      ■■■■□ 67% Option A │
└─────────────────────────┘
```

**Security & Performance:**
- ✅ `noindex,nofollow` for SEO protection
- ✅ `inert` attribute for focus management  
- ✅ Adaptive polling (5-20s intervals)
- ✅ Non-intrusive transparent design

---

### 🗳️ **Interactive Polls** · `/polls`
> Real-time viewer engagement through polls

**🎯 Poll Lifecycle:**
```
Create → Live → Vote → Results → Analytics
   ↓      ↓      ↓       ↓         ↓
Streamer→Panel→Viewer→Extension→Dashboard
```

| Feature | Details |
|---------|---------|
| **🎛️ Multi-option** | 2-6 customizable answer choices |
| **📊 Real-time Results** | Live vote counting with percentages |
| **🔗 Stream Integration** | Auto-appears in extension overlay |
| **📈 Analytics** | Participation rates and choice analysis |

---

### 🎁 **Rewards System** · `/rewards` + `/redemptions`
> Points-based loyalty program with custom rewards

**💎 Point Economy:**
```
Chat Message = 1 point    Poll Vote = 5 points
Achievement = 10+ points  Viewer Time = 1 point/min
```

**🔄 Redemption Flow:**
1. **Accumulate** → Viewer earns points through engagement
2. **Browse** → View available rewards in extension panel  
3. **Redeem** → Points deducted, webhook fired
4. **Process** → Streamer fulfills reward
5. **Complete** → Status updated in dashboard

---

### 🏆 **Leaderboard System** · `/leaderboard`
> Competitive viewer engagement tracking

| View | Description |
|------|-------------|
| **🌟 Overall** | All-time point totals per streamer |
| **🎮 Current Stream** | Live session rankings |
| **🔒 Privacy Protected** | Display names only, broadcaster excluded |

---

### 🤖 **AI Engagement Assistant** · `/ai`
> OpenAI-powered suggestions for better viewer engagement

**🧠 Intelligence Features:**
- **📝 Sentiment Analysis** → Chat emotion tracking (-1 to +1)
- **💡 Smart Suggestions** → Context-aware poll recommendations  
- **⏱️ Optimal Timing** → Best moments for interactions
- **📊 Pattern Recognition** → Success tracking improves suggestions

---

### 📊 **Analytics Dashboard**
> Comprehensive viewer and stream analytics

<details>
<summary><strong>📈 Real-time Metrics</strong></summary>

- **👥 Live Viewer Count** - Connected across all surfaces
- **💬 Chat Activity** - Messages/minute, unique chatters  
- **😊 Sentiment Trends** - 24-hour rolling analysis
- **🎯 Engagement Rates** - Poll participation, redemptions

</details>

<details>
<summary><strong>📅 Historical Analytics</strong></summary>

- **🚀 Viewer Journey** - First visit, return rate, engagement
- **👥 Cohort Analysis** - Weekly retention tracking
- **⚖️ Stream Comparisons** - vs. previous stream performance  
- **📈 Peak Activity** - Highest engagement moments

</details>

---

### 🔐 **Authentication & Settings**
> Secure multi-platform user management

**🔑 Auth Features:**
- **📧 Supabase Auth** → Email/password with secure sessions
- **🎮 Twitch OAuth** → Link accounts for stream data access
- **👤 Profile Management** → Display names, avatars, preferences
- **🛡️ Role-Based Access** → Viewer, Streamer, Admin permissions

---

## 🏗️ Technical Architecture

### **Frontend Stack**
```
React 18 + TypeScript → Type-safe component development
Vite → Lightning-fast dev server & optimized builds  
Tailwind CSS → Utility-first styling with design tokens
shadcn/ui → Accessible component library
React Router → SPA navigation
TanStack Query → Efficient data fetching & caching
```

### **Backend Infrastructure**  
```
Supabase → Database, auth, real-time subscriptions
PostgreSQL → Relational database with RLS security
Edge Functions → Serverless API endpoints (Deno)
Real-time → Live data synchronization
Webhooks → External service integrations
```

### **Database Schema**
<details>
<summary><strong>📋 Core Tables</strong></summary>

| Table | Purpose |
|-------|---------|
| `streamers` | Streamer profiles and settings |
| `streams` | Stream sessions with metadata |
| `viewers` | Viewer profiles with loyalty points |
| `engagement_events` | All point-earning activities |
| `polls` + `poll_votes` | Interactive polling system |
| `rewards` + `reward_redemptions` | Points-based rewards |
| `chat_messages` | Twitch chat with sentiment analysis |

</details>

<details>
<summary><strong>📊 Analytics Tables</strong></summary>

| Table | Purpose |
|-------|---------|
| `analytics_sentiment_agg` | Hourly sentiment aggregation |
| `analytics_daily_active_viewers` | Daily unique viewer tracking |
| `analytics_viewer_journey` | Long-term engagement patterns |
| `analytics_stream_summaries` | Per-stream performance metrics |

</details>

### **Edge Functions**
<details>
<summary><strong>🎮 Twitch Integration</strong></summary>

- `twitch-oauth-start` → Initiate OAuth flow
- `twitch-oauth-callback` → Handle OAuth completion  
- `twitch-stream-data` → Fetch live stream metadata
- `twitch-chat-relay` → Process incoming chat

</details>

<details>
<summary><strong>🎯 Extension API</strong></summary>

- `twitch-ext-sentiment` → Sentiment data for overlay
- `twitch-ext-state` → Stream/poll/leaderboard state
- `twitch-ext-config` → Extension settings management
- `twitch-ext-vote` → Poll voting endpoint

</details>

---

## 🧪 Testing & Quality

### **Unit Testing** · Vitest
```bash
npx vitest run          # Run all tests
npx vitest run --watch  # Watch mode
```

**🎯 Test Coverage:**
- ✅ Utility functions (sentiment analysis, formatting)
- ✅ Component rendering and interaction  
- ✅ Hook behavior and state management
- ✅ Database query logic

### **End-to-End Testing** · Playwright
```bash
npx playwright install  # Install browsers (first time)
npx playwright test     # Run full suite
```

**🌐 E2E Scenarios:**
- ✅ **Extension Security** → noindex, inert, aria-live verification
- ✅ **Authentication Flow** → Login, signup, Twitch OAuth
- ✅ **Dashboard Functions** → Poll creation, reward management  
- ✅ **Cross-browser** → Chrome, Firefox, Safari, Edge

### **Accessibility Testing**
- ✅ **Automated** → react-axe integration in development
- ✅ **Manual** → Keyboard navigation, screen reader support
- ✅ **WCAG 2.1 AA** → Color contrast, focus management

---

## 🌐 Browser Support

| Browser | Version | Status |
|---------|---------|--------|
| **Chrome** | 90+ | ✅ Primary target |
| **Firefox** | 88+ | ✅ Full support |
| **Safari** | 14+ | ✅ Polyfilled features |
| **Edge** | 90+ | ✅ Chromium-based |

**⚡ Performance Features:**
- 📦 **Legacy Plugin** → Babel transpilation for older browsers
- ✂️ **Code Splitting** → Route-based lazy loading  
- 📊 **Bundle Analysis** → Optimized for minimal payload
- 🌍 **CDN Assets** → Global edge distribution

---

## 🚀 Deployment

### **Lovable Platform** · *Recommended*
```bash
# 1. Click "Publish" in Lovable dashboard
# 2. Configure custom domain (optional)  
# 3. SSL certificate (automatic)
# 4. Deploy with zero configuration
```

### **Self-Hosting Options**
| Platform | Setup |
|----------|-------|
| **Vercel/Netlify** | Connect GitHub repo |
| **AWS/GCP/Azure** | Static hosting + CDN |
| **Docker** | Containerized with nginx |

---

## 🔐 Security

### **🛡️ Data Protection**
- ✅ **RLS Policies** → Database-enforced access control
- ✅ **JWT Verification** → Twitch tokens validated server-side
- ✅ **Input Sanitization** → All user inputs validated
- ✅ **HTTPS Enforced** → Encrypted communication

### **🔒 Privacy Compliance**
- ✅ **GDPR Ready** → User data export/deletion
- ✅ **Anonymization** → Hashed identifiers for analytics  
- ✅ **Consent Management** → Clear privacy policy
- ✅ **Data Retention** → Configurable lifecycle policies

---

## 🤝 Contributing

### **Development Setup**
1. **Fork & Clone** → `git clone <your-fork>`
2. **Install** → `npm install`
3. **Environment** → Copy `.env.example` to `.env`
4. **Develop** → `npm run dev`
5. **Test** → `npm test && npx playwright test`

### **Code Standards**
- ✅ **TypeScript** → Strict mode, no `any` types
- ✅ **ESLint** → Enforced best practices
- ✅ **Prettier** → Consistent formatting
- ✅ **Conventional Commits** → Semantic messages

### **Pull Request Process**
1. Create feature branch from `main`
2. Implement with comprehensive tests
3. Update documentation if needed  
4. Ensure all tests pass
5. Submit PR with detailed description

---

## 🏆 Why Crowdora?

| Feature | Benefit |
|---------|---------|
| **🎮 Production-Ready Extensions** | Full Twitch surfaces with security hardening |
| **🤖 AI-Powered Insights** | OpenAI integration for smart suggestions |
| **⚡ Real-time Everything** | Live polls, sentiment, analytics |
| **📊 Deep Analytics** | Comprehensive viewer journey analysis |
| **♿ Accessibility First** | WCAG 2.1 AA compliant |
| **👨‍💻 Developer Experience** | TypeScript, testing, documentation |

**Perfect for:**
- 🎬 Streamers wanting deeper audience engagement
- 👩‍💻 Developers building Twitch integrations  
- 📈 Anyone needing real-time analytics tools

---

<div align="center">

**🚀 Ready to Launch**

*Full QA checklist completed · Cross-browser tested · Security hardened*

[📚 Documentation](docs/) · [🐛 Issues](issues/) · [💬 Discussions](discussions/)

</div>