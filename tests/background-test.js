#!/usr/bin/env node
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function message(id, read = true) {
  return { id, read, author: `sender-${id}`, subject: `subject-${id}`, date: id, flagged: false };
}

function loadBackground({ messages, pageSize = 100, mailboxes = { inbox: messages } }) {
  const posts = [];
  const calls = { list: 0, query: [], listAttachments: 0, activeQueries: 0, maxActiveQueries: 0 };
  const intervals = [];
  const timers = new Set();
  async function flush() {
    assert.equal(timers.size, 1);
    const [timer] = timers;
    timers.delete(timer);
    assert.equal(timer.delay, 400);
    await timer.callback();
  }
  const pages = new Map();
  let pageNumber = 0;
  function makePage(items, size = pageSize) {
    const first = items.slice(0, size);
    const rest = items.slice(size);
    const id = rest.length ? `page-${++pageNumber}` : null;
    if (id) pages.set(id, rest);
    return { id, messages: first };
  }

  function event() {
    const listeners = [];
    return { listeners, addListener(callback) { listeners.push(callback); } };
  }
  const portMessage = event();
  const portDisconnect = event();
  const events = {
    onNewMailReceived: event(), onUpdated: event(), onMoved: event(), onDeleted: event(), onCopied: event()
  };
  const context = vm.createContext({
    console,
    setTimeout(callback, delay) {
      const timer = { callback, delay };
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) { timers.delete(timer); },
    setInterval(callback, interval) { intervals.push({ callback, interval }); },
    messenger: {
      accounts: { async list() {
        return Object.keys(mailboxes).map(id => ({ id, name: id, identities: [], folders: [{ id, type: "inbox" }] }));
      } },
      i18n: { getUILanguage() { return "en-US"; } },
      runtime: {
        connectNative() { return { postMessage(value) { posts.push(value); }, onMessage: portMessage, onDisconnect: portDisconnect }; }
      },
      folders: { async getFolderInfo(folder) { return { unreadMessageCount: mailboxes[folder.id].filter(value => !value.read).length }; } },
      messages: {
        async list() { calls.list += 1; return makePage(messages); },
        async query(query) {
          calls.activeQueries += 1;
          calls.maxActiveQueries = Math.max(calls.maxActiveQueries, calls.activeQueries);
          calls.query.push(query);
          assert.deepEqual(Object.keys(query).sort(), ["folderId", "unread"]);
          const result = mailboxes[query.folderId].filter(value => !value.read);
          await Promise.resolve();
          calls.activeQueries -= 1;
          return makePage(result, query.messagesPerPage || pageSize);
        },
        async continueList(id) { return makePage(pages.get(id)); },
        async listAttachments() { calls.listAttachments += 1; return []; },
        ...events,
        async get() {}, async update() {}, async move() {}, async delete() {}
      },
      messageDisplay: { async open() {} },
      compose: { async beginReply() {} }
    }
  });
  const source = fs.readFileSync(path.join(__dirname, "../thunderbird/background.js"), "utf8");
  vm.runInContext(source, context);
  return { context, posts, calls, events, intervals, timers, flush, receive: portMessage.listeners[0] };
}

async function testLargeInboxBaseline() {
  const messages = Array.from({ length: 10000 }, (_, index) => message(index + 1));
  for (const id of [9997, 9998, 9999, 10000]) messages[id - 1].read = false;
  const { context, posts, calls } = loadBackground({ messages });
  await vm.runInContext("snapshot(null)", context);
  const status = posts.find(value => value.type === "snapshot").status;
  assert.equal(status.unreadTotal, 4);
  assert.equal(status.accounts[0].messages.length, 4);
  assert.equal(status.diagnostics.scannedMessages, 4);
  assert.equal(status.diagnostics.attachmentLookups, 4);
  assert.equal(calls.list, 0);
  assert.equal(calls.query.length, 1);
  assert.equal(calls.query[0].unread, true);
}

async function testPagedPreview() {
  const messages = Array.from({ length: 500 }, (_, i) => message((i * 13) % 500 + 1, false));
  const { context, posts, calls } = loadBackground({ messages, pageSize: 13 });
  await context.requestSnapshot(null);
  const status = posts.at(-1).status;
  assert.equal(status.unreadTotal, 500);
  assert.deepEqual(Array.from(status.accounts[0].messages, value => value.id), [500, 499, 498, 497, 496]);
  assert.equal(status.diagnostics.scannedMessages, 500);
  assert.equal(vm.runInContext('folderCache.get("inbox").messages.length', context), 5);
  assert.equal(calls.listAttachments, 5);
}

async function testRefreshCoalescing() {
  const messages = [message(1, false)];
  const { context, calls, events, intervals } = loadBackground({ messages });
  await vm.runInContext("Promise.all([requestSnapshot(null), requestSnapshot(null), requestSnapshot(null)])", context);
  assert.equal(calls.query.length, 2);
  assert.equal(calls.maxActiveQueries, 1);
  assert.equal(intervals[0].interval, 600000);
  assert.equal(events.onUpdated.listeners.length, 1);
  assert.equal(events.onMoved.listeners.length, 1);
  assert.equal(events.onDeleted.listeners.length, 1);
}

async function testSelectiveRefresh() {
  const mailboxes = { a: [message(1, false)], b: [message(2, false)], c: [message(3, false)] };
  const { context, calls, posts, events, intervals, timers, flush } = loadBackground({ mailboxes });
  await context.requestSnapshot(null);
  assert.equal(calls.maxActiveQueries, 2);
  const inbox = { type: "inbox", id: "a" };
  const sent = { messages: [{ id: 8, folder: { type: "sent" } }] };
  const archive = { messages: [{ id: 9, folder: { type: "archives" } }] };
  events.onMoved.listeners[0](sent, archive);
  events.onCopied.listeners[0](sent, archive);
  events.onDeleted.listeners[0](archive);
  assert.equal(timers.size, 0);
  mailboxes.a[0].flagged = true;
  events.onUpdated.listeners[0]({ folder: inbox }, { flagged: true });
  await flush();
  assert.deepEqual(calls.query.slice(3).map(q => q.folderId), ["a"]);
  assert.equal(posts.at(-1).status.accounts[0].messages[0].flagged, true);
  assert.equal(posts.at(-1).status.diagnostics.folderCacheHits, 2);
  mailboxes.b.push(message(4, false)); // recover a missed count change
  events.onCopied.listeners[0](sent, { messages: [{ folder: inbox }] });
  await flush();
  assert.deepEqual(calls.query.slice(4).map(q => q.folderId), ["a", "b"]);
  assert.equal(posts.at(-1).status.unreadTotal, 4);
  events.onDeleted.listeners[0]({ id: "partial", messages: sent.messages });
  await flush();
  assert.equal(calls.query.length, 9);
  mailboxes.c[0].flagged = true;
  await intervals[0].callback();
  assert.equal(calls.query.length, 12);
  assert.equal(posts.at(-1).status.accounts[2].messages[0].flagged, true);
}

async function testActionAndNotifications() {
  const messages = Array.from({ length: 600 }, (_, i) => message(i + 1, false));
  const { context, calls, posts, events, timers, flush, receive } = loadBackground({ messages });
  await receive({ type: "ready" });
  const folder = { type: "inbox", id: "inbox" };
  context.messenger.messageDisplay.open = async () => {
    messages[599].read = true;
    events.onUpdated.listeners[0]({ folder }, { read: true });
  };
  const request = { type: "action", action: "open", messageId: 600, requestId: "test" };
  await receive(request);
  assert.equal(posts.at(-1).type, "action-result");
  assert.equal(posts.at(-1).ok, true);
  assert.equal(calls.query.length, 1, "no query before acknowledgment");
  await flush();
  assert.equal(calls.query.length, 2, "one refresh for action + read event");
  assert.equal(posts.at(-1).status.diagnostics.scannedMessages, 599);
  assert.equal(timers.size, 0);
  await receive({ ...request, action: "reply" });
  assert.equal(timers.size, 0);
  await receive({ ...request, action: "unsupported" });
  assert.equal(posts.at(-1).ok, false);
  assert.equal(timers.size, 0);
  for (const id of [601, 602]) {
    messages.push(message(id, false));
    await events.onNewMailReceived.listeners[0](folder, { messages: [messages.at(-1)] });
  }
  await receive({ ...request, action: "delete", messageId: 599 });
  await flush();
  assert.equal(posts.at(-1).status.notification.count, 2);
  assert.equal(posts.at(-1).status.unreadTotal, 601);
  assert.equal(calls.query.length, 3);
}

async function testEventDuringRefresh() {
  const messages = [message(1, false)];
  const { context, calls, posts, events, flush } = loadBackground({ messages });
  const query = context.messenger.messages.query;
  context.messenger.messages.query = async info => {
    const page = await query(info);
    events.onUpdated.listeners[0]({ folder: { id: "inbox", type: "inbox" } }, { flagged: true });
    context.messenger.messages.query = query;
    return page;
  };
  await context.requestSnapshot(null);
  messages[0].flagged = true;
  await flush();
  assert.equal(calls.query.length, 2);
  assert.equal(posts.at(-1).status.accounts[0].messages[0].flagged, true);
}

async function testAttachmentCache() {
  const messages = [message(1, false), message(2, false)];
  const { context, posts, calls } = loadBackground({ messages });
  await vm.runInContext("snapshot(null)", context);
  await vm.runInContext("snapshot(null)", context);
  const snapshots = posts.filter(value => value.type === "snapshot");
  assert.equal(calls.listAttachments, 2);
  assert.equal(snapshots[1].status.diagnostics.attachmentLookups, 0);
  assert.equal(snapshots[1].status.diagnostics.attachmentCacheHits, 2);
  await vm.runInContext("Promise.all(Array.from({length: 205}, (_, index) => attachmentFlag(index + 1000, {attachmentLookups: 0, attachmentCacheHits: 0})))", context);
  assert.equal(vm.runInContext("attachmentCache.size", context), 200);
}

Promise.all([testLargeInboxBaseline(), testPagedPreview(), testRefreshCoalescing(), testSelectiveRefresh(), testActionAndNotifications(), testEventDuringRefresh(), testAttachmentCache()])
  .then(() => console.log("background scheduling: ok"));
