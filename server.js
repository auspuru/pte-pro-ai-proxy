/**
 * PTE PRO AI Proxy Server
 * 
 * This server acts as a secure proxy between your chatbot and the Claude API.
 * Your API key stays on the server - never exposed to users!
 * 
 * Setup:
 * 1. Install Node.js (https://nodejs.org)
 * 2. Run: npm install
 * 3. Create .env file with your API key
 * 4. Run: npm start
 */

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// CONFIGURATION
// ============================================

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || ['*']; // Your domain(s)
const RATE_LIMIT_PER_MINUTE = parseInt(process.env.RATE_LIMIT) || 20;

// Validate API key exists
if (!ANTHROPIC_API_KEY) {
    console.error('❌ ERROR: ANTHROPIC_API_KEY not found in environment variables!');
    console.error('Create a .env file with: ANTHROPIC_API_KEY=sk-ant-...');
    process.exit(1);
}

// ============================================
// MIDDLEWARE
// ============================================

// CORS - Allow your chatbot domain(s)
app.use(cors({
    origin: ALLOWED_ORIGINS[0] === '*' ? '*' : ALLOWED_ORIGINS,
    methods: ['POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type']
}));

// Parse JSON bodies
app.use(express.json({ limit: '10kb' }));

// Simple rate limiting (in-memory, use Redis for production)
const rateLimitMap = new Map();

function rateLimit(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute
    
    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
        return next();
    }
    
    const record = rateLimitMap.get(ip);
    
    if (now > record.resetTime) {
        record.count = 1;
        record.resetTime = now + windowMs;
        return next();
    }
    
    if (record.count >= RATE_LIMIT_PER_MINUTE) {
        return res.status(429).json({ 
            error: 'Too many requests. Please wait a minute.',
            retryAfter: Math.ceil((record.resetTime - now) / 1000)
        });
    }
    
    record.count++;
    next();
}

// Request logging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ============================================
// ROUTES
// ============================================

// Health check
app.get('/', (req, res) => {
    res.json({ 
        status: 'ok', 
        service: 'PTE PRO AI Proxy',
        version: '1.0.0'
    });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Main proxy endpoint
app.post('/api/chat', rateLimit, async (req, res) => {
    try {
        const { message, context } = req.body;
        
        // Validate input
        if (!message || typeof message !== 'string') {
            return res.status(400).json({ error: 'Message is required' });
        }
        
        if (message.length > 2000) {
            return res.status(400).json({ error: 'Message too long (max 2000 chars)' });
        }
        
        // Build the prompt
        const systemPrompt = buildSystemPrompt(context);
        
        console.log(`📨 Processing: "${message.substring(0, 50)}..."`);
        
        // Call Claude API
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': ANTHROPIC_API_KEY,
                'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
                model: 'claude-sonnet-4-20250514',
                max_tokens: 300,
                messages: [
                    { role: 'user', content: `${systemPrompt}\n\nUser message: ${message}` }
                ]
            })
        });
        
        if (!response.ok) {
            const errorData = await response.text();
            console.error('❌ Anthropic API error:', response.status, errorData);
            
            if (response.status === 401) {
                return res.status(500).json({ error: 'API configuration error' });
            }
            if (response.status === 429) {
                return res.status(429).json({ error: 'AI service busy. Please try again.' });
            }
            return res.status(500).json({ error: 'AI service temporarily unavailable' });
        }
        
        const data = await response.json();
        const aiMessage = data.content?.[0]?.text || 'Sorry, I could not generate a response.';
        
        console.log(`✅ Response generated (${aiMessage.length} chars)`);
        
        res.json({
            success: true,
            message: aiMessage,
            source: 'ai'
        });
        
    } catch (error) {
        console.error('❌ Server error:', error.message);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ============================================
// HELPER FUNCTIONS
// ============================================

function buildSystemPrompt(context = {}) {
    const { entities = {}, history = [] } = context;
    
    let contextInfo = '';
    if (Object.keys(entities).length > 0) {
        contextInfo = '\nKnown about this user:\n';
        if (entities.targetScore) contextInfo += `- Target score: ${entities.targetScore}\n`;
        if (entities.timeAvailable) contextInfo += `- Time available: ${entities.timeAvailable}\n`;
        if (entities.section) contextInfo += `- Interested in: ${entities.section}\n`;
        if (entities.lastSentiment) contextInfo += `- Current mood: ${entities.lastSentiment}\n`;
    }
    
    const recentHistory = history.slice(-4).map(h => `${h.role}: ${h.content}`).join('\n');
    
    return `You are a friendly customer support assistant for PTE PRO, an AI-powered PTE Academic exam preparation platform.

Key facts about PTE PRO:
- Pricing: 1 week ($55), 2 weeks ($70), 1 month ($110)
- Free trial: Access to all 22 question types with minimum 5 attempts each, no credit card needed
- Features: 26+ mock tests, 19,500+ questions, AI scoring, Mother Tongue Detector, Template Penalty Alert, Visual Pitch Meter
- Predictions: 50% exam match, nearly 100% for essays. We have prediction files for SWT, SST, WFD, Essays
- Writing score: 4 task types contribute - SWT, Essay (in Writing section) + SST, WFD (in Listening section)
- Nursing (AHPRA/NMBA): Listening 66, Reading 66, Speaking 66, Writing 56. Can combine 2 tests in 12 months.
- Pass rate: 92% of dedicated users pass
- Support email: info@ptepro.com.au
- Website: portal.ptepro.com.au

${contextInfo}

${recentHistory ? `Recent conversation:\n${recentHistory}\n` : ''}

Instructions:
- Be friendly, helpful, and conversational (not robotic)
- Keep responses concise (2-4 sentences usually)
- If they seem anxious/nervous, be reassuring
- Suggest relevant next steps or offer to explain more
- Use emojis sparingly but naturally
- If you don't know something specific, suggest contacting support`;
}

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
    console.log('');
    console.log('🚀 ================================');
    console.log('   PTE PRO AI Proxy Server');
    console.log('   ================================');
    console.log(`   Status: Running`);
    console.log(`   Port: ${PORT}`);
    console.log(`   Rate limit: ${RATE_LIMIT_PER_MINUTE}/min`);
    console.log(`   CORS: ${ALLOWED_ORIGINS.join(', ')}`);
    console.log('');
    console.log(`   Endpoint: http://localhost:${PORT}/api/chat`);
    console.log('   ================================');
    console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('Shutting down...');
    process.exit(0);
});
