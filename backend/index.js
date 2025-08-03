const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');
const nodemailer = require('nodemailer');
const Joi = require('joi');
const cookieParser = require('cookie-parser');
const csrf = require('csurf');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();

// --- Middlewares de Segurança ---
app.use(helmet());
app.use(cookieParser());

// Rate Limiting
const generalLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: { error: 'Muitas requisições, tente novamente em alguns minutos.' },
    standardHeaders: true,
    legacyHeaders: false,
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { error: 'Muitas tentativas de login, tente novamente em 15 minutos.' },
    skipSuccessfulRequests: true,
});

const csrfProtection = csrf({ 
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
    }
});

// --- Configuração e Conexão ---
app.use(generalLimiter);
app.use(express.json({ limit: '10mb' }));
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

mongoose.connect(process.env.MONGODB_URI)
.then(() => console.log('Conectado ao MongoDB'))
.catch(err => console.error('Erro de conexão ao MongoDB:', err));

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// --- Schemas e Models (Adicionados e Melhorados) ---
// Role agora faz parte do User
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 8 },
    createdAt: { type: Date, default: Date.now },
    profile: {
        firstName: { type: String, trim: true, maxlength: 50, default: '' },
        lastName: { type: String, trim: true, maxlength: 50, default: '' },
        age: { type: Number, min: 13, max: 120 },
        motivationalQuote: { type: String, maxlength: 200, default: '' }
    },
    settings: {
        notifications: { type: Boolean, default: true },
        privacy: { type: String, enum: ['private', 'public'], default: 'private' },
        theme: { type: String, enum: ['light', 'dark'], default: 'light' },
        language: { type: String, default: 'pt-BR' }
    },
    gamification: {
        points: { type: Number, default: 0 },
        level: { type: Number, default: 1 },
        experience: { type: Number, default: 0 }
    },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    lastActive: { type: Date, default: Date.now }
});


const progressSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startDate: { type: Date, required: true },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalRelapses: { type: Number, default: 0 },
    lastRelapseDate: Date,
    milestones: [{ days: Number, achievedAt: Date, type: String }]
});
progressSchema.index({ userId: 1 });

const dailyCheckinSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, required: true },
    mood: { type: Number, min: 1, max: 10, required: true },
    triggers: [{ type: String, maxlength: 100 }],
    notes: { type: String, maxlength: 1000 },
    success: { type: Boolean, required: true },
    copingStrategies: [{ type: String, maxlength: 100 }],
    gratitude: [{ type: String, maxlength: 100 }],
    createdAt: { type: Date, default: Date.now }
});
dailyCheckinSchema.index({ userId: 1, date: -1 });

const goalSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 100 },
    description: { type: String, maxlength: 500 },
    targetDays: { type: Number, required: true, min: 1, max: 1000 },
    category: { type: String, enum: ['streak', 'habit', 'learning'], default: 'streak' },
    status: { type: String, enum: ['active', 'completed', 'failed'], default: 'active' },
    createdAt: { type: Date, default: Date.now },
    completedAt: Date,
    reward: { type: String, description: { type: String, maxlength: 200 }, claimed: { type: Boolean, default: false } }
});
goalSchema.index({ userId: 1, status: 1 });

const badgeSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, maxlength: 100 },
    description: { type: String, maxlength: 300 },
    icon: String,
    category: String,
    earnedAt: { type: Date, default: Date.now },
    rarity: { type: String, enum: ['common', 'rare', 'epic', 'legendary'], default: 'common' },
    points: { type: Number, default: 0 }
});
badgeSchema.index({ userId: 1, earnedAt: -1 });

const diarySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    title: { type: String, maxlength: 200 },
    content: { type: String, required: true, minlength: 10, maxlength: 5000 },
    mood: { type: Number, min: 1, max: 10 },
    triggers: [{ type: String, maxlength: 100 }],
    copingStrategies: [{ type: String, maxlength: 100 }],
    gratitude: [{ type: String, maxlength: 100 }],
    isPrivate: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});
diarySchema.index({ userId: 1, date: -1 });

const assessmentSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, enum: ['initial', 'weekly', 'monthly'] },
    completedAt: { type: Date, default: Date.now },
    questions: [{ questionId: String, question: String, answer: mongoose.Schema.Types.Mixed, score: Number }],
    totalScore: Number,
    recommendations: [{ type: String, maxlength: 300 }],
    riskLevel: { type: String, enum: ['low', 'medium', 'high'] }
});
assessmentSchema.index({ userId: 1, completedAt: -1 });

const reminderSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['daily', 'weekly', 'custom'], required: true },
    message: { type: String, required: true, maxlength: 300 },
    time: { type: String, required: true },
    days: [{ type: String, enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] }],
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    lastSent: Date
});
reminderSchema.index({ userId: 1, active: 1 });

const contentSchema = new mongoose.Schema({
    title: { type: String, required: true, maxlength: 200 },
    category: { type: String, required: true, enum: ['fundamentals', 'techniques', 'recovery', 'motivation'] },
    type: { type: String, required: true, enum: ['article', 'video', 'exercise', 'guide'] },
    content: { type: String, required: true, maxlength: 10000 },
    summary: { type: String, maxlength: 500 },
    readTime: String,
    tags: [{ type: String, maxlength: 50 }],
    author: String,
    published: { type: Boolean, default: true },
    publishedAt: { type: Date, default: Date.now },
    viewCount: { type: Number, default: 0 },
    language: { type: String, default: 'pt-BR' }
});
contentSchema.index({ category: 1, published: 1 });

const feedbackSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['bug', 'suggestion', 'compliment', 'other'], required: true },
    subject: { type: String, required: true, maxlength: 200 },
    message: { type: String, required: true, maxlength: 2000 },
    email: String,
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: Date
});
feedbackSchema.index({ status: 1, createdAt: -1 });

const User = mongoose.model('User', userSchema);
const Progress = mongoose.model('Progress', progressSchema);
const DailyCheckin = mongoose.model('DailyCheckin', dailyCheckinSchema);
const Goal = mongoose.model('Goal', goalSchema);
const Badge = mongoose.model('Badge', badgeSchema);
const Diary = mongoose.model('Diary', diarySchema);
const Assessment = mongoose.model('Assessment', assessmentSchema);
const Reminder = mongoose.model('Reminder', reminderSchema);
const Content = mongoose.model('Content', contentSchema);
const Feedback = mongoose.model('Feedback', feedbackSchema);

// --- Schemas de Validação Joi ---
const registerSchema = Joi.object({
    username: Joi.string().min(3).max(30).alphanum().required(),
    email: Joi.string().email().required(),
    password: Joi.string()
        .min(8)
        .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])'))
        .required()
        .messages({
            'string.pattern.base': 'A senha deve conter pelo menos 1 letra minúscula, 1 maiúscula, 1 número e 1 símbolo'
        })
});
const loginSchema = Joi.object({ email: Joi.string().email().required(), password: Joi.string().required() });
const checkinSchema = Joi.object({
    mood: Joi.number().integer().min(1).max(10).required(),
    triggers: Joi.array().items(Joi.string().max(100)),
    notes: Joi.string().max(1000),
    success: Joi.boolean().required(),
    copingStrategies: Joi.array().items(Joi.string().max(100)),
    gratitude: Joi.array().items(Joi.string().max(100))
});
const goalSchema_validation = Joi.object({
    title: Joi.string().max(100).required(),
    description: Joi.string().max(500),
    targetDays: Joi.number().integer().min(1).max(1000).required(),
    category: Joi.string().valid('streak', 'habit', 'learning').optional(),
    reward: Joi.object({ type: Joi.string(), description: Joi.string().max(200) }).optional()
});
const diarySchema_validation = Joi.object({
    title: Joi.string().max(200).optional(),
    content: Joi.string().min(10).max(5000).required(),
    mood: Joi.number().integer().min(1).max(10).optional(),
    triggers: Joi.array().items(Joi.string().max(100)).optional(),
    copingStrategies: Joi.array().items(Joi.string().max(100)).optional(),
    gratitude: Joi.array().items(Joi.string().max(100)).optional()
});
const reminderSchema_validation = Joi.object({
    type: Joi.string().valid('daily', 'weekly', 'custom').required(),
    message: Joi.string().max(300).required(),
    time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
    days: Joi.array().items(Joi.string().valid('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
    active: Joi.boolean()
});
const feedbackSchema_validation = Joi.object({
    type: Joi.string().valid('bug', 'suggestion', 'compliment', 'other').required(),
    subject: Joi.string().max(200).required(),
    message: Joi.string().max(2000).required(),
    email: Joi.string().email().optional()
});
const userProfileSchema = Joi.object({
    profile: Joi.object({
        firstName: Joi.string().max(50).trim(),
        lastName: Joi.string().max(50).trim(),
        age: Joi.number().min(13).max(120),
        motivationalQuote: Joi.string().max(200)
    }).optional(),
    settings: Joi.object({
        notifications: Joi.boolean(),
        privacy: Joi.string().valid('private', 'public'),
        theme: Joi.string().valid('light', 'dark'),
        language: Joi.string()
    }).optional()
});
const onboardingSchema = Joi.object({
    profile: Joi.object({
        firstName: Joi.string().max(50).trim().required(),
        lastName: Joi.string().max(50).trim(),
        age: Joi.number().min(13).max(120).required(),
        motivationalQuote: Joi.string().max(200)
    }).required(),
    initialGoals: Joi.array().items(Joi.object({
        title: Joi.string().max(100).required(),
        targetDays: Joi.number().integer().min(1).max(1000).required(),
        description: Joi.string().max(500)
    })),
    preferences: Joi.object({
        notifications: Joi.boolean(),
        theme: Joi.string().valid('light', 'dark'),
        language: Joi.string()
    }).optional()
});

// --- Middlewares de Validação e Autenticação ---
const validate = (schema) => (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
        return res.status(400).json({ error: 'Dados inválidos', details: error.details.map(d => d.message) });
    }
    next();
};

const authenticateToken = (req, res, next) => {
    const token = req.cookies.token || req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token de acesso requerido' });
    jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
        if (err) return res.status(403).json({ error: 'Token inválido' });
        try {
            const user = await User.findById(decoded.userId);
            if (!user) return res.status(401).json({ error: 'Usuário não encontrado' });
            req.userId = decoded.userId;
            req.user = user;
            user.lastActive = new Date();
            await user.save();
            next();
        } catch (error) {
            return res.status(500).json({ error: 'Erro interno do servidor' });
        }
    });
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Acesso negado. Privilégios de administrador necessários.' });
    }
    next();
};

// --- Funções Auxiliares de Gamificação e Notificação ---
async function checkMilestones(userId, currentStreak) {
    const milestones = [
        { days: 1, name: '1 Dia Limpo', rarity: 'common', points: 10 },
        { days: 7, name: '1 Semana Limpa', rarity: 'rare', points: 30 },
        { days: 30, name: '1 Mês Limpo', rarity: 'epic', points: 100 },
        { days: 90, name: '3 Meses Limpos', rarity: 'legendary', points: 250 }
    ];
    for (const milestone of milestones) {
        if (currentStreak === milestone.days) {
            await awardBadge(userId, { name: milestone.name, description: `Parabéns! Você completou ${milestone.days} dias sem recaídas!`, category: 'streak', icon: 'trophy', rarity: milestone.rarity, points: milestone.points });
        }
    }
}

async function awardBadge(userId, badgeData) {
    try {
        const existingBadge = await Badge.findOne({ userId, name: badgeData.name });
        if (!existingBadge) {
            const badge = new Badge({ userId, ...badgeData });
            await badge.save();
            if (badgeData.points) await awardPoints(userId, badgeData.points, `Badge: ${badgeData.name}`);
            return badge;
        }
        return null;
    } catch (error) { console.error('Erro ao conceder badge:', error); }
}

async function awardPoints(userId, points, reason) {
    try {
        const user = await User.findById(userId);
        if (!user) return;
        user.gamification.points += points;
        user.gamification.experience += points;
        const newLevel = Math.floor(user.gamification.experience / 100) + 1;
        if (newLevel > user.gamification.level) {
            user.gamification.level = newLevel;
            await awardBadge(userId, { name: `Nível ${newLevel}`, description: `Alcançou o nível ${newLevel}!`, category: 'level', icon: 'star', rarity: newLevel >= 10 ? 'epic' : newLevel >= 5 ? 'rare' : 'common', points: newLevel * 10 });
        }
        await user.save();
    } catch (error) { console.error('Erro ao conceder pontos:', error); }
}

async function sendReminderEmail(user, reminder) {
    try {
        if (!user.settings.notifications) return;
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: user.email,
            subject: 'Lembrete - Recuperação+',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #3B82F6;">🌟 Lembrete Motivacional</h2>
                    <p>Olá, ${user.username}!</p>
                    <div style="background-color: #EFF6FF; padding: 20px; border-radius: 8px; margin: 20px 0;">
                        <p style="margin: 0; font-size: 16px; color: #1E40AF;">${reminder.message}</p>
                    </div>
                    <p>Continue firme em sua jornada de recuperação. Cada dia é uma nova oportunidade!</p>
                </div>
            `
        };
        await transporter.sendMail(mailOptions);
        reminder.lastSent = new Date();
        await reminder.save();
    } catch (error) { console.error('Erro ao enviar lembrete por email:', error); }
}

// --- Rotas da API ---
app.get('/api/csrf-token', csrfProtection, (req, res) => res.json({ csrfToken: req.csrfToken() }));

// Autenticação
app.post('/api/auth/register', authLimiter, validate(registerSchema), async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) return res.status(400).json({ error: 'Usuário ou email já existe' });
        const hashedPassword = await bcrypt.hash(password, 12);
        const user = new User({ username, email, password: hashedPassword });
        await user.save();
        const progress = new Progress({ userId: user._id, startDate: new Date(), currentStreak: 0 });
        await progress.save();
        await awardBadge(user._id, { name: 'Bem-vindo!', description: 'Primeira vez na plataforma. Bem-vindo à sua jornada!', category: 'welcome', icon: 'star', rarity: 'common', points: 10 });
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.status(201).json({ message: 'Usuário criado com sucesso', user: { id: user._id, username: user.username, gamification: user.gamification } });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/auth/login', authLimiter, validate(loginSchema), async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ error: 'Credenciais inválidas' });
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(400).json({ error: 'Credenciais inválidas' });
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: 7 * 24 * 60 * 60 * 1000 });
        res.json({ message: 'Login realizado com sucesso', user: { id: user._id, username: user.username, gamification: user.gamification } });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/auth/logout', authenticateToken, (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logout realizado com sucesso' });
});

// Perfil do Usuário
app.get('/api/user/profile', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('-password');
        res.json(user);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/user/profile', authenticateToken, csrfProtection, validate(userProfileSchema), async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(req.userId, req.body, { new: true, runValidators: true }).select('-password');
        res.json(user);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Onboarding
app.post('/api/onboarding/complete', authenticateToken, csrfProtection, validate(onboardingSchema), async (req, res) => {
    try {
        const { profile, initialGoals, preferences } = req.body;
        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
        Object.assign(user.profile, profile);
        if (preferences) Object.assign(user.settings, preferences);
        await user.save();
        if (initialGoals && initialGoals.length > 0) {
            const goals = initialGoals.map(g => ({ userId: req.userId, ...g }));
            await Goal.insertMany(goals);
        }
        await awardBadge(req.userId, { name: 'Primeiro Passo', description: 'Completou o processo de integração com sucesso!', category: 'onboarding', icon: 'check-circle', rarity: 'common', points: 25 });
        res.json({ message: 'Onboarding completado com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Progresso
app.get('/api/progress', authenticateToken, async (req, res) => {
    try {
        const progress = await Progress.findOne({ userId: req.userId });
        if (!progress) return res.status(404).json({ error: 'Progresso não encontrado' });
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentCheckins = await DailyCheckin.find({ userId: req.userId, date: { $gte: thirtyDaysAgo } }).sort({ date: 1 });
        const daysSinceStart = Math.floor((new Date() - progress.startDate) / (1000 * 60 * 60 * 24));
        res.json({ ...progress.toObject(), daysSinceStart, recentCheckins });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/progress/checkin', authenticateToken, csrfProtection, validate(checkinSchema), async (req, res) => {
    try {
        const { mood, triggers, notes, success, copingStrategies, gratitude } = req.body;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const existingCheckin = await DailyCheckin.findOne({ userId: req.userId, date: { $gte: today, $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) } });
        if (existingCheckin) return res.status(400).json({ error: 'Check-in já realizado hoje' });
        const progress = await Progress.findOne({ userId: req.userId });
        const checkin = new DailyCheckin({ userId: req.userId, date: today, mood, triggers: triggers || [], notes, success, copingStrategies: copingStrategies || [], gratitude: gratitude || [] });
        await checkin.save();
        if (success) {
            progress.currentStreak += 1;
            if (progress.currentStreak > progress.longestStreak) progress.longestStreak = progress.currentStreak;
            await checkMilestones(req.userId, progress.currentStreak);
            await awardPoints(req.userId, 10, 'Check-in diário bem-sucedido');
        } else {
            progress.currentStreak = 0;
            progress.totalRelapses += 1;
            progress.lastRelapseDate = today;
            await awardPoints(req.userId, 5, 'Honestidade no check-in');
        }
        await progress.save();
        res.json({ message: 'Check-in realizado com sucesso', progress, checkin });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Metas
app.get('/api/goals', authenticateToken, async (req, res) => {
    try {
        const goals = await Goal.find({ userId: req.userId }).sort({ createdAt: -1 });
        res.json(goals);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/goals', authenticateToken, csrfProtection, validate(goalSchema_validation), async (req, res) => {
    try {
        const goal = new Goal({ userId: req.userId, ...req.body });
        await goal.save();
        await awardPoints(req.userId, 15, 'Criação de nova meta');
        res.status(201).json(goal);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/goals/:id', authenticateToken, csrfProtection, async (req, res) => {
    try {
        const goal = await Goal.findOne({ _id: req.params.id, userId: req.userId });
        if (!goal) return res.status(404).json({ error: 'Meta não encontrada' });
        const oldStatus = goal.status;
        Object.assign(goal, req.body);
        if (req.body.status === 'completed' && oldStatus !== 'completed') {
            goal.completedAt = new Date();
            const points = Math.min(goal.targetDays * 2, 100);
            await awardPoints(req.userId, points, `Meta completada: ${goal.title}`);
            await awardBadge(req.userId, { name: `Meta: ${goal.title}`, description: `Completou a meta de ${goal.targetDays} dias!`, category: 'goal', icon: 'target', rarity: goal.targetDays >= 90 ? 'epic' : 'rare', points });
        }
        await goal.save();
        res.json(goal);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/goals/:id', authenticateToken, csrfProtection, async (req, res) => {
    try {
        const goal = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.userId });
        if (!goal) return res.status(404).json({ error: 'Meta não encontrada' });
        res.json({ message: 'Meta removida com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Diário
app.get('/api/diary', authenticateToken, async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const entries = await Diary.find({ userId: req.userId }).sort({ date: -1 }).limit(limitNum).skip((pageNum - 1) * limitNum);
        const total = await Diary.countDocuments({ userId: req.userId });
        res.json({ entries, totalPages: Math.ceil(total / limitNum), currentPage: pageNum, total });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/diary', authenticateToken, csrfProtection, validate(diarySchema_validation), async (req, res) => {
    try {
        const entry = new Diary({ userId: req.userId, ...req.body });
        await entry.save();
        await awardPoints(req.userId, 8, 'Entrada no diário');
        res.status(201).json(entry);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/diary/:id', authenticateToken, csrfProtection, validate(diarySchema_validation), async (req, res) => {
    try {
        const entry = await Diary.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, { ...req.body, updatedAt: new Date() }, { new: true, runValidators: true });
        if (!entry) return res.status(404).json({ error: 'Entrada de diário não encontrada' });
        res.json(entry);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/diary/:id', authenticateToken, csrfProtection, async (req, res) => {
    try {
        const entry = await Diary.findOneAndDelete({ _id: req.params.id, userId: req.userId });
        if (!entry) return res.status(404).json({ error: 'Entrada de diário não encontrada' });
        res.json({ message: 'Entrada de diário removida com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Relatórios e Avaliações (Endpoint aprimorado com lógica de pontuação)
app.get('/api/assessments', authenticateToken, async (req, res) => {
    try {
        const assessments = await Assessment.find({ userId: req.userId }).sort({ completedAt: -1 });
        res.json(assessments);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/assessments', authenticateToken, csrfProtection, async (req, res) => {
    try {
        const { type, answers } = req.body;
        const questions = getAssessmentQuestions(type);
        let totalScore = 0;
        const completedQuestions = questions.map(q => {
            const userAnswer = answers.find(a => a.id === q.id)?.answer;
            const score = q.options.find(o => o.value === userAnswer)?.score || 0;
            totalScore += score;
            return { questionId: q.id, question: q.text, answer: userAnswer, score };
        });
        let riskLevel = 'low';
        if (totalScore > 15) riskLevel = 'high';
        else if (totalScore > 5) riskLevel = 'medium';
        const recommendations = generateRecommendations(type, totalScore);
        const assessment = new Assessment({ userId: req.userId, type, questions: completedQuestions, totalScore, riskLevel, recommendations });
        await assessment.save();
        await awardPoints(req.userId, 20, 'Avaliação completada');
        res.status(201).json(assessment);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

function getAssessmentQuestions(type) {
    const commonQuestions = [
        { id: uuidv4(), text: 'Com que frequência você pensa em pornografia ou masturbação?', options: [{ value: 'daily', text: 'Diariamente', score: 3 }, { value: 'weekly', text: 'Semanalmente', score: 2 }, { value: 'monthly', text: 'Mensalmente', score: 1 }, { value: 'rarely', text: 'Raramente', score: 0 }] },
        { id: uuidv4(), text: 'Em uma escala de 1 a 5, quão difícil é resistir a um impulso?', options: [{ value: 5, text: 'Muito difícil', score: 5 }, { value: 4, text: 'Difícil', score: 4 }, { value: 3, text: 'Moderado', score: 3 }, { value: 2, text: 'Fácil', score: 2 }, { value: 1, text: 'Muito fácil', score: 1 }] },
        { id: uuidv4(), text: 'Você esconde ou mente sobre seu comportamento?', options: [{ value: 'yes', text: 'Sim', score: 4 }, { value: 'sometimes', text: 'Às vezes', score: 2 }, { value: 'no', text: 'Não', score: 0 }] },
    ];
    return commonQuestions;
}

function generateRecommendations(type, totalScore) {
    const recommendations = [];
    if (totalScore > 15) {
        recommendations.push("Procure apoio profissional: é um passo corajoso e importante. Um terapeuta pode oferecer ferramentas e suporte valiosos.");
    }
    if (totalScore > 10) {
        recommendations.push("Considere participar de grupos de apoio para compartilhar experiências e aprender com outras pessoas na mesma jornada.");
    }
    recommendations.push("Continue registrando seus check-ins e entradas no diário para identificar padrões e gatilhos.");
    recommendations.push("Explore a seção de conteúdo educacional sobre como lidar com gatilhos e gerenciar o estresse.");
    return recommendations;
}

// Lembretes
app.get('/api/reminders', authenticateToken, async (req, res) => {
    try {
        const reminders = await Reminder.find({ userId: req.userId }).sort({ createdAt: -1 });
        res.json(reminders);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/reminders', authenticateToken, csrfProtection, validate(reminderSchema_validation), async (req, res) => {
    try {
        const reminder = new Reminder({ userId: req.userId, ...req.body });
        await reminder.save();
        res.status(201).json(reminder);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/reminders/:id', authenticateToken, csrfProtection, validate(reminderSchema_validation), async (req, res) => {
    try {
        const reminder = await Reminder.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, req.body, { new: true, runValidators: true });
        if (!reminder) return res.status(404).json({ error: 'Lembrete não encontrado' });
        res.json(reminder);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/reminders/:id', authenticateToken, csrfProtection, async (req, res) => {
    try {
        const reminder = await Reminder.findOneAndDelete({ _id: req.params.id, userId: req.userId });
        if (!reminder) return res.status(404).json({ error: 'Lembrete não encontrado' });
        res.json({ message: 'Lembrete removido com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Conteúdo Educacional
app.get('/api/content/educational', async (req, res) => {
    try {
        const { category, type, page = 1, limit = 10 } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        let filter = { published: true };
        if (category) filter.category = category;
        if (type) filter.type = type;
        const content = await Content.find(filter).sort({ publishedAt: -1 }).limit(limitNum).skip((pageNum - 1) * limitNum);
        const total = await Content.countDocuments(filter);
        res.json({ content, totalPages: Math.ceil(total / limitNum), currentPage: pageNum, total });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/content/educational/:id', async (req, res) => {
    try {
        const content = await Content.findById(req.params.id);
        if (!content || !content.published) return res.status(404).json({ error: 'Conteúdo não encontrado' });
        content.viewCount += 1;
        await content.save();
        res.json(content);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Rotas de Administração (apenas admin)
app.post('/api/admin/content', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
    try {
        const content = new Content(req.body);
        await content.save();
        res.status(201).json(content);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/admin/content/:id', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
    try {
        const content = await Content.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!content) return res.status(404).json({ error: 'Conteúdo não encontrado' });
        res.json(content);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/admin/content/:id', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
    try {
        const content = await Content.findByIdAndDelete(req.params.id);
        if (!content) return res.status(404).json({ error: 'Conteúdo não encontrado' });
        res.json({ message: 'Conteúdo removido com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Rotas de Feedback
app.post('/api/feedback', validate(feedbackSchema_validation), async (req, res) => {
    try {
        const feedback = new Feedback({ userId: req.userId || null, ...req.body });
        await feedback.save();
        res.status(201).json({ message: 'Feedback enviado com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Cron Jobs
cron.schedule('0 * * * *', async () => {
    try {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const reminders = await Reminder.find({ active: true, $or: [{ type: 'daily' }, { type: 'weekly', days: currentDay }, { type: 'custom', days: currentDay }] }).populate('userId');
        for (const reminder of reminders) {
            const [reminderHour, reminderMinute] = reminder.time.split(':').map(Number);
            if (currentHour === reminderHour && Math.abs(currentMinute - reminderMinute) <= 5) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (!reminder.lastSent || reminder.lastSent < today) {
                    await sendReminderEmail(reminder.userId, reminder);
                }
            }
        }
    } catch (error) { console.error('Erro no cron job de lembretes:', error); }
});

// Limpeza de dados (diariamente à meia-noite)
cron.schedule('0 0 * * *', async () => {
    try {
        const twoYearsAgo = new Date();
        twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
        await DailyCheckin.deleteMany({ date: { $lt: twoYearsAgo } });
        console.log('Limpeza de dados antigos executada com sucesso.');
    } catch (error) { console.error('Erro na limpeza de dados:', error); }
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
    console.error(err.stack);
    if (err.code === 'EBADCSRFTOKEN') return res.status(403).json({ error: 'Token CSRF inválido' });
    res.status(500).json({ error: 'Erro interno do servidor', message: process.env.NODE_ENV === 'development' ? err.message : 'Algo deu errado' });
});

// Rota 404
//app.use('*', (req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));