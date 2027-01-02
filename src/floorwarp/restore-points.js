/* ------------------------------------------------------------------ */
/* FloorWarp 还原点（A9）：项目快照与回滚                               */
/* ------------------------------------------------------------------ */
/* 存 IndexedDB（不依赖桌面版，网页版也能用）。                          */
/* 快照 = vm.saveProjectSb3() 的完整 .sb3 数据，按项目 uid 分组。        */
/* 项目 uid 存在 stage.sprite.fwProjectUid（随项目保存，跨会话稳定）。   */
/* 上限 RESTORE_MAX 个，超出按时间淘汰最旧（仅淘汰同一项目内的）。       */
/* 恢复前自动打一个「恢复前」还原点，防止误恢复丢工作。                  */
/* ------------------------------------------------------------------ */

const DB_NAME = 'floorwarp-restore';
const STORE = 'points';
const DB_VERSION = 1;
export const RESTORE_MAX = 20;

let dbPromise = null;

const openDb = () => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('当前环境不支持 IndexedDB'));
            return;
        }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) {
                const store = db.createObjectStore(STORE, {keyPath: 'id'});
                store.createIndex('uid', 'uid', {unique: false});
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('打开 IndexedDB 失败'));
    });
    return dbPromise;
};

const txDone = tx => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB 事务中止'));
});

/** 项目稳定 uid：首次生成写入 stage.sprite.fwProjectUid，随 sb3 保存 */
export const ensureProjectUid = vm => {
    try {
        const stage = vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
        if (!stage || !stage.sprite) return null;
        if (typeof stage.sprite.fwProjectUid === 'string' && stage.sprite.fwProjectUid) {
            return stage.sprite.fwProjectUid;
        }
        const uid = `fwu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        stage.sprite.fwProjectUid = uid;
        try {
            if (vm.runtime && typeof vm.runtime.emitProjectChanged === 'function') {
                vm.runtime.emitProjectChanged();
            }
        } catch (e) {
            // ignore
        }
        return uid;
    } catch (e) {
        return null;
    }
};

/** 创建还原点。label 为空时按时间自动命名。返回 {id, ts, label, size} */
export const createRestorePoint = async (vm, label) => {
    const uid = ensureProjectUid(vm);
    if (!uid) throw new Error('无法确定项目身份（舞台缺失）');
    const data = await vm.saveProjectSb3();
    const now = Date.now();
    const d = new Date(now);
    const pad = n => String(n).padStart(2, '0');
    const autoLabel = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const record = {
        id: `rp-${now}-${Math.random().toString(36).slice(2, 8)}`,
        uid,
        ts: now,
        label: String(label || '').trim() || autoLabel,
        auto: !label,
        size: data.byteLength || data.size || 0,
        data
    };
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    await txDone(tx);
    await trimOldPoints(db, uid);
    return {id: record.id, ts: record.ts, label: record.label, size: record.size};
};

/** 同一项目最多保留 RESTORE_MAX 个，超出按时间淘汰最旧（自动打点优先淘汰） */
const trimOldPoints = async (db, uid) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.index('uid').getAll(uid);
    const points = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
    });
    if (points.length <= RESTORE_MAX) return;
    points.sort((a, b) => a.ts - b.ts);
    const excess = points.slice(0, points.length - RESTORE_MAX);
    // 尽量先淘汰自动打点
    excess.sort((a, b) => (Number(a.auto === 1) - Number(b.auto === 1)) || (a.ts - b.ts));
    excess.slice(0, points.length - RESTORE_MAX).forEach(point => store.delete(point.id));
    await txDone(tx);
};

/** 列出当前项目的还原点（新→旧）。不含快照数据本身；存储不可用时返回空列表。 */
export const listRestorePoints = async vm => {
    try {
        const uid = ensureProjectUid(vm);
        if (!uid) return [];
        const db = await openDb();
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).index('uid').getAll(uid);
        const points = await new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
        return points
            .sort((a, b) => b.ts - a.ts)
            .map(point => ({id: point.id, ts: point.ts, label: point.label, auto: point.auto, size: point.size}));
    } catch (e) {
        return [];
    }
};

const getPoint = async (db, id) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
    });
};

/** 恢复还原点：恢复前自动打一个「恢复前」还原点，然后 vm.loadProject。
 *  返回 {restored: true, label} 或 {error}；任何失败都不抛错，方便 UI 直接消费。 */
export const restorePoint = async (vm, id) => {
    try {
        const uid = ensureProjectUid(vm);
        if (!uid) return {error: '无法确定项目身份'};
        const db = await openDb();
        const point = await getPoint(db, id);
        if (!point || point.uid !== uid) return {error: '还原点不存在或属于其它项目'};
        // 恢复前先快照当前状态（防止误恢复丢工作）；当前项目打点失败不阻止恢复
        try {
            await createRestorePoint(vm, `恢复前 · ${new Date().toLocaleTimeString('zh-CN', {hour12: false})}`);
        } catch (e) {
            // ignore
        }
        const fresh = await getPoint(db, id); // 打点后重新拿
        const target = fresh || point;
        if (!target || !target.data) return {error: '快照数据缺失'};
        await vm.loadProject(target.data);
        return {restored: true, label: target.label};
    } catch (e) {
        return {error: e.message || '恢复失败'};
    }
};

/** 删除还原点；存储不可用时静默 */
export const deleteRestorePoint = async (vm, id) => {
    try {
        const uid = ensureProjectUid(vm);
        if (!uid) return;
        const db = await openDb();
        const point = await getPoint(db, id);
        if (!point || point.uid !== uid) return;
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        await txDone(tx);
    } catch (e) {
        // ignore
    }
};

/** 清空当前项目的还原点；存储不可用时静默 */
export const clearRestorePoints = async vm => {
    try {
        const uid = ensureProjectUid(vm);
        if (!uid) return;
        const db = await openDb();
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const req = store.index('uid').getAllKeys(uid);
        const ids = await new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
        ids.forEach(id => store.delete(id));
        await txDone(tx);
    } catch (e) {
        // ignore
    }
};
