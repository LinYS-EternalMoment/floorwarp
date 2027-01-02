/**
 * Sonar 的对话存储：悬浮球弹窗和「Sonar」页签共用同一份数据，
 * 都放在 localStorage 里，关掉应用再打开对话还在。
 * 不依赖 React，组件通过 subscribe 监听变化。
 */

const CHATS_KEY = 'fw.sonar.chats.v1';
const MAX_CHATS = 30;
const MAX_MESSAGES = 120;

let chatState = null;
let tabActive = false;
const chatListeners = new Set();
const tabListeners = new Set();

const makeId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const isMockDebugText = text => {
    const s = String(text || '');
    return /模拟回复[：:]\s*已收到/.test(s) || (/当前模型名是/.test(s) && /max_tokens/.test(s));
};

const cleanMessage = m => {
    if (!m || typeof m !== 'object') return null;
    const role = m.role === 'user' ? 'user' : 'assistant';
    const text = typeof m.content === 'string' ? m.content : '';
    // 清掉旧版本测试模拟服务留下的固定调试回复
    if (role === 'assistant' && isMockDebugText(text)) return null;
    const out = {role, content: text};
    if (m.error) out.error = String(m.error);
    return out;
};

const cleanChat = raw => {
    if (!raw || typeof raw !== 'object') return null;
    const messages = Array.isArray(raw.messages) ? raw.messages.map(cleanMessage).filter(Boolean) : [];
    return {
        id: String(raw.id || makeId()),
        title: String(raw.title || '新对话').slice(0, 40),
        createdAt: Number(raw.createdAt) || Date.now(),
        updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || Date.now(),
        messages: messages.slice(-MAX_MESSAGES)
    };
};

const readStored = () => {
    try {
        const raw = window.localStorage.getItem(CHATS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.chats)) return null;
        const chats = parsed.chats.map(cleanChat).filter(Boolean).slice(0, MAX_CHATS);
        const activeId = chats.some(c => c.id === parsed.activeId) ? parsed.activeId : (chats[0] ? chats[0].id : null);
        return {activeId, chats};
    } catch (e) {
        return null;
    }
};

const persist = () => {
    try {
        window.localStorage.setItem(CHATS_KEY, JSON.stringify(chatState));
    } catch (e) {
        // 存储写满时只保留最近几条再试一次
        try {
            const slim = {
                activeId: chatState.activeId,
                chats: chatState.chats.slice(0, 8).map(c => Object.assign({}, c, {messages: c.messages.slice(-40)}))
            };
            window.localStorage.setItem(CHATS_KEY, JSON.stringify(slim));
        } catch (err) {
            // 忽略
        }
    }
};

const emit = () => {
    chatListeners.forEach(fn => {
        try {
            fn(chatState);
        } catch (e) {
            // 忽略单个监听器的错误
        }
    });
};

const commit = next => {
    chatState = next;
    persist();
    emit();
};

export const getChatState = () => {
    if (!chatState) {
        chatState = readStored() || {activeId: null, chats: []};
    }
    return chatState;
};

export const subscribeChats = fn => {
    chatListeners.add(fn);
    return () => chatListeners.delete(fn);
};

export const getActiveChat = (state = getChatState()) => (
    state.chats.find(c => c.id === state.activeId) || null
);

/** 新建一个对话并切过去，返回它的 id */
export const createChat = () => {
    const state = getChatState();
    const id = makeId();
    const now = Date.now();
    const chat = {id, title: '新对话', createdAt: now, updatedAt: now, messages: []};
    commit({activeId: id, chats: [chat].concat(state.chats).slice(0, MAX_CHATS)});
    return id;
};

/** 当前没有对话时补一个，返回当前对话对象 */
export const ensureActiveChat = () => {
    const active = getActiveChat();
    if (active) return active;
    createChat();
    return getActiveChat();
};

export const selectChat = id => {
    const state = getChatState();
    if (!state.chats.some(c => c.id === id) || state.activeId === id) return;
    commit(Object.assign({}, state, {activeId: id}));
};

export const deleteChat = id => {
    const state = getChatState();
    const chats = state.chats.filter(c => c.id !== id);
    let activeId = state.activeId;
    if (activeId === id) activeId = chats[0] ? chats[0].id : null;
    commit({activeId, chats});
};

export const renameChat = (id, title) => {
    const name = String(title || '').trim().slice(0, 40) || '新对话';
    const state = getChatState();
    commit(Object.assign({}, state, {
        chats: state.chats.map(c => (c.id === id ? Object.assign({}, c, {title: name}) : c))
    }));
};

export const clearAllChats = () => {
    commit({activeId: null, chats: []});
};

const titleOf = text => {
    const flat = String(text || '').replace(/\s+/g, ' ').trim();
    if (!flat) return '新对话';
    return flat.length > 18 ? `${flat.slice(0, 18)}…` : flat;
};

/** 往指定对话追加一条消息；第一句用户消息会自动变成对话标题 */
export const appendMessage = (chatId, message) => {
    const msg = cleanMessage(message);
    if (!chatId || !msg) return;
    const state = getChatState();
    if (!state.chats.some(c => c.id === chatId)) return;
    const chats = state.chats.map(c => {
        if (c.id !== chatId) return c;
        const messages = c.messages.concat([msg]).slice(-MAX_MESSAGES);
        const firstUser = messages.find(m => m.role === 'user');
        const autoTitle = c.title === '新对话' && msg.role === 'user' && firstUser;
        return Object.assign({}, c, {
            messages,
            title: autoTitle ? titleOf(firstUser.content) : c.title,
            updatedAt: Date.now()
        });
    }).sort((a, b) => b.updatedAt - a.updatedAt);
    commit(Object.assign({}, state, {chats}));
};

/** 清空某个对话里的消息，但保留对话本身和标题 */
export const clearChatMessages = chatId => {
    const state = getChatState();
    if (!chatId || !state.chats.some(c => c.id === chatId)) return;
    commit(Object.assign({}, state, {
        chats: state.chats.map(c => (c.id === chatId ? Object.assign({}, c, {messages: [], updatedAt: Date.now()}) : c))
    }));
};

/** 删掉某条消息（比如重试前清掉失败的那条） */
export const removeMessage = (chatId, index) => {
    const state = getChatState();
    commit(Object.assign({}, state, {
        chats: state.chats.map(c => (
            c.id === chatId
                ? Object.assign({}, c, {messages: c.messages.filter((_, i) => i !== index)})
                : c
        ))
    }));
};

/* ---------- Sonar 页签是否打开（打开时隐藏悬浮球） ---------- */

export const isSonarTabActive = () => tabActive;

export const setSonarTabActive = active => {
    const next = Boolean(active);
    if (tabActive === next) return;
    tabActive = next;
    tabListeners.forEach(fn => {
        try {
            fn(tabActive);
        } catch (e) {
            // 忽略
        }
    });
};

export const subscribeSonarTab = fn => {
    tabListeners.add(fn);
    return () => tabListeners.delete(fn);
};
