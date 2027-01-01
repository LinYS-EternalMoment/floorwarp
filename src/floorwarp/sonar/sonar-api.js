const STORAGE_KEY = 'fw.sonar.config';

const DEFAULT_CONFIG = {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini'
};

export const loadConfig = () => {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return Object.assign({}, DEFAULT_CONFIG);
        const parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULT_CONFIG, parsed || {});
    } catch (e) {
        return Object.assign({}, DEFAULT_CONFIG);
    }
};

export const saveConfig = config => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
            apiKey: config.apiKey || '',
            baseUrl: config.baseUrl || DEFAULT_CONFIG.baseUrl,
            model: config.model || DEFAULT_CONFIG.model
        }));
    } catch (e) {
        // localStorage 写不进去时只是不记住，不影响本次使用
    }
};

export const isConfigured = config => Boolean(config && config.apiKey && config.baseUrl);

const endpointOf = baseUrl => {
    const base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(base)) return base;
    return `${base}/chat/completions`;
};

const postJson = async (url, headers, body) => {
    const bridge = window.sonarBridge;
    if (bridge && typeof bridge.fetch === 'function') {
        return bridge.fetch({url, method: 'POST', headers, body, timeoutMs: 180000});
    }
    try {
        const res = await window.fetch(url, {method: 'POST', headers, body});
        const text = await res.text();
        return {ok: res.ok, status: res.status, text};
    } catch (e) {
        return {ok: false, status: 0, error: String((e && e.message) || e)};
    }
};

/**
 * 发一轮对话。messages: [{role, content}]（不含 system）
 * 返回 {ok, content, error}
 */
export const chat = async (config, messages) => {
    if (!isConfigured(config)) return {ok: false, error: '还没有配置 API 密钥和 API 网址'};
    const url = endpointOf(config.baseUrl);
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`
    };
    const body = JSON.stringify({
        model: config.model || DEFAULT_CONFIG.model,
        messages,
        temperature: 0.2,
        stream: false
    });
    const res = await postJson(url, headers, body);
    if (!res) return {ok: false, error: '没有收到响应'};
    if (!res.ok) {
        let detail = res.error || '';
        if (!detail && res.text) {
            try {
                const j = JSON.parse(res.text);
                detail = (j.error && (j.error.message || j.error.code)) || j.message || res.text.slice(0, 300);
            } catch (e) {
                detail = res.text.slice(0, 300);
            }
        }
        if (res.status === 401) detail = `API 密钥不对或没有权限（401）${detail ? `：${detail}` : ''}`;
        else if (res.status === 404) detail = `API 网址不对（404），检查一下网址和模型名${detail ? `：${detail}` : ''}`;
        return {ok: false, error: detail || `请求失败（${res.status || '无响应'}）`};
    }
    try {
        const data = JSON.parse(res.text);
        const choice = data.choices && data.choices[0];
        const content = choice && choice.message && choice.message.content;
        if (typeof content === 'string') return {ok: true, content};
        if (Array.isArray(content)) {
            return {ok: true, content: content.map(part => (part && part.text) || '').join('')};
        }
        return {ok: false, error: '接口返回的格式看不懂：没有 choices[0].message.content'};
    } catch (e) {
        return {ok: false, error: `接口返回的不是 JSON：${res.text.slice(0, 200)}`};
    }
};
