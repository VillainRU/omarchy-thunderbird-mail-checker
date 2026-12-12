# Thunderbird Mail Checker

Unread Thunderbird mail in the Omarchy bar — fast, private, and event-driven.

[Omarchy Marketplace](https://plugins.omarchy.org/plugin.html?id=io.github.villainru.thunderbird-mail-checker) · [English](#english) · [Русский](#русский)

![Thunderbird Mail Checker panel](preview.png)

Omarchy plugin `0.2.0` · MailExtension `0.1.6` · Thunderbird `128+`

## English

### Highlights

- Expand an account to see up to five recent unread messages with sender initials, dates and attachment indicators.
- Click a message to open it in Thunderbird. Hover to reply, move it to Trash or mark it as spam.
- Full or privacy-friendly notifications that respect Omarchy's silence mode.
- Automatic recovery when Thunderbird starts or its native bridge restarts.
- No polling process, remote service, credentials, or message bodies.

### Install

> [!IMPORTANT]
> **Manual setup required.** Register the native bridge with `setup` and install the bundled Thunderbird extension separately.

```bash
omarchy plugin add https://github.com/VillainRU/omarchy-thunderbird-mail-checker.git --enable
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker setup
```

The setup command registers the native bridge and prints the bundled XPI path. In Thunderbird, open **Add-ons and Themes → Extensions → gear menu → Install Add-on From File**, select `thunderbird/thunderbird-mail-checker.xpi`, approve its permissions, and restart Thunderbird once.

### Update and diagnose

```bash
omarchy plugin update io.github.villainru.thunderbird-mail-checker --yes
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker setup
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker status
```

Version **0.2.0** uses the same MailExtension **0.1.6** as 0.1.25. If your extension is older, install the bundled XPI in Thunderbird using the steps above.

While offline, the widget retries after 2, 4, 8, 16 and then every 30 seconds. Open the panel or middle-click the widget to retry immediately.

### Remove

Remove the MailExtension in Thunderbird, then remove the Omarchy plugin:

```bash
omarchy plugin remove io.github.villainru.thunderbird-mail-checker
```

## Русский

Показывает непрочитанные письма Thunderbird прямо в панели Omarchy: общий счётчик, аккаунты и пять последних писем для каждого ящика.

### Возможности

- Открытие письма с переходом на рабочее пространство Thunderbird.
- Время, инициалы отправителя и значки вложений в списке писем. При наведении доступны ответ, удаление и пометка как спам.
- Обычные и приватные уведомления с учётом режима тишины Omarchy.
- Автоматическое восстановление связи после запуска или перезапуска Thunderbird.
- Без внешних серверов, доступа к паролям и чтения содержимого писем.

### Установка

> [!IMPORTANT]
> **Требуется ручная настройка.** Зарегистрируйте локальный мост командой `setup` и отдельно установите расширение в Thunderbird.

```bash
omarchy plugin add https://github.com/VillainRU/omarchy-thunderbird-mail-checker.git --enable
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker setup
```

Команда `setup` зарегистрирует локальный мост и покажет путь к XPI. В Thunderbird откройте **Дополнения и темы → Расширения → меню с шестерёнкой → Установить дополнение из файла**, выберите `thunderbird/thunderbird-mail-checker.xpi`, подтвердите разрешения и один раз перезапустите Thunderbird.

### Обновление и диагностика

```bash
omarchy plugin update io.github.villainru.thunderbird-mail-checker --yes
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker setup
~/.config/omarchy/plugins/io.github.villainru.thunderbird-mail-checker/bin/thunderbird-mail-checker status
```

Версия **0.2.0** использует то же расширение **0.1.6**, что и 0.1.25. Если у вас более старая версия расширения, установите XPI в Thunderbird по инструкции выше.

Если связь потеряна, значок тускнеет. Виджет повторяет подключение через 2, 4, 8, 16 секунд и далее каждые 30 секунд. Чтобы подключиться сразу, откройте панель или нажмите на виджет средней кнопкой мыши.

### Удаление

Удалите MailExtension в Thunderbird, затем удалите плагин Omarchy:

```bash
omarchy plugin remove io.github.villainru.thunderbird-mail-checker
```

## Architecture and privacy

The MailExtension reacts to mail events and sends metadata through a native-messaging host and a user-only Unix socket. Inbox events refresh the affected previews, with a full reconciliation every ten minutes. The extension keeps at most five preview headers per Inbox between queries. The bridge writes private (`0600`) state only when the panel data changes. Live diagnostics are available through `status`; the file timestamp is not a heartbeat. Actions are never queued while Thunderbird is offline.

## Development

```bash
make check   # manifests, syntax, unit and protocol regressions
make xpi     # rebuild the companion MailExtension package
```

See [AGENTS.md](AGENTS.md) for contribution guidelines and [CHANGELOG.md](CHANGELOG.md) for release notes.
