.pragma library

function safeJson(raw, fallback) {
  try { return JSON.parse(String(raw || "")) } catch (error) { return fallback }
}

function localeCode(source, systemLocale, thunderbirdLocale) {
  var raw = source === "thunderbird" ? thunderbirdLocale : systemLocale
  return String(raw || "en").toLowerCase().indexOf("ru") === 0 ? "ru" : "en"
}

var catalog = {
  en: {
    title: "Thunderbird Mail Checker", systemLanguage: "System language",
    thunderbirdLanguage: "Thunderbird language", full: "Full", private: "Private",
    unreadLabel: "Unread", noUnread: "No unread messages", offline: "Thunderbird is offline",
    notifications: "Notifications", reconnect: "Reconnect", noSubject: "(No subject)", unknown: "Unknown sender",
    reply: "Reply", delete: "Move to Trash", spam: "Mark as spam", attachment: "Attachment",
    important: "Important", setup: "Run setup to connect Thunderbird", newMail: "New mail",
    newMailPrivate: "New mail in Thunderbird", stale: "Last update", restartBridge: "Restart Thunderbird bridge"
  },
  ru: {
    title: "Почта Thunderbird", systemLanguage: "Язык системы",
    thunderbirdLanguage: "Язык Thunderbird", full: "Полные", private: "Приватные",
    unreadLabel: "Непрочитанные", noUnread: "Нет непрочитанных писем", offline: "Thunderbird не подключён",
    notifications: "Уведомления", reconnect: "Подключиться", noSubject: "(Без темы)", unknown: "Неизвестный отправитель",
    reply: "Ответить", delete: "В Корзину", spam: "В Спам", attachment: "Вложение",
    important: "Важное", setup: "Выполните настройку подключения Thunderbird", newMail: "Новые письма",
    newMailPrivate: "Новое письмо в Thunderbird", stale: "Последнее обновление", restartBridge: "Перезапустить мост Thunderbird"
  }
}

function text(lang, key) {
  return (catalog[lang] || catalog.en)[key] || key
}

function sender(author) {
  var raw = String(author || "").trim()
  var parts = raw.match(/^(.*)<([^<>]+)>$/)
  var name = parts ? parts[1].trim().replace(/^"(.*)"$/, "$1").trim() : raw
  var address = parts ? parts[2] : ""
  var words = (name || address).split("@")[0].split(/\s+/)
  var initials = Array.from(words[0])[0] || "?"
  if (words.length > 1) initials += Array.from(words[words.length - 1])[0] || ""
  return { name: name || address, address: name && address !== name ? address : "", initials: initials.toUpperCase() }
}
