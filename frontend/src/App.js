import React, { useState, useEffect, createContext, useContext } from 'react';
import {
    Calendar, Trophy, Target, BookOpen, Edit3, BarChart3, Bell, User, Lock, Mail, Eye, EyeOff,
    Plus, Check, X, Star, Heart, Zap, Award, TrendingUp, Clock, MessageCircle, Settings, LogOut,
    Home, LineChart, CheckCircle, AlertCircle, Info, ChevronLeft, ChevronRight, Filter, Search,
    Send, Trash2, Edit, Save, ArrowRight, Gift, Sparkles
} from 'lucide-react';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip as ChartTooltip, Legend } from 'chart.js';
import { Bar as BarChartJS } from 'react-chartjs-2';

// Configuração da API
const API_BASE_URL = 'http://localhost:3001/api';

// Context para gerenciamento de estado global
const AppContext = createContext();

const AppProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [progress, setProgress] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState([]);

    const addNotification = (notification) => {
        const id = Date.now();
        setNotifications(prev => [...prev, { id, ...notification }]);
        setTimeout(() => {
            setNotifications(prev => prev.filter(n => n.id !== id));
        }, 5000);
    };

    const updateUser = (userData) => setUser(userData);
    const updateProgress = (progressData) => setProgress(progressData);

    return (
        <AppContext.Provider value={{ user, setUser: updateUser, progress, updateProgress, loading, setLoading, notifications, addNotification }}>
            {children}
        </AppContext.Provider>
    );
};

const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) throw new Error('useAppContext must be used within AppProvider');
    return context;
};

// Classe para gerenciar chamadas da API
class APIService {
    static async getCSRFToken() {
        const response = await fetch(`${API_BASE_URL}/csrf-token`, { credentials: 'include' });
        const data = await response.json();
        return data.csrfToken;
    }

    static async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const config = {
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options,
        };
        if (['POST', 'PUT', 'DELETE'].includes(options.method)) {
            const csrfToken = await this.getCSRFToken();
            if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken;
        }
        const response = await fetch(url, config);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Erro na requisição');
        return data;
    }

    static login(email, password) { return this.request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); }
    static register(username, email, password) { return this.request('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) }); }
    static logout() { return this.request('/auth/logout', { method: 'POST' }); }
    static getUserProfile() { return this.request('/user/profile'); }
    static updateUserProfile(profileData) { return this.request('/user/profile', { method: 'PUT', body: JSON.stringify(profileData) }); }
    static completeOnboarding(data) { return this.request('/onboarding/complete', { method: 'POST', body: JSON.stringify(data) }); }
    static getDashboardStats() { return this.request('/dashboard/stats'); }
    static getProgress() { return this.request('/progress'); }
    static checkin(data) { return this.request('/progress/checkin', { method: 'POST', body: JSON.stringify(data) }); }
    static getGoals() { return this.request('/goals'); }
    static createGoal(goalData) { return this.request('/goals', { method: 'POST', body: JSON.stringify(goalData) }); }
    static updateGoal(id, goalData) { return this.request(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(goalData) }); }
    static deleteGoal(id) { return this.request(`/goals/${id}`, { method: 'DELETE' }); }
    static getBadges() { return this.request('/badges'); }
    static getDiaryEntries(page = 1, limit = 10) { return this.request(`/diary?page=${page}&limit=${limit}`); }
    static createDiaryEntry(entryData) { return this.request('/diary', { method: 'POST', body: JSON.stringify(entryData) }); }
    static updateDiaryEntry(id, entryData) { return this.request(`/diary/${id}`, { method: 'PUT', body: JSON.stringify(entryData) }); }
    static deleteDiaryEntry(id) { return this.request(`/diary/${id}`, { method: 'DELETE' }); }
    static getAssessments() { return this.request('/assessments'); }
    static createAssessment(assessmentData) { return this.request('/assessments', { method: 'POST', body: JSON.stringify(assessmentData) }); }
    static getEducationalContent(params = {}) { const queryString = new URLSearchParams(params).toString(); return this.request(`/content/educational${queryString ? '?' + queryString : ''}`); }
    static getContentById(id) { return this.request(`/content/educational/${id}`); }
    static getReminders() { return this.request('/reminders'); }
    static createReminder(reminderData) { return this.request('/reminders', { method: 'POST', body: JSON.stringify(reminderData) }); }
    static updateReminder(id, reminderData) { return this.request(`/reminders/${id}`, { method: 'PUT', body: JSON.stringify(reminderData) }); }
    static deleteReminder(id) { return this.request(`/reminders/${id}`, { method: 'DELETE' }); }
    static sendFeedback(feedbackData) { return this.request('/feedback', { method: 'POST', body: JSON.stringify(feedbackData) }); }
}

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, ChartTooltip, Legend);

// --- Componentes Aprimorados ---

const TagInput = ({ label, placeholder, tags, onAddTag, onRemoveTag, tagColor = 'blue' }) => {
    const [inputValue, setInputValue] = useState('');
    const handleKeyPress = (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const value = inputValue.trim();
            if (value && !tags.includes(value)) { onAddTag(value); setInputValue(''); }
        }
    };
    const colorClasses = {
        red: 'bg-red-100 text-red-700',
        blue: 'bg-blue-100 text-blue-700',
        green: 'bg-green-100 text-green-700',
        purple: 'bg-purple-100 text-purple-700'
    };
    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <input type="text" value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={handleKeyPress}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" placeholder={placeholder} />
            <div className="flex flex-wrap gap-2 mt-2">
                {tags.map((tag, index) => (
                    <span key={index} className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${colorClasses[tagColor]}`}>
                        {tag}
                        <button type="button" onClick={() => onRemoveTag(index)} className="hover:text-red-700" aria-label={`Remover tag ${tag}`}>
                            <X className="w-3 h-3" />
                        </button>
                    </span>
                ))}
            </div>
        </div>
    );
};

const Reminders = () => {
    const [reminders, setReminders] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [editingReminder, setEditingReminder] = useState(null);
    const [newReminder, setNewReminder] = useState({
        type: 'daily', message: '', time: '09:00', days: [], active: true
    });
    const { addNotification } = useAppContext();

    useEffect(() => { loadReminders(); }, []);

    const loadReminders = async () => {
        try { const data = await APIService.getReminders(); setReminders(data); }
        catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar lembretes' }); }
    };
    const handleCreateReminder = async (e) => {
        e.preventDefault();
        try {
            if (editingReminder) { await APIService.updateReminder(editingReminder._id, newReminder); addNotification({ type: 'success', message: 'Lembrete atualizado com sucesso!' }); }
            else { await APIService.createReminder(newReminder); addNotification({ type: 'success', message: 'Lembrete criado com sucesso!' }); }
            setShowForm(false); setEditingReminder(null); setNewReminder({ type: 'daily', message: '', time: '09:00', days: [], active: true });
            loadReminders();
        } catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const handleDeleteReminder = async (id) => {
        if (window.confirm('Tem certeza que deseja excluir este lembrete?')) {
            try { await APIService.deleteReminder(id); addNotification({ type: 'success', message: 'Lembrete excluído com sucesso!' }); loadReminders(); }
            catch (error) { addNotification({ type: 'error', message: error.message }); }
        }
    };
    const handleEditReminder = (reminder) => {
        setEditingReminder(reminder);
        setNewReminder({ type: reminder.type, message: reminder.message, time: reminder.time, days: reminder.days || [], active: reminder.active });
        setShowForm(true);
    };
    const toggleReminderActive = async (reminder) => {
        try { await APIService.updateReminder(reminder._id, { active: !reminder.active }); addNotification({ type: 'success', message: reminder.active ? 'Lembrete pausado' : 'Lembrete ativado' }); loadReminders(); }
        catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const daysOfWeek = [
        { id: 'monday', name: 'Segunda' }, { id: 'tuesday', name: 'Terça' }, { id: 'wednesday', name: 'Quarta' },
        { id: 'thursday', name: 'Quinta' }, { id: 'friday', name: 'Sexta' }, { id: 'saturday', name: 'Sábado' },
        { id: 'sunday', name: 'Domingo' }
    ];
    const toggleDay = (dayId) => {
        const days = newReminder.days.includes(dayId) ? newReminder.days.filter(d => d !== dayId) : [...newReminder.days, dayId];
        setNewReminder({ ...newReminder, days });
    };
    const predefinedMessages = [
        "Lembre-se: você é mais forte do que pensa! 💪", "Cada dia limpo é uma vitória. Continue assim! 🌟",
        "Hora da meditação! Respire fundo e encontre sua paz interior. 🧘‍♂️",
        "Que tal fazer uma atividade física hoje? Seu corpo agradece! 🏃‍♀️",
        "Momento de gratidão: liste 3 coisas pelas quais é grato hoje. 🙏",
        "Você está progredindo! Pequenos passos levam a grandes conquistas. 🚀"
    ];

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 mb-2">Lembretes</h1>
                    <p className="text-gray-600">Configure lembretes para te manter motivado</p>
                </div>
                <button
                    onClick={() => { setShowForm(true); setEditingReminder(null); setNewReminder({ type: 'daily', message: '', time: '09:00', days: [], active: true }); }}
                    className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" /> Novo Lembrete
                </button>
            </div>
            <div className="grid gap-4">
                {reminders.map((reminder) => (
                    <div key={reminder._id} className="bg-white rounded-xl p-6 shadow-sm border">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <Bell className={`w-5 h-5 ${reminder.active ? 'text-blue-500' : 'text-gray-400'}`} />
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                        reminder.type === 'daily' ? 'bg-green-100 text-green-700' :
                                        reminder.type === 'weekly' ? 'bg-blue-100 text-blue-700' :
                                        'bg-purple-100 text-purple-700'
                                    }`}>
                                        {reminder.type === 'daily' ? 'Diário' : reminder.type === 'weekly' ? 'Semanal' : 'Personalizado'}
                                    </span>
                                    <span className="text-sm text-gray-500">{reminder.time}</span>
                                    <span className={`px-2 py-1 rounded-full text-xs ${reminder.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                        {reminder.active ? 'Ativo' : 'Pausado'}
                                    </span>
                                </div>
                                <p className="text-gray-800 mb-3">{reminder.message}</p>
                                {reminder.days && reminder.days.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {reminder.days.map(day => (
                                            <span key={day} className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                                                {daysOfWeek.find(d => d.id === day)?.name}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={() => toggleReminderActive(reminder)} className={`p-2 rounded-lg ${reminder.active ? 'text-gray-500 hover:text-gray-700' : 'text-green-500 hover:text-green-700'}`} title={reminder.active ? 'Pausar lembrete' : 'Ativar lembrete'}>
                                    {reminder.active ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                                </button>
                                <button onClick={() => handleEditReminder(reminder)} className="p-2 text-blue-500 hover:text-blue-700 rounded-lg" title="Editar lembrete">
                                    <Edit className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleDeleteReminder(reminder._id)} className="p-2 text-red-500 hover:text-red-700 rounded-lg" title="Excluir lembrete">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            {reminders.length === 0 && (<div className="text-center py-12">
                <Bell className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-800 mb-2">Nenhum lembrete configurado</h3>
                <p className="text-gray-600 mb-4">Crie lembretes para te manter motivado em sua jornada!</p>
            </div>)}
            {showForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold mb-4">{editingReminder ? 'Editar Lembrete' : 'Novo Lembrete'}</h2>
                        <form onSubmit={handleCreateReminder} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de lembrete</label>
                                <select value={newReminder.type} onChange={(e) => setNewReminder({ ...newReminder, type: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="daily">Diário</option> <option value="weekly">Semanal</option> <option value="custom">Personalizado</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Mensagem do lembrete</label>
                                <textarea value={newReminder.message} onChange={(e) => setNewReminder({ ...newReminder, message: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" rows="3" placeholder="Digite sua mensagem motivacional..." required maxLength="300" />
                                <div className="text-right text-sm text-gray-500 mt-1">{newReminder.message.length}/300</div>
                                <div className="mt-2">
                                    <p className="text-sm text-gray-600 mb-2">Sugestões de mensagens:</p>
                                    <div className="grid grid-cols-1 gap-1">
                                        {predefinedMessages.map((msg, index) => (
                                            <button key={index} type="button" onClick={() => setNewReminder({ ...newReminder, message: msg })}
                                                className="text-left p-2 text-sm text-blue-600 hover:bg-blue-50 rounded border-l-2 border-blue-200">
                                                {msg}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Horário</label>
                                <input type="time" value={newReminder.time} onChange={(e) => setNewReminder({ ...newReminder, time: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" required />
                            </div>
                            {(newReminder.type === 'weekly' || newReminder.type === 'custom') && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Dias da semana</label>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                        {daysOfWeek.map(day => (
                                            <button key={day.id} type="button" onClick={() => toggleDay(day.id)}
                                                className={`p-2 rounded-lg border text-sm font-medium transition-colors ${
                                                    newReminder.days.includes(day.id) ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700 hover:border-blue-300'
                                                }`}>
                                                {day.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="flex items-center gap-3">
                                <input type="checkbox" id="active" checked={newReminder.active} onChange={(e) => setNewReminder({ ...newReminder, active: e.target.checked })}
                                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500" />
                                <label htmlFor="active" className="text-sm font-medium text-gray-700">Lembrete ativo</label>
                            </div>
                            <div className="flex space-x-3 mt-6">
                                <button type="button" onClick={() => setShowForm(false)}
                                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">Cancelar</button>
                                <button type="submit" className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">
                                    {editingReminder ? 'Atualizar' : 'Criar'} Lembrete
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// Componente de Dashboard aprimorado
const Dashboard = ({ user }) => {
    const [stats, setStats] = useState(null);
    const [checkinData, setCheckinData] = useState({ mood: 5, triggers: [], notes: '', success: true, copingStrategies: [], gratitude: [] });
    const [showCheckin, setShowCheckin] = useState(false);
    const [loading, setLoading] = useState(true);
    const { addNotification, updateProgress } = useAppContext();

    useEffect(() => { loadDashboardData(); }, []);

    const loadDashboardData = async () => {
        try { const data = await APIService.getDashboardStats(); setStats(data); updateProgress(data.progress); }
        catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar dados do dashboard' }); }
        finally { setLoading(false); }
    };
    const handleCheckin = async () => {
        try { await APIService.checkin(checkinData); setShowCheckin(false); addNotification({ type: 'success', message: 'Check-in realizado com sucesso!' }); loadDashboardData(); }
        catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const addTag = (field, value) => { if (value && !checkinData[field].includes(value)) setCheckinData(prev => ({ ...prev, [field]: [...prev[field], value] })); };
    const removeTag = (field, index) => setCheckinData(prev => ({ ...prev, [field]: prev[field].filter((_, i) => i !== index) }));
    const motivationalQuotes = [
        "Cada dia limpo é uma vitória que merece ser celebrada.", "Você é mais forte do que seus impulsos.",
        "O progresso, não a perfeição, é o objetivo.", "Cada momento de resistência te torna mais forte."
    ];
    const todayQuote = motivationalQuotes[new Date().getDate() % motivationalQuotes.length];
    if (loading) return (<div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>);
    const moodChartData = stats?.recentCheckins?.map(checkin => ({
        date: new Date(checkin.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        mood: checkin.mood, success: checkin.success ? 1 : 0
    })) || [];
    const progressData = [
        { name: 'Sequência Atual', value: stats?.progress?.currentStreak || 0, color: '#3B82F6' },
        { name: 'Melhor Sequência', value: stats?.progress?.longestStreak || 0, color: '#10B981' },
        { name: 'Total de Metas', value: stats?.totalGoals || 0, color: '#8B5CF6' },
        { name: 'Metas Completadas', value: stats?.completedGoals || 0, color: '#F59E0B' }
    ];
    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-6 text-white">
                <div className="flex items-center justify-between">
                    <div className="flex-1">
                        <h1 className="text-2xl font-bold mb-2">Olá, {user.profile?.firstName || user.username}! 👋</h1>
                        <p className="text-blue-100 mb-4">{todayQuote}</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="text-center"><div className="text-3xl font-bold">{stats?.progress?.currentStreak || 0}</div><div className="text-blue-100 text-sm">dias limpo</div></div>
                            <div className="text-center"><div className="text-3xl font-bold">{stats?.progress?.longestStreak || 0}</div><div className="text-blue-100 text-sm">melhor sequência</div></div>
                            <div className="text-center"><div className="text-3xl font-bold">{user.gamification?.level || 1}</div><div className="text-blue-100 text-sm">nível</div></div>
                            <div className="text-center"><div className="text-3xl font-bold">{user.gamification?.points || 0}</div><div className="text-blue-100 text-sm">pontos</div></div>
                        </div>
                    </div>
                    <button onClick={() => setShowCheckin(true)} className="bg-white text-blue-600 px-6 py-3 rounded-lg font-medium hover:bg-blue-50 transition-colors flex items-center gap-2">
                        <CheckCircle className="w-5 h-5" /> Check-in Diário
                    </button>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Humor dos Últimos 30 Dias</h3>
                    {moodChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={200}>
                            <RechartsLineChart data={moodChartData}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="date" /> <YAxis domain={[1, 10]} /> <Tooltip />
                                <Line type="monotone" dataKey="mood" stroke="#3B82F6" strokeWidth={2} dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }} />
                            </RechartsLineChart>
                        </ResponsiveContainer>
                    ) : (<div className="text-center py-8 text-gray-500"><BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" /><p>Faça check-ins para ver seu gráfico de humor</p></div>)}
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Estatísticas Gerais</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={progressData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" /> <YAxis /> <Tooltip /> <Bar dataKey="value" fill="#3B82F6" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <div className="flex items-center justify-between mb-4">
                        <Trophy className="text-yellow-500 w-8 h-8" /><span className="text-2xl font-bold text-gray-800">{stats?.totalBadges || 0}</span>
                    </div>
                    <p className="text-gray-600">Conquistas</p>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <div className="flex items-center justify-between mb-4">
                        <Edit3 className="text-purple-500 w-8 h-8" /><span className="text-2xl font-bold text-gray-800">{stats?.totalDiaryEntries || 0}</span>
                    </div>
                    <p className="text-gray-600">Entradas no diário</p>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <div className="flex items-center justify-between mb-4">
                        <Heart className="text-red-500 w-8 h-8" /><span className="text-2xl font-bold text-gray-800">
                            {stats?.avgMood ? stats.avgMood.toFixed(1) : '0.0'}
                        </span>
                    </div>
                    <p className="text-gray-600">Humor médio (7 dias)</p>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <div className="flex items-center justify-between mb-4">
                        <Target className="text-blue-500 w-8 h-8" /><span className="text-2xl font-bold text-gray-800">
                            {stats?.totalGoals > 0 ? Math.round((stats.completedGoals / stats.totalGoals) * 100) : 0}%
                        </span>
                    </div>
                    <p className="text-gray-600">Taxa de sucesso</p>
                </div>
            </div>
            {showCheckin && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold mb-4">Check-in Diário</h2>
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Como você se sente hoje? (1-10)</label>
                                <input type="range" min="1" max="10" value={checkinData.mood} onChange={(e) => setCheckinData({ ...checkinData, mood: parseInt(e.target.value) })}
                                    className="w-full" />
                                <div className="flex justify-between text-sm text-gray-500 mt-1">
                                    <span>Muito mal</span> <span className="font-medium text-lg">{checkinData.mood}/10</span> <span>Excelente</span>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Status do dia</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <button onClick={() => setCheckinData({ ...checkinData, success: true })}
                                        className={`p-4 rounded-lg border-2 transition-colors ${checkinData.success ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-300 hover:border-green-300'}`}>
                                        <CheckCircle className="w-6 h-6 mx-auto mb-2" /><span className="block font-medium">Dia limpo</span>
                                    </button>
                                    <button onClick={() => setCheckinData({ ...checkinData, success: false })}
                                        className={`p-4 rounded-lg border-2 transition-colors ${!checkinData.success ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-300 hover:border-red-300'}`}>
                                        <X className="w-6 h-6 mx-auto mb-2" /><span className="block font-medium">Recaída</span>
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <TagInput label="Gatilhos identificados" placeholder="Digite um gatilho e pressione Enter" tags={checkinData.triggers}
                                    onAddTag={(tag) => addTag('triggers', tag)} onRemoveTag={(index) => removeTag('triggers', index)} tagColor="red" />
                                <TagInput label="Estratégias usadas" placeholder="Digite uma estratégia e pressione Enter" tags={checkinData.copingStrategies}
                                    onAddTag={(tag) => addTag('copingStrategies', tag)} onRemoveTag={(index) => removeTag('copingStrategies', index)} tagColor="blue" />
                            </div>
                            <TagInput label="Gratidão" placeholder="Digite algo pelo que é grato e pressione Enter" tags={checkinData.gratitude}
                                onAddTag={(tag) => addTag('gratitude', tag)} onRemoveTag={(index) => removeTag('gratitude', index)} tagColor="green" />
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Notas do dia (opcional)</label>
                                <textarea value={checkinData.notes} onChange={(e) => setCheckinData({ ...checkinData, notes: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" rows="3" placeholder="Como foi seu dia? Algum desafio ou vitória?" maxLength="1000" />
                                <div className="text-right text-sm text-gray-500 mt-1">{checkinData.notes.length}/1000</div>
                            </div>
                        </div>
                        <div className="flex space-x-3 mt-6">
                            <button onClick={() => setShowCheckin(false)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">Cancelar</button>
                            <button onClick={handleCheckin} className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600">Confirmar Check-in</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Componente de Goals
const Goals = () => {
    const [goals, setGoals] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [newGoal, setNewGoal] = useState({ title: '', description: '', targetDays: 7, category: 'streak' });
    const { addNotification } = useAppContext();

    useEffect(() => { loadGoals(); }, []);

    const loadGoals = async () => {
        try { const data = await APIService.getGoals(); setGoals(data); }
        catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar metas' }); }
    };
    const handleCreateGoal = async (e) => {
        e.preventDefault();
        try { await APIService.createGoal(newGoal); setShowForm(false); setNewGoal({ title: '', description: '', targetDays: 7, category: 'streak' }); addNotification({ type: 'success', message: 'Meta criada com sucesso!' }); loadGoals(); }
        catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const handleUpdateStatus = async (id, status) => {
        try { await APIService.updateGoal(id, { status }); addNotification({ type: 'success', message: `Meta atualizada para "${status}"!` }); loadGoals(); }
        catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const handleDeleteGoal = async (id) => {
        if (window.confirm('Tem certeza que deseja excluir esta meta?')) {
            try { await APIService.deleteGoal(id); addNotification({ type: 'success', message: 'Meta removida com sucesso!' }); loadGoals(); }
            catch (error) { addNotification({ type: 'error', message: error.message }); }
        }
    };
    const getStatusColors = (status) => {
        switch (status) {
            case 'active': return 'bg-blue-100 text-blue-700';
            case 'completed': return 'bg-green-100 text-green-700';
            case 'failed': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 mb-2">Metas</h1>
                    <p className="text-gray-600">Defina e acompanhe seus objetivos de recuperação</p>
                </div>
                <button onClick={() => setShowForm(true)} className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Nova Meta
                </button>
            </div>
            <div className="grid gap-4">
                {goals.length > 0 ? goals.map(goal => (
                    <div key={goal._id} className="bg-white rounded-xl p-6 shadow-sm border">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColors(goal.status)}`}>{goal.status}</span>
                                    <span className="text-sm text-gray-500">Alvo: {goal.targetDays} dias</span>
                                </div>
                                <h3 className="text-lg font-bold text-gray-800 mb-1">{goal.title}</h3>
                                <p className="text-gray-600 text-sm mb-3">{goal.description}</p>
                                {goal.status === 'active' && (
                                    <div className="flex gap-2">
                                        <button onClick={() => handleUpdateStatus(goal._id, 'completed')} className="text-green-500 hover:text-green-700 flex items-center gap-1 text-sm">
                                            <Check className="w-4 h-4" /> Marcar como concluída
                                        </button>
                                        <button onClick={() => handleUpdateStatus(goal._id, 'failed')} className="text-red-500 hover:text-red-700 flex items-center gap-1 text-sm">
                                            <X className="w-4 h-4" /> Marcar como falhada
                                        </button>
                                    </div>
                                )}
                            </div>
                            <button onClick={() => handleDeleteGoal(goal._id)} className="p-2 text-red-500 hover:text-red-700 rounded-lg" title="Excluir meta"><Trash2 className="w-4 h-4" /></button>
                        </div>
                    </div>
                )) : (<div className="text-center py-12"><Target className="w-16 h-16 text-gray-300 mx-auto mb-4" /><h3 className="text-lg font-medium text-gray-800 mb-2">Nenhuma meta criada</h3><p className="text-gray-600 mb-4">Comece sua jornada definindo seu primeiro objetivo!</p></div>)}
            </div>
            {showForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold mb-4">Nova Meta</h2>
                        <form onSubmit={handleCreateGoal} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Título da meta</label>
                                <input type="text" value={newGoal.title} onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg" required />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Dias alvo</label>
                                <input type="number" value={newGoal.targetDays} onChange={(e) => setNewGoal({ ...newGoal, targetDays: parseInt(e.target.value) })}
                                    className="w-full p-3 border border-gray-300 rounded-lg" min="1" required />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Descrição</label>
                                <textarea value={newGoal.description} onChange={(e) => setNewGoal({ ...newGoal, description: e.target.value })}
                                    className="w-full p-3 border border-gray-300 rounded-lg" rows="3" />
                            </div>
                            <div className="flex space-x-3 mt-6">
                                <button type="button" onClick={() => setShowForm(false)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg">Cancelar</button>
                                <button type="submit" className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg">Criar Meta</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// Componente de Badges
const Badges = () => {
    const [badges, setBadges] = useState([]);
    const [loading, setLoading] = useState(true);
    const { addNotification } = useAppContext();

    useEffect(() => { loadBadges(); }, []);

    const loadBadges = async () => {
        try { const data = await APIService.getBadges(); setBadges(data); }
        catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar conquistas' }); }
        finally { setLoading(false); }
    };
    if (loading) return (<div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>);
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800 mb-2">Conquistas</h1>
                <p className="text-gray-600">Seu mural de honra com todas as conquistas alcançadas</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {badges.length > 0 ? badges.map(badge => (
                    <div key={badge._id} className="bg-white rounded-xl p-6 shadow-sm border text-center">
                        <div className={`p-4 rounded-full mx-auto w-16 h-16 flex items-center justify-center mb-4 ${
                            badge.rarity === 'common' ? 'bg-gray-200 text-gray-700' :
                            badge.rarity === 'rare' ? 'bg-blue-200 text-blue-700' :
                            badge.rarity === 'epic' ? 'bg-purple-200 text-purple-700' :
                            'bg-yellow-200 text-yellow-700'
                        }`}>
                            <Award className="w-8 h-8" />
                        </div>
                        <h3 className="font-bold text-gray-800">{badge.name}</h3>
                        <p className="text-sm text-gray-600 mt-1">{badge.description}</p>
                        <span className="mt-3 inline-block px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">{new Date(badge.earnedAt).toLocaleDateString()}</span>
                    </div>
                )) : (<div className="text-center py-12 col-span-full"><Trophy className="w-16 h-16 text-gray-300 mx-auto mb-4" /><h3 className="text-lg font-medium text-gray-800 mb-2">Nenhuma conquista ainda</h3><p className="text-gray-600 mb-4">Continue seu progresso para desbloquear conquistas e badges!</p></div>)}
            </div>
        </div>
    );
};

// Componente de Diário
const Diary = () => {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [showForm, setShowForm] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [newEntry, setNewEntry] = useState({ title: '', content: '', mood: 5, triggers: [], copingStrategies: [], gratitude: [] });
    const { addNotification } = useAppContext();

    useEffect(() => { loadEntries(); }, [page]);

    const loadEntries = async () => {
        setLoading(true);
        try {
            const data = await APIService.getDiaryEntries(page);
            setEntries(data.entries);
            setTotalPages(data.totalPages);
        } catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar diário' }); }
        finally { setLoading(false); }
    };
    const handleSaveEntry = async (e) => {
        e.preventDefault();
        try {
            if (editingEntry) { await APIService.updateDiaryEntry(editingEntry._id, newEntry); addNotification({ type: 'success', message: 'Entrada atualizada!' }); }
            else { await APIService.createDiaryEntry(newEntry); addNotification({ type: 'success', message: 'Entrada salva!' }); }
            setShowForm(false); setEditingEntry(null); setNewEntry({ title: '', content: '', mood: 5, triggers: [], copingStrategies: [], gratitude: [] });
            loadEntries();
        } catch (error) { addNotification({ type: 'error', message: error.message }); }
    };
    const handleDeleteEntry = async (id) => {
        if (window.confirm('Tem certeza que deseja excluir esta entrada?')) {
            try { await APIService.deleteDiaryEntry(id); addNotification({ type: 'success', message: 'Entrada excluída!' }); loadEntries(); }
            catch (error) { addNotification({ type: 'error', message: error.message }); }
        }
    };
    const handleEditEntry = (entry) => {
        setEditingEntry(entry);
        setNewEntry({ title: entry.title, content: entry.content, mood: entry.mood, triggers: entry.triggers, copingStrategies: entry.copingStrategies, gratitude: entry.gratitude });
        setShowForm(true);
    };
    const addTag = (field, value) => { if (value && !newEntry[field].includes(value)) setNewEntry(prev => ({ ...prev, [field]: [...prev[field], value] })); };
    const removeTag = (field, index) => setNewEntry(prev => ({ ...prev, [field]: prev[field].filter((_, i) => i !== index) }));
    if (loading) return (<div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>);
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 mb-2">Diário Pessoal</h1>
                    <p className="text-gray-600">Registre seus pensamentos, gatilhos e sentimentos</p>
                </div>
                <button onClick={() => { setShowForm(true); setEditingEntry(null); }} className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Nova Entrada
                </button>
            </div>
            <div className="space-y-4">
                {entries.length > 0 ? entries.map(entry => (
                    <div key={entry._id} className="bg-white rounded-xl p-6 shadow-sm border">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">{entry.title || `Entrada de ${new Date(entry.date).toLocaleDateString()}`}</h3>
                                <p className="text-sm text-gray-500">{new Date(entry.createdAt).toLocaleString()}</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => handleEditEntry(entry)} className="p-2 text-blue-500 hover:text-blue-700 rounded-lg" title="Editar"><Edit className="w-4 h-4" /></button>
                                <button onClick={() => handleDeleteEntry(entry._id)} className="p-2 text-red-500 hover:text-red-700 rounded-lg" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                            </div>
                        </div>
                        <div className="prose max-w-none text-gray-700">
                            <p>{entry.content}</p>
                        </div>
                    </div>
                )) : (<div className="text-center py-12"><Edit3 className="w-16 h-16 text-gray-300 mx-auto mb-4" /><h3 className="text-lg font-medium text-gray-800 mb-2">Nenhuma entrada no diário</h3><p className="text-gray-600 mb-4">Escreva sobre seu dia para começar a identificar padrões e sentimentos.</p></div>)}
            </div>
            {totalPages > 1 && (
                <div className="flex justify-center gap-4 mt-8">
                    <button onClick={() => setPage(page - 1)} disabled={page === 1} className="p-2 rounded-lg text-gray-600 border disabled:opacity-50"><ChevronLeft className="w-5 h-5" /></button>
                    <span className="text-gray-700 font-medium self-center">Página {page} de {totalPages}</span>
                    <button onClick={() => setPage(page + 1)} disabled={page === totalPages} className="p-2 rounded-lg text-gray-600 border disabled:opacity-50"><ChevronRight className="w-5 h-5" /></button>
                </div>
            )}
            {showForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <h2 className="text-xl font-bold mb-4">{editingEntry ? 'Editar Entrada' : 'Nova Entrada'}</h2>
                        <form onSubmit={handleSaveEntry} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Título (opcional)</label>
                                <input type="text" value={newEntry.title} onChange={(e) => setNewEntry({ ...newEntry, title: e.target.value })} className="w-full p-3 border border-gray-300 rounded-lg" maxLength="200" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Conteúdo *</label>
                                <textarea value={newEntry.content} onChange={(e) => setNewEntry({ ...newEntry, content: e.target.value })} className="w-full p-3 border border-gray-300 rounded-lg" rows="6" required minLength="10" maxLength="5000" />
                                <div className="text-right text-sm text-gray-500 mt-1">{newEntry.content.length}/5000</div>
                            </div>
                            <TagInput label="Gatilhos" placeholder="Digite um gatilho e pressione Enter" tags={newEntry.triggers} onAddTag={(tag) => addTag('triggers', tag)} onRemoveTag={(index) => removeTag('triggers', index)} tagColor="red" />
                            <TagInput label="Estratégias" placeholder="Digite uma estratégia e pressione Enter" tags={newEntry.copingStrategies} onAddTag={(tag) => addTag('copingStrategies', tag)} onRemoveTag={(index) => removeTag('copingStrategies', index)} tagColor="blue" />
                            <div className="flex space-x-3 mt-6">
                                <button type="button" onClick={() => setShowForm(false)} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg">Cancelar</button>
                                <button type="submit" className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg">Salvar Entrada</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// Componente de Relatórios (com gráfico de barra para gatilhos mais comuns)
const Reports = () => {
    const [assessments, setAssessments] = useState([]);
    const [progressStats, setProgressStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const { addNotification } = useAppContext();

    useEffect(() => { loadReports(); }, []);

    const loadReports = async () => {
        try {
            const [assessmentsData, progressData] = await Promise.all([
                APIService.getAssessments(),
                APIService.getProgress()
            ]);
            setAssessments(assessmentsData);
            setProgressStats(progressData);
        } catch (error) {
            addNotification({ type: 'error', message: 'Erro ao carregar relatórios' });
        } finally {
            setLoading(false);
        }
    };
    if (loading) return (<div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>);
    const allTriggers = (progressStats?.recentCheckins || []).flatMap(c => c.triggers);
    const triggerCounts = allTriggers.reduce((acc, trigger) => {
        acc[trigger] = (acc[trigger] || 0) + 1;
        return acc;
    }, {});
    const mostCommonTriggers = Object.entries(triggerCounts).sort(([, a], [, b]) => b - a).slice(0, 5);
    const triggerChartData = {
        labels: mostCommonTriggers.map(([label]) => label),
        datasets: [{ label: 'Frequência', data: mostCommonTriggers.map(([, data]) => data), backgroundColor: '#3B82F6' }]
    };
    const triggerChartOptions = {
        responsive: true,
        plugins: { legend: { display: false }, title: { display: true, text: 'Gatilhos mais frequentes' } },
        scales: { y: { beginAtZero: true } }
    };
    const totalRelapses = progressStats?.totalRelapses || 0;
    const daysSinceStart = progressStats?.daysSinceStart || 1;
    const relapseRate = totalRelapses > 0 ? ((totalRelapses / daysSinceStart) * 100).toFixed(2) : 0;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800 mb-2">Relatórios e Análises</h1>
                <p className="text-gray-600">Entenda seu progresso através de dados e estatísticas</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Gatilhos Mais Comuns</h3>
                    {mostCommonTriggers.length > 0 ? (
                        <div className="h-64">
                            <BarChartJS data={triggerChartData} options={triggerChartOptions} />
                        </div>
                    ) : (<div className="text-center py-8 text-gray-500"><BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" /><p>Faça check-ins para rastrear seus gatilhos</p></div>)}
                </div>
                <div className="bg-white rounded-xl p-6 shadow-sm border">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">Estatísticas de Recuperação</h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
                            <span className="text-gray-600 font-medium">Total de Recaídas:</span>
                            <span className="text-lg font-bold text-gray-800">{totalRelapses}</span>
                        </div>
                        <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
                            <span className="text-gray-600 font-medium">Taxa de Recaída:</span>
                            <span className="text-lg font-bold text-gray-800">{relapseRate}%</span>
                        </div>
                    </div>
                </div>
            </div>
            <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Avaliações de Progresso</h3>
                <div className="space-y-4">
                    {assessments.length > 0 ? assessments.map(assessment => (
                        <div key={assessment._id} className="bg-white rounded-xl p-6 shadow-sm border">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h4 className="font-bold text-gray-800">Avaliação {assessment.type}</h4>
                                    <p className="text-sm text-gray-500">Concluída em {new Date(assessment.completedAt).toLocaleDateString()}</p>
                                </div>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    assessment.riskLevel === 'low' ? 'bg-green-100 text-green-700' :
                                    assessment.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                    'bg-red-100 text-red-700'
                                }`}>Risco: {assessment.riskLevel}</span>
                            </div>
                            <h5 className="font-semibold text-gray-700 mt-4 mb-2">Recomendações:</h5>
                            <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                                {assessment.recommendations.map((rec, index) => <li key={index}>{rec}</li>)}
                            </ul>
                        </div>
                    )) : (<div className="text-center py-12"><CheckCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" /><h3 className="text-lg font-medium text-gray-800 mb-2">Nenhuma avaliação encontrada</h3><p className="text-gray-600 mb-4">Faça sua primeira avaliação para obter um relatório detalhado!</p></div>)}
                </div>
            </div>
        </div>
    );
};

// Componente de Conteúdo Educacional
const Educational = () => {
    const [content, setContent] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const { addNotification } = useAppContext();

    const categories = ['all', 'fundamentals', 'techniques', 'recovery', 'motivation'];

    useEffect(() => { loadContent(); }, [page, selectedCategory]);

    const loadContent = async () => {
        setLoading(true);
        try {
            const params = { page, limit: 10 };
            if (selectedCategory !== 'all') params.category = selectedCategory;
            const data = await APIService.getEducationalContent(params);
            setContent(data.content);
            setTotalPages(data.totalPages);
        } catch (error) { addNotification({ type: 'error', message: 'Erro ao carregar conteúdo' }); }
        finally { setLoading(false); }
    };
    if (loading) return (<div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>);
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800 mb-2">Conteúdo Educacional</h1>
                <p className="text-gray-600">Recursos para ajudá-lo a entender e superar o vício</p>
            </div>
            <div className="flex gap-2 flex-wrap">
                {categories.map(cat => (
                    <button key={cat} onClick={() => { setSelectedCategory(cat); setPage(1); }}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                            selectedCategory === cat ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        }`}>
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </button>
                ))}
            </div>
            <div className="grid gap-4">
                {content.length > 0 ? content.map(item => (
                    <div key={item._id} className="bg-white rounded-xl p-6 shadow-sm border">
                        <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-lg flex-shrink-0 ${
                                item.type === 'article' ? 'bg-blue-100 text-blue-700' :
                                item.type === 'video' ? 'bg-red-100 text-red-700' :
                                'bg-green-100 text-green-700'
                            }`}>
                                {item.type === 'article' && <BookOpen className="w-5 h-5" />}
                                {item.type === 'video' && <Play className="w-5 h-5" />}
                                {item.type === 'exercise' && <Heart className="w-5 h-5" />}
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-lg text-gray-800">{item.title}</h3>
                                <p className="text-gray-600 text-sm mt-1">{item.summary}</p>
                                <div className="flex items-center gap-4 mt-2 text-gray-500 text-xs">
                                    <span><Clock className="w-3 h-3 inline-block mr-1" /> {item.readTime}</span>
                                    <span><Eye className="w-3 h-3 inline-block mr-1" /> {item.viewCount}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )) : (<div className="text-center py-12"><BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" /><h3 className="text-lg font-medium text-gray-800 mb-2">Nenhum conteúdo encontrado</h3><p className="text-gray-600 mb-4">Tente selecionar outra categoria ou volte mais tarde.</p></div>)}
            </div>
            {totalPages > 1 && (<div className="flex justify-center gap-4 mt-8">
                <button onClick={() => setPage(page - 1)} disabled={page === 1} className="p-2 rounded-lg text-gray-600 border disabled:opacity-50"><ChevronLeft className="w-5 h-5" /></button>
                <span className="text-gray-700 font-medium self-center">Página {page} de {totalPages}</span>
                <button onClick={() => setPage(page + 1)} disabled={page === totalPages} className="p-2 rounded-lg text-gray-600 border disabled:opacity-50"><ChevronRight className="w-5 h-5" /></button>
            </div>)}
        </div>
    );
};

// Componente principal da aplicação
export default function RecoveryApp() {
    return (
        <AppProvider>
            <RecoveryAppContent />
        </AppProvider>
    );
}
const RecoveryAppContent = () => {
    const [currentPage, setCurrentPage] = useState('dashboard');
    const [showOnboarding, setShowOnboarding] = useState(false);
    const { user, setUser, loading, setLoading } = useAppContext();

    useEffect(() => { initializeApp(); }, []);

    const initializeApp = async () => {
        try {
            const profile = await APIService.getUserProfile();
            setUser(profile);
            if (!profile.profile?.firstName) setShowOnboarding(true);
        } catch (error) { console.log('Usuário não autenticado'); }
        finally { setLoading(false); }
    };
    const handleLogin = (userData) => { setUser(userData); if (!userData.profile?.firstName) setShowOnboarding(true); };
    const handleLogout = async () => {
        try {
            await APIService.logout();
            setUser(null);
            setCurrentPage('dashboard');
        } catch (error) { console.error('Erro no logout:', error); }
    };
    const handleOnboardingComplete = () => {
        setShowOnboarding(false);
        initializeApp();
    };
    const menuItems = [
        { id: 'dashboard', name: 'Dashboard', icon: Home },
        { id: 'goals', name: 'Metas', icon: Target },
        { id: 'badges', name: 'Conquistas', icon: Trophy },
        { id: 'educational', name: 'Conteúdo', icon: BookOpen },
        { id: 'diary', name: 'Diário', icon: Edit3 },
        { id: 'reports', name: 'Relatórios', icon: BarChart3 },
        { id: 'reminders', name: 'Lembretes', icon: Bell },
        { id: 'feedback', name: 'Feedback', icon: MessageCircle },
    ];
    if (loading) return (<div className="min-h-screen flex items-center justify-center"><div className="text-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div><p className="text-gray-600">Carregando...</p></div></div>);
    if (!user) return (<><AuthForm onLogin={handleLogin} /><NotificationContainer /></>);
    if (showOnboarding) return (<><OnboardingFlow onComplete={handleOnboardingComplete} /><NotificationContainer /></>);
    const renderCurrentPage = () => {
        switch (currentPage) {
            case 'dashboard': return <Dashboard user={user} />;
            case 'goals': return <Goals />;
            case 'badges': return <Badges />;
            case 'educational': return <Educational />;
            case 'diary': return <Diary />;
            case 'reports': return <Reports />;
            case 'reminders': return <Reminders />;
            case 'feedback': return <FeedbackForm />;
            default: return <Dashboard user={user} />;
        }
    };
    return (
        <div className="min-h-screen bg-gray-50">
            <NotificationContainer />
            <header className="bg-white shadow-sm border-b sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <div className="flex items-center gap-3">
                            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg w-8 h-8 flex items-center justify-center">
                                <Heart className="text-white w-5 h-5" />
                            </div>
                            <h1 className="text-xl font-bold text-gray-800">Recuperação+</h1>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="hidden md:flex items-center gap-4">
                                <div className="flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-full"><Star className="w-4 h-4 text-blue-500" />
                                    <span className="text-sm font-medium text-blue-700">Nível {user.gamification?.level || 1}</span>
                                </div>
                                <div className="flex items-center gap-2 bg-green-50 px-3 py-1 rounded-full"><Zap className="w-4 h-4 text-green-500" />
                                    <span className="text-sm font-medium text-green-700">{user.gamification?.points || 0} pontos</span>
                                </div>
                            </div>
                            <span className="text-gray-600">Olá, {user.profile?.firstName || user.username}</span>
                            <button onClick={handleLogout} className="text-gray-500 hover:text-gray-700 p-2 rounded-lg hover:bg-gray-100" title="Sair"><LogOut className="w-5 h-5" /></button>
                        </div>
                    </div>
                </div>
            </header>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex gap-8">
                    <aside className="w-64 flex-shrink-0">
                        <nav className="bg-white rounded-xl shadow-sm border p-4 sticky top-24">
                            <ul className="space-y-2">
                                {menuItems.map((item) => {
                                    const IconComponent = item.icon;
                                    return (
                                        <li key={item.id}>
                                            <button onClick={() => setCurrentPage(item.id)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                                                currentPage === item.id ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-gray-700 hover:bg-gray-50'
                                            }`}>
                                                <IconComponent className="w-5 h-5" /> {item.name}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </nav>
                    </aside>
                    <main className="flex-1">
                        {renderCurrentPage()}
                    </main>
                </div>
            </div>
        </div>
    );
};