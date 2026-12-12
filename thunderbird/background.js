const HOST = "io.github.villainru.thunderbird_mail_checker";
let port;
let initialized = false;
let eventId = 0;
const PREVIEW_LIMIT = 5;
const FOLDER_CONCURRENCY = 2;
let folderCache = new Map();
const dirtyFolders = new Set();
let snapshotRunning = false;
let snapshotPending = false;
let pendingNotification = null;
let pendingWaiters = [];
let scheduledNotification = null;
let scheduledRefresh;
const ATTACHMENT_CACHE_LIMIT = 200;
const ATTACHMENT_CACHE_TTL = 60 * 60 * 1000;
const attachmentCache = new Map();

function post(payload) { try { port.postMessage(payload); } catch (error) { console.error(error); } }
function reportError(error) {
  console.error(error);
  post({ type: "error", error: String(error && (error.message || error)) });
}
function inboxes(folders, result) {
  for (const folder of folders || []) {
    if (folder.type === "inbox") result.push(folder);
    inboxes(folder.subFolders, result);
  }
}
async function attachmentFlag(id, diagnostics) {
  const cached = attachmentCache.get(id);
  if (cached && Date.now() - cached.updatedAt < ATTACHMENT_CACHE_TTL) {
    attachmentCache.delete(id);
    attachmentCache.set(id, cached);
    diagnostics.attachmentCacheHits += 1;
    return cached.value;
  }
  attachmentCache.delete(id);
  diagnostics.attachmentLookups += 1;
  let value = false;
  try { value = (await messenger.messages.listAttachments(id)).length > 0; } catch (error) { value = false; }
  attachmentCache.set(id, { value, updatedAt: Date.now() });
  while (attachmentCache.size > ATTACHMENT_CACHE_LIMIT) attachmentCache.delete(attachmentCache.keys().next().value);
  return value;
}
function forgetAttachments(messageList) {
  for (const message of messageList && messageList.messages || []) attachmentCache.delete(message.id);
}
// messages.query supports unread filtering but not the sort options of
// messages.list. Keep the newest five across all pages, including date ties.
async function unreadInFolder(folder, diagnostics) {
  const info = await messenger.folders.getFolderInfo(folder);
  const unreadCount = Number(info.unreadMessageCount || 0);
  const cached = folderCache.get(folder.id);
  if (cached && cached.unreadCount === unreadCount) {
    diagnostics.folderCacheHits += 1;
    return cached;
  }
  const messages = [];
  if (unreadCount) {
    let page = await messenger.messages.query({ folderId: folder.id, unread: true });
    while (page) {
      diagnostics.scannedMessages += page.messages.length;
      for (const message of page.messages) {
        const date = Number(message.date);
        let index = messages.length;
        while (index && Number(messages[index - 1].date) < date) index -= 1;
        if (index >= PREVIEW_LIMIT) continue;
        if (messages.length === PREVIEW_LIMIT) messages.pop();
        const { id, author, subject, flagged } = message;
        messages.splice(index, 0, { id, author, subject, flagged, date: message.date });
      }
      page = page.id ? await messenger.messages.continueList(page.id) : null;
    }
  }
  return { unreadCount, messages };
}
async function refreshFolders(folders, diagnostics) {
  const next = new Map();
  // Wait for both queries even on failure so consecutive snapshots never overlap.
  for (let i = 0; i < folders.length; i += FOLDER_CONCURRENCY) {
    const batch = folders.slice(i, i + FOLDER_CONCURRENCY);
    const results = await Promise.allSettled(batch.map(folder => unreadInFolder(folder, diagnostics)));
    results.forEach((result, index) => {
      if (result.status === "rejected") throw result.reason;
      next.set(batch[index].id, result.value);
    });
  }
  folderCache = next;
}
async function snapshot(notification) {
  const startedAt = Date.now();
  const diagnostics = { scannedMessages: 0, folderCacheHits: 0, attachmentLookups: 0, attachmentCacheHits: 0 };
  // Take invalidations before awaiting anything. Events during a query belong
  // to the next pass, even if the unread count stays the same.
  if (dirtyFolders.has(null)) folderCache.clear();
  else for (const id of dirtyFolders) folderCache.delete(id);
  dirtyFolders.clear();
  const accounts = await messenger.accounts.list(true);
  const groups = accounts.map(account => {
    const folders = [];
    inboxes(account.folders, folders);
    return { account, folders };
  });
  await refreshFolders(groups.flatMap(group => group.folders), diagnostics);
  const visible = [];
  let total = 0;
  for (const { account, folders } of groups) {
    const folderResults = folders.map(folder => folderCache.get(folder.id));
    const unreadCount = folderResults.reduce((sum, result) => sum + result.unreadCount, 0);
    if (!unreadCount) continue;
    const unread = folderResults.flatMap(result => result.messages);
    unread.sort((a, b) => Number(b.date) - Number(a.date));
    const preview = await Promise.all(unread.slice(0, PREVIEW_LIMIT).map(async message => ({
      id: message.id, author: message.author, subject: message.subject, date: message.date,
      flagged: Boolean(message.flagged), hasAttachments: await attachmentFlag(message.id, diagnostics)
    })));
    const identity = account.identities && account.identities[0];
    visible.push({ accountId: account.id, name: account.name, email: identity ? identity.email : account.name, unreadCount, messages: preview, expanded: false });
    total += unreadCount;
  }
  // Keep Thunderbird's account order. Sorting by the changing unread count made
  // expanded mailboxes jump when a message was deleted or marked as read.
  if (notification && notification.initial) {
    notification.count = total;
    notification.first = visible.length && visible[0].messages.length ? visible[0].messages[0] : null;
  }
  post({ type: "snapshot", status: {
    connected: true, updatedAt: Date.now(), thunderbirdLanguage: messenger.i18n.getUILanguage(),
    unreadTotal: total, accounts: visible, notification: notification || null,
    diagnostics: { snapshotDurationMs: Date.now() - startedAt, ...diagnostics }
  } });
}
function mergeNotification(current, next) {
  if (!next) return current;
  if (!current) return { ...next };
  return {
    eventId: Math.max(Number(current.eventId || 0), Number(next.eventId || 0)),
    count: Number(current.count || 0) + Number(next.count || 0),
    first: current.first || next.first || null,
    initial: Boolean(current.initial || next.initial)
  };
}
async function drainSnapshots() {
  if (snapshotRunning) return;
  snapshotRunning = true;
  try {
    while (snapshotPending) {
      snapshotPending = false;
      const notification = pendingNotification;
      const waiters = pendingWaiters;
      pendingNotification = null;
      pendingWaiters = [];
      try {
        await snapshot(notification);
        for (const waiter of waiters) waiter.resolve();
      } catch (error) {
        for (const waiter of waiters) waiter.reject(error);
      }
    }
  } finally {
    snapshotRunning = false;
    if (snapshotPending) drainSnapshots();
  }
}
function requestSnapshot(notification, full = true) {
  if (full) dirtyFolders.add(null);
  snapshotPending = true;
  pendingNotification = mergeNotification(pendingNotification, notification);
  const result = new Promise((resolve, reject) => pendingWaiters.push({ resolve, reject }));
  drainSnapshots();
  return result;
}
function scheduleSnapshot(notification, folderIds) {
  for (const id of folderIds) dirtyFolders.add(id || null);
  scheduledNotification = mergeNotification(scheduledNotification, notification);
  if (scheduledRefresh) clearTimeout(scheduledRefresh);
  scheduledRefresh = setTimeout(() => {
    const nextNotification = scheduledNotification;
    scheduledNotification = null;
    scheduledRefresh = null;
    return requestSnapshot(nextNotification, false).catch(reportError);
  }, 400);
}
async function folderFor(messageId, type) {
  const message = await messenger.messages.get(messageId);
  const account = (await messenger.accounts.list(true)).find(value => value.id === message.folder.accountId);
  const walk = folders => { for (const folder of folders || []) { if (folder.type === type) return folder; const found = walk(folder.subFolders); if (found) return found; } return null; };
  return walk(account ? account.folders : []);
}
async function perform(request) {
  const id = request.messageId;
  if (request.action === "open") return messenger.messageDisplay.open({ messageId: id, active: true });
  if (request.action === "reply") return messenger.compose.beginReply(id, "replyToSender");
  if (request.action === "delete") return messenger.messages.delete([id], { isUserAction: true });
  if (request.action === "spam") {
    await messenger.messages.update(id, { junk: true });
    const junk = await folderFor(id, "junk");
    if (junk) await messenger.messages.move([id], junk.id, { isUserAction: true });
    return;
  }
  throw new Error("Unsupported action");
}
function actionFolder(id) {
  for (const [folderId, result] of folderCache) {
    if (result.messages.some(message => message.id === id)) return folderId;
  }
  return null; // A CLI action may target a message outside the preview.
}
function connect() {
  port = messenger.runtime.connectNative(HOST);
  port.onMessage.addListener(async request => {
    if (request.type === "ready") {
      try { await requestSnapshot(initialized ? null : { eventId: ++eventId, initial: true }); }
      catch (error) { reportError(error); }
      initialized = true;
      return;
    }
    if (request.type !== "action") return;
    const folderId = actionFolder(request.messageId);
    try {
      await perform(request);
      // Focus the window immediately. A later refresh failure must not turn a
      // successful operation into a failed action or cause a duplicate retry.
      post({ type: "action-result", requestId: request.requestId, ok: true });
      if (request.action !== "reply") scheduleSnapshot(null, [folderId]);
    } catch (error) { post({ type: "action-result", requestId: request.requestId, ok: false, error: String(error.message || error) }); }
  });
  port.onDisconnect.addListener(() => setTimeout(connect, 5000));
  post({ type: "ready" });
}
messenger.messages.onNewMailReceived.addListener(async (folder, messages) => {
  if (folder.type !== "inbox") return;
  const first = messages.messages && messages.messages[0];
  scheduleSnapshot({ eventId: ++eventId, count: (messages.messages || []).length, first: first ? { author: first.author, subject: first.subject } : null }, [folder.id]);
}, false);
messenger.messages.onUpdated.addListener((message, changed) => {
  if (!("read" in changed || "flagged" in changed)) return;
  if (!message.folder?.type || message.folder.type === "inbox") scheduleSnapshot(null, [message.folder?.id]);
});
function foldersChanged(...lists) {
  const ids = new Set();
  for (const list of lists) {
    forgetAttachments(list);
    // Missing headers and partial batches cannot rule out an Inbox change.
    if (list?.id || !list?.messages?.length) ids.add(null);
    for (const message of list?.messages || []) {
      if (!message.folder?.type) ids.add(null);
      else if (message.folder.type === "inbox") ids.add(message.folder.id);
    }
  }
  if (ids.size) scheduleSnapshot(null, ids);
}
messenger.messages.onMoved.addListener((original, moved) => foldersChanged(original, moved));
messenger.messages.onDeleted.addListener(messages => foldersChanged(messages));
if (messenger.messages.onCopied) messenger.messages.onCopied.addListener((original, copies) => foldersChanged(copies));
setInterval(() => requestSnapshot(null).catch(reportError), 600000);
connect();
