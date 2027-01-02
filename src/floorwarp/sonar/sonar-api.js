const STORAGE_KEY = 'fw.sonar.config';

// 密钥里混进空格、换行时请求头会直接失效，这里统一去掉所有空白字符
const cleanKey = key => String(key || '').replace(/\s+/g, '');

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
        const merged = Object.assign({}, DEFAULT_CONFIG, parsed || {});
        merged.apiKey = cleanKey(merged.apiKey);
        merged.baseUrl = String(merged.baseUrl || '').trim();
        merged.model = String(merged.model || '').trim();
        return merged;
    } catch (e) {
        return Object.assign({}, DEFAULT_CONFIG);
    }
};

export const saveConfig = config => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
            apiKey: cleanKey(config.apiKey),
            baseUrl: String(config.baseUrl || DEFAULT_CONFIG.baseUrl).trim(),
            model: String(config.model || DEFAULT_CONFIG.model).trim()
        }));
    } catch (e) {
        // localStorage 写不进去时只是不记住，不影响本次使用
    }
};

export const isConfigured = config => Boolean(config && cleanKey(config.apiKey) && String(config.baseUrl || '').trim());

/** 旧版测试用模拟服务返回的固定调试文本，不是真实模型回答 */
export const isMockDebugReply = content => {
    const s = String(content || '');
    if (/模拟回复[：:]\s*已收到/.test(s)) return true;
    if (/当前模型名是/.test(s) && /max_tokens/.test(s)) return true;
    return false;
};

const endpointOf = baseUrl => {
    const base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(base)) return base;
    return `${base}/chat/completions`;
};

const postJson = async (url, headers, body, timeoutMs) => {
    const bridge = window.sonarBridge;
    if (bridge && typeof bridge.fetch === 'function') {
        return bridge.fetch({url, method: 'POST', headers, body, timeoutMs});
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
        const res = await window.fetch(url, {method: 'POST', headers, body, signal: ctrl ? ctrl.signal : undefined});
        const text = await res.text();
        return {ok: res.ok, status: res.status, text};
    } catch (e) {
        const aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
        return {ok: false, status: 0, error: aborted ? '请求超时' : String((e && e.message) || e)};
    } finally {
        if (timer) clearTimeout(timer);
    }
};

/** 单次请求最多等这么久，超时自动结束，不会一直“正在思考” */
export const REQUEST_TIMEOUT_MS = 45000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** 429 限流时的备用模型：比默认模型更不容易排队 */
export const FALLBACK_MODEL = 'glm-4-flash';

/**
 * 发一轮对话。messages: [{role, content}]（不含 system）
 * 429 时自动重试两次，仍限流且当前模型不是备用模型时自动降级到 FALLBACK_MODEL 再试一次。
 * 返回 {ok, content, error, fallbackModel?}
 */
export const chat = async (config, messages) => {
    if (!isConfigured(config)) return {ok: false, error: '还没有配置 API 密钥和 API 网址'};
    const url = endpointOf(config.baseUrl);
    const apiKey = cleanKey(config.apiKey);
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
    };
    const preferredModel = String(config.model || DEFAULT_CONFIG.model).trim() || DEFAULT_CONFIG.model;

    // 依次尝试：首选模型（429 自动重试 2 次）→ 备用模型
    const attempts = [preferredModel, preferredModel, preferredModel];
    if (preferredModel !== FALLBACK_MODEL) attempts.push(FALLBACK_MODEL);
    let lastError = '';
    for (let i = 0; i < attempts.length; i++) {
        const model = attempts[i];
        const isFallbackAttempt = model !== preferredModel;
        // 429 重试前退避，避免连续打在限流窗口上
        if (i === 1) await sleep(1200);
        if (i === 2) await sleep(2500);
        if (i === 3) await sleep(1200);
        const body = JSON.stringify({
            model,
            messages,
            temperature: 0.1,
            max_tokens: 4096,
            stream: false
        });
        const res = await postJson(url, headers, body, REQUEST_TIMEOUT_MS);
        if (!res) return {ok: false, error: '没有收到响应'};
        if (!res.ok) {
            const netErr = String(res.error || '');
            if (res.status === 0 && /超时|timeout|timed out/i.test(netErr)) {
                return {ok: false, error: `等了 ${Math.round(REQUEST_TIMEOUT_MS / 1000)} 秒没有回应，已自动停止。可以点「重试」，或换个更快的模型（如 glm-4-flash）`};
            }
            let detail = netErr;
            if (!detail && res.text) {
                try {
                    const j = JSON.parse(res.text);
                    detail = (j.error && (j.error.message || j.error.code)) || j.message || res.text.slice(0, 300);
                } catch (e) {
                    detail = res.text.slice(0, 300);
                }
            }
            if (res.status === 429) {
                lastError = `模型 ${model} 当前访问量过大或额度已用完（429）${detail ? `：${detail}` : ''}`;
                continue; // 换时段 / 换备用模型继续
            }
            if (res.status === 401) detail = `API 密钥不对或没有权限（401）${detail ? `：${detail}` : ''}`;
            else if (res.status === 404) detail = `API 网址不对（404），检查一下网址和模型名${detail ? `：${detail}` : ''}`;
            else if (res.status === 400) detail = `请求被拒绝（400），检查一下模型名是否正确${detail ? `：${detail}` : ''}`;
            return {ok: false, error: detail || `请求失败（${res.status || '无响应'}）`};
        }
        try {
            const data = JSON.parse(res.text);
            const choice = data.choices && data.choices[0];
            const content = choice && choice.message && choice.message.content;
            const pick = value => {
                if (isMockDebugReply(value)) {
                    return {ok: false, error: '收到的是测试用的模拟回复，不是模型的真实回答。请到 API 设置里确认接口网址和模型名后重试。'};
                }
                return {ok: true, content: value, fallbackModel: isFallbackAttempt ? FALLBACK_MODEL : undefined};
            };
            if (typeof content === 'string') return pick(content);
            if (Array.isArray(content)) {
                return pick(content.map(part => (part && part.text) || '').join(''));
            }
            return {ok: false, error: '接口返回的格式看不懂：没有 choices[0].message.content'};
        } catch (e) {
            return {ok: false, error: `接口返回的不是 JSON：${res.text.slice(0, 200)}`};
        }
    }
    return {ok: false, error: lastError || '请求失败'};
};
