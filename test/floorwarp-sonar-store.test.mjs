import {test} from 'node:test';
import assert from 'node:assert/strict';

// sonar-store.js 直接读 window.localStorage，这里给它一个内存版
const memory = new Map();
globalThis.window = {
    localStorage: {
        getItem: key => (memory.has(key) ? memory.get(key) : null),
        setItem: (key, value) => memory.set(key, String(value)),
        removeItem: key => memory.delete(key)
    }
};

const store = await import('../src/floorwarp/sonar/sonar-store.js');

test('Sonar 对话：新建、追加消息、标题自动取自第一句', () => {
    store.clearAllChats();
    const id = store.createChat();
    assert.equal(store.getChatState().activeId, id);
    store.appendMessage(id, {role: 'user', content: '给角色加一段移动十步的脚本吧'});
    store.appendMessage(id, {role: 'assistant', content: '好的，代码如下'});
    const chat = store.getActiveChat();
    assert.equal(chat.messages.length, 2);
    assert.equal(chat.messages[0].role, 'user');
    assert.ok(chat.title.startsWith('给角色加一段'));
    assert.ok(chat.title.length <= 19);
});

test('Sonar 对话：多对话之间切换、重命名、删除', () => {
    store.clearAllChats();
    const a = store.createChat();
    store.appendMessage(a, {role: 'user', content: '对话 A 的问题'});
    const b = store.createChat();
    store.appendMessage(b, {role: 'user', content: '对话 B 的问题'});
    assert.equal(store.getChatState().chats.length, 2);
    assert.equal(store.getActiveChat().id, b);

    store.selectChat(a);
    assert.equal(store.getActiveChat().id, a);

    store.renameChat(a, '我的第一个对话');
    assert.equal(store.getChatState().chats.find(c => c.id === a).title, '我的第一个对话');

    store.deleteChat(a);
    assert.equal(store.getChatState().chats.length, 1);
    assert.equal(store.getActiveChat().id, b);

    store.deleteChat(b);
    assert.equal(store.getChatState().chats.length, 0);
    assert.equal(store.getActiveChat(), null);
});

test('Sonar 对话：写到 localStorage，重新加载模块后还在', async () => {
    store.clearAllChats();
    const id = store.createChat();
    store.appendMessage(id, {role: 'user', content: '记住这段对话'});
    store.appendMessage(id, {role: 'assistant', content: '好的'});
    const raw = memory.get('fw.sonar.chats.v1');
    assert.ok(raw && raw.includes('记住这段对话'));

    const fresh = await import(`../src/floorwarp/sonar/sonar-store.js?reload=${Date.now()}`);
    const state = fresh.getChatState();
    assert.equal(state.chats.length, 1);
    assert.equal(state.chats[0].messages.length, 2);
    assert.equal(state.activeId, state.chats[0].id);
});

test('Sonar 对话：失败消息可以删除后重试', () => {
    store.clearAllChats();
    const id = store.createChat();
    store.appendMessage(id, {role: 'user', content: '你好'});
    store.appendMessage(id, {role: 'assistant', content: '', error: '请求失败'});
    assert.equal(store.getActiveChat().messages.length, 2);
    store.removeMessage(id, 1);
    assert.equal(store.getActiveChat().messages.length, 1);
    assert.equal(store.getActiveChat().messages[0].role, 'user');
});

test('Sonar 页签开关会通知订阅者', () => {
    const seen = [];
    const off = store.subscribeSonarTab(active => seen.push(active));
    store.setSonarTabActive(true);
    store.setSonarTabActive(true);
    store.setSonarTabActive(false);
    off();
    store.setSonarTabActive(true);
    assert.deepEqual(seen, [true, false]);
    store.setSonarTabActive(false);
});
