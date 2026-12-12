import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Ui
import "Model.js" as Model

Panel {
  id: root
  moduleName: "io.github.villainru.thunderbird-mail-checker"
  ipcTarget: "io.github.villainru.thunderbird-mail-checker"

  property var anchorItem: null
  property var hostWidget: null
  readonly property var barIdentity: hostWidget || root
  property var snapshot: ({ accounts: [], unreadTotal: 0 })
  property string privacyMode: String(setting("privacyMode", "full"))
  property int notifiedEvent: 0
  property int nextRequestId: 0
  property bool actionPending: false
  property bool restartPending: false
  property bool socketOnline: false
  property int reconnectDelay: 2000
  property var expandedAccounts: ({})
  readonly property string lang: Model.localeCode("thunderbird", "", snapshot.thunderbirdLanguage)
  readonly property int unreadCount: Number(snapshot.unreadTotal || 0)
  readonly property string tooltip: !bridgeActive ? tr("offline")
    : unreadCount > 0 ? tr("unreadLabel") + " · " + unreadCount : tr("noUnread")
  readonly property var accounts: snapshot.accounts || []
  readonly property string socketPath: String(Quickshell.env("XDG_RUNTIME_DIR") || "/tmp") + "/thunderbird-mail-checker.sock"
  readonly property var bridgeSocket: bridgeSocketLoader.item
  readonly property bool bridgeConnected: socketOnline && bridgeSocket !== null
  readonly property bool bridgeActive: bridgeConnected && snapshot.connected === true

  function tr(key) { return Model.text(lang, key) }
  function persistSettings(values) {
    var entry = { id: root.moduleName }
    for (var existing in root.settings) if (existing !== "id") entry[existing] = root.settings[existing]
    for (var key in values) entry[key] = values[key]

    root.settings = entry
    if (root.hostWidget && "settings" in root.hostWidget) root.hostWidget.settings = entry
    if (root.bar && root.bar.shell && typeof root.bar.shell.updateEntryInline === "function")
      root.bar.shell.updateEntryInline(root.moduleName, entry)
  }
  function choosePrivacyMode(mode) {
    privacyMode = mode
    persistSettings({ privacyMode: mode })
  }
  function open() { controller.show(); refresh() }
  function close() { controller.hide() }
  function toggle() { opened ? close() : open() }
  function closeForPopoutSwitch() { root.close() }
  function resetConnectionState() {
    actionPending = false
    restartPending = false
    socketOnline = false
  }
  function recreateSocket() {
    socketOnline = false
    bridgeSocketLoader.active = false
    socketCreateTimer.restart()
  }
  function refresh() {
    if (!bridgeConnected) {
      reconnectDelay = 2000
      recreateSocket()
    }
  }
  function restartBridge() {
    if (restartPending || !bridgeConnected) return
    restartPending = true
    bridgeSocket.write('{"type":"restart"}\n')
    bridgeSocket.flush()
  }
  function applySnapshot(raw) {
    var parsed = typeof raw === "string" ? Model.safeJson(raw, null) : raw
    if (!parsed || typeof parsed !== "object") return
    snapshot = parsed
    var event = Number(parsed.notification && parsed.notification.eventId || 0)
    if (event > notifiedEvent) {
      notifiedEvent = event
      var notification = parsed.notification || {}
      // omarchy-notification-send defaults to the privileged "omarchy-action"
      // identity, whose user-action confirmations intentionally bypass DND.
      // Mail is an ordinary application notification and must follow Omarchy's
      // global Silence Notifications setting.
      notificationProc.command = ["omarchy-notification-send", "--app-name", "Thunderbird Mail Checker", notificationText(notification)]
      notificationProc.running = true
    }
  }
  function notificationText(notification) {
    var count = Number(notification.count || 0)
    if (privacyMode === "private") return tr("newMailPrivate") + (count > 1 ? ": " + count : "")
    var first = notification.first || {}
    if (count > 1) return tr("newMail") + ": " + count
    return (first.author || tr("newMail")) + " — " + (first.subject || "")
  }
  function runAction(action, message) {
    if (!message || !message.id || actionPending || !bridgeConnected) return
    actionPending = true
    nextRequestId += 1
    bridgeSocket.write(JSON.stringify({ type: "action", requestId: "qml-" + nextRequestId, action: action, messageId: Number(message.id) }) + "\n")
    bridgeSocket.flush()
  }
  function accountKey(account, index) {
    return String(account.email || account.name || index)
  }
  function accountExpanded(account, index) {
    return Boolean(expandedAccounts[accountKey(account, index)])
  }
  function toggleAccount(index) {
    if (!accounts[index]) return
    var next = {}
    for (var key in expandedAccounts) next[key] = expandedAccounts[key]
    var key = accountKey(accounts[index], index)
    next[key] = !Boolean(next[key])
    expandedAccounts = next
  }

  Loader {
    id: bridgeSocketLoader
    active: true
    sourceComponent: Component {
      Socket {
        path: root.socketPath
        parser: SplitParser {
          onRead: function(line) {
            var message = Model.safeJson(line, null)
            if (message && message.type === "status") root.applySnapshot(message.status)
            else if (message && message.type === "action-result") root.actionPending = false
          }
        }
        onConnectedChanged: {
          if (connected) {
            root.socketOnline = true
            root.reconnectDelay = 2000
            root.restartPending = false
            write('{"type":"subscribe"}\n')
            flush()
          } else {
            root.resetConnectionState()
          }
        }
        onError: function(error) { root.resetConnectionState() }
        Component.onCompleted: connected = true
      }
    }
  }
  Timer {
    id: reconnectTimer
    interval: root.reconnectDelay
    repeat: true
    running: !root.socketOnline
    onTriggered: {
      root.reconnectDelay = Math.min(30000, root.reconnectDelay * 2)
      root.recreateSocket()
    }
  }
  Timer { id: socketCreateTimer; interval: 1; repeat: false; onTriggered: bridgeSocketLoader.active = true }

  Process { id: notificationProc }

  KeyboardPanel {
    id: popup
    anchorItem: root.anchorItem
    owner: root.barIdentity
    bar: root.bar
    open: root.opened
    contentWidth: popup.fittedContentWidth(Style.space(488))
    contentHeight: popup.fittedContentHeight(view.implicitHeight, Style.space(610))

    MailView {
      id: view
      anchors.fill: parent
      panel: root
    }
  }
}
