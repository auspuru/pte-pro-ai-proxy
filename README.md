# 🤖 PTE PRO AI Proxy Server

A secure backend proxy that handles Claude API calls for the PTE PRO chatbot. This keeps your API key private while enabling AI fallback for all users.

## 🔐 Why Use a Proxy?

| Without Proxy | With Proxy |
|---------------|------------|
| API key in browser (unsafe!) | API key on server (secure!) |
| Each user needs own key | One key serves all users |
| Key visible in DevTools | Key never exposed |
| Easy to steal/abuse | Protected + rate limited |

## 📋 Prerequisites

- [Node.js](https://nodejs.org) v18 or higher
- Anthropic API key from [console.anthropic.com](https://console.anthropic.com)

## 🚀 Quick Setup

### 1. Install Dependencies

```bash
cd pte-pro-ai-proxy
npm install
```

### 2. Configure Environment

```bash
# Copy the example env file
cp .env.example .env

# Edit .env and add your API key
nano .env   # or use any text editor
```

Your `.env` file should look like:
```
ANTHROPIC_API_KEY=sk-ant-api03-your-actual-key-here
PORT=3000
ALLOWED_ORIGINS=*
RATE_LIMIT=20
```

### 3. Start the Server

```bash
npm start
```

You should see:
```
🚀 ================================
   PTE PRO AI Proxy Server
   ================================
   Status: Running
   Port: 3000
   Endpoint: http://localhost:3000/api/chat
   ================================
```

### 4. Test It

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, what is PTE PRO?"}'
```

## 🔧 API Endpoints

### `POST /api/chat`

Send a message to Claude AI.

**Request:**
```json
{
  "message": "What are the pricing plans?",
  "context": {
    "entities": {
      "targetScore": "79",
      "section": "speaking"
    },
    "history": [
      {"role": "user", "content": "Hi"},
      {"role": "assistant", "content": "Hello! How can I help?"}
    ]
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Great question! PTE PRO offers three plans...",
  "source": "ai"
}
```

### `GET /health`

Health check endpoint.

```json
{
  "status": "healthy",
  "timestamp": "2024-01-20T12:00:00.000Z"
}
```

## 🌐 Deployment Options

### Option 1: Run Locally
Good for testing. Server runs on your computer.

### Option 2: Deploy to Railway (Recommended)
1. Push code to GitHub
2. Go to [railway.app](https://railway.app)
3. Connect your repo
4. Add `ANTHROPIC_API_KEY` in Variables
5. Deploy!

### Option 3: Deploy to Render
1. Push code to GitHub
2. Go to [render.com](https://render.com)
3. Create new Web Service
4. Connect your repo
5. Add environment variables
6. Deploy!

### Option 4: Deploy to Heroku
```bash
heroku create pte-pro-ai-proxy
heroku config:set ANTHROPIC_API_KEY=sk-ant-...
git push heroku main
```

### Option 5: VPS (DigitalOcean, AWS, etc.)
```bash
# On your server
git clone your-repo
cd pte-pro-ai-proxy
npm install
cp .env.example .env
nano .env  # Add your API key

# Run with PM2 for production
npm install -g pm2
pm2 start server.js --name pte-pro-ai
pm2 save
pm2 startup
```

## 🔒 Security Features

- ✅ API key stored server-side only
- ✅ Rate limiting (20 requests/min/IP by default)
- ✅ CORS protection (configure allowed origins)
- ✅ Input validation (max 2000 chars)
- ✅ Request logging
- ✅ Error handling (no sensitive info leaked)

## ⚙️ Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | (required) | Your Claude API key |
| `PORT` | 3000 | Server port |
| `ALLOWED_ORIGINS` | * | CORS origins (comma-separated) |
| `RATE_LIMIT` | 20 | Requests per minute per IP |

## 📊 Monitoring

View logs in real-time:
```bash
# Local
npm start

# With PM2
pm2 logs pte-pro-ai
```

## 🔄 Updating the Chatbot

After deploying the proxy, update your chatbot to use it. See the updated `pte-pro-chatbot-v6.html` file which includes the proxy URL configuration.

## 💰 Cost Estimation

- ~$0.005 per AI request
- With rate limit of 20/min, max cost: ~$150/day if heavily abused
- Realistically: Most questions handled by rules (free), AI fallback rare
- Expected: $5-20/month for moderate usage

## ❓ Troubleshooting

**"API configuration error"**
- Check your API key is correct in `.env`
- Make sure no extra spaces/quotes around the key

**"CORS error in browser"**
- Add your domain to `ALLOWED_ORIGINS` in `.env`
- Or use `ALLOWED_ORIGINS=*` for testing

**"Too many requests"**
- Wait 1 minute (rate limit)
- Or increase `RATE_LIMIT` in `.env`

**"Connection refused"**
- Make sure server is running (`npm start`)
- Check firewall allows the port

## 📄 License

MIT - Use freely for your PTE PRO chatbot!
