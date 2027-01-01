import {test} from 'node:test';
import assert from 'node:assert/strict';

// restore-points.js 顶层只定义常量与函数，不触碰 window；
// IndexedDB 在 Node 不存在 → openDb 会 reject，这正好用来测无存储环境的降级。
import {
    RESTORE_MAX,
    ensureProjectUid,
    createRestorePoint,
    listRestorePoints,
    restorePoint,
    deleteRestorePoint,
    clearRestorePoints
} from '../src/floorwarp/restore-points.js';

const makeVm = (uid) => {
    const stage = {sprite: {}};
    if (uid) stage.sprite.fwProjectUid = uid;
    return {
        runtime: {
            getTargetForStage: () => stage,
            emitProjectChanged: () => {}
        },
        saveProjectSb3: async () => new Uint8Array([1, 2, 3]).buffer,
        loadProject: async () => {
            vmLoadedCalls.push(1);
        },
        toJSON: () => '{}'
    };
};
const vmLoadedCalls = [];
const getStage = vm => vm.runtime.getTargetForStage();

test('RESTORE_MAX 上限常量合理', () => {
    assert.ok(RESTORE_MAX >= 5 && RESTORE_MAX <= 100);
});

test('ensureProjectUid 首次生成并写回 stage.sprite，再次读取保持稳定', () => {
    const vm = makeVm(null);
    const uid = ensureProjectUid(vm);
    assert.match(uid, /^fwu-/);
    assert.equal(getStage(vm).sprite.fwProjectUid, uid);
    assert.equal(ensureProjectUid(vm), uid);
    // 已有 uid 的项目不覆盖
    const vm2 = makeVm('fwu-fixed');
    assert.equal(ensureProjectUid(vm2), 'fwu-fixed');
});

test('无 IndexedDB 环境：所有存储操作优雅降级（不抛错 / 返回空）', async () => {
    const vm = makeVm('fwu-x');
    await assert.rejects(() => createRestorePoint(vm, '点'));
    assert.deepEqual(await listRestorePoints(vm), []);
    assert.ok((await restorePoint(vm, 'rp-1')).error);
    await deleteRestorePoint(vm, 'rp-1'); // 不抛错
    await clearRestorePoints(vm); // 不抛错
});

test('restorePoint 对非法 id 返回 error 而不是抛错', async () => {
    const vm = makeVm('fwu-y');
    const res = await restorePoint(vm, '');
    assert.ok(res && res.error);
});

test('restorePoint 恢复前不会在快照缺失时调用 loadProject', async () => {
    vmLoadedCalls.length = 0;
    const vm = makeVm('fwu-z');
    const res = await restorePoint(vm, 'rp-nope');
    assert.ok(res.error);
    assert.equal(vmLoadedCalls.length, 0);
});
