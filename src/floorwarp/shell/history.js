/**
 * 节点编辑历史栈（撤销 / 重做）。
 *
 * 节点数据是一份纯 JSON 数组，快照开销很小，直接整份存即可。
 * coalesceKey 用来合并连续的同字段输入（例如在检查器里一路输入宽度），
 * 避免一次拖动或一次连续输入就塞满几十条历史。
 */
export const createHistory = (limit = 120) => {
    const past = [];
    const future = [];
    let lastKey = null;
    let lastAt = 0;

    const clone = snapshot => JSON.parse(JSON.stringify(snapshot || []));

    return {
        record (snapshot, coalesceKey, windowMs = 700) {
            const now = Date.now();
            if (coalesceKey && coalesceKey === lastKey && now - lastAt < windowMs) {
                lastAt = now;
                return false;
            }
            lastKey = coalesceKey || null;
            lastAt = now;
            future.length = 0;
            past.push(clone(snapshot));
            if (past.length > limit) past.shift();
            return true;
        },
        undo (current) {
            if (!past.length) return null;
            lastKey = null;
            future.push(clone(current));
            return past.pop();
        },
        redo (current) {
            if (!future.length) return null;
            lastKey = null;
            past.push(clone(current));
            return future.pop();
        },
        get canUndo () {
            return past.length > 0;
        },
        get canRedo () {
            return future.length > 0;
        },
        get depth () {
            return past.length;
        },
        clear () {
            past.length = 0;
            future.length = 0;
            lastKey = null;
        }
    };
};
