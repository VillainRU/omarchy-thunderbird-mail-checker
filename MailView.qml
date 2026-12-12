import QtQuick
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Item {
  id: view
  required property var panel

  readonly property color ink: Util.mix(Commons.Color.popups.text,
    Util.luminance(Commons.Color.popups.background) < 0.18 ? Qt.color("white") : Qt.color("black"), 0.82)
  readonly property color secondary: Util.alpha(ink, 0.73)
  readonly property color line: Util.alpha(ink, 0.12)
  readonly property color accent: Commons.Color.accent
  readonly property color accountColor: Util.mix(Commons.Color.popups.text, ink, 0.22)
  readonly property bool empty: !panel.accounts.length
  implicitHeight: header.height + content.implicitHeight + footer.height

  function timestamp(value) {
    if (!value) return ""
    var date = new Date(value)
    if (isNaN(date.getTime())) return ""
    var now = new Date()
    var format = date.toDateString() === now.toDateString() ? "HH:mm"
      : date.getFullYear() === now.getFullYear() ? "d MMM" : "dd.MM.yy"
    return Qt.locale(panel.lang).toString(date, format)
  }

  component Label: Text {
    textFormat: Text.PlainText
    color: view.ink
    font.family: Style.font.family
    font.pixelSize: Style.font.body
    elide: Text.ElideRight
    maximumLineCount: 1
  }

  component IconButton: Button {
    width: Style.space(30)
    height: width
    horizontalPadding: 0
    verticalPadding: 0
    iconSize: Style.font.heading
    foreground: hot ? view.accent : view.secondary
    accent: view.accent
  }

  Item {
    id: header
    width: parent.width
    height: Style.space(46)

    Label {
      id: envelope
      x: Style.space(4)
      text: "󰇮"
      font.pixelSize: Style.font.display
      color: view.accent
    }
    Label {
      anchors.left: envelope.right
      anchors.leftMargin: Style.space(12)
      anchors.right: total.left
      anchors.rightMargin: Style.space(8)
      anchors.verticalCenter: envelope.verticalCenter
      text: "Thunderbird"
      font.pixelSize: Style.font.heading
      font.bold: true
    }
    Label {
      id: total
      anchors.right: restart.left
      anchors.rightMargin: Style.space(8)
      anchors.verticalCenter: envelope.verticalCenter
      width: Math.min(implicitWidth, header.width * 0.4)
      text: view.empty ? "" : view.panel.tr("unreadLabel") + " · " + view.panel.unreadCount
      color: view.secondary
    }
    IconButton {
      id: restart
      anchors.right: parent.right
      anchors.verticalCenter: envelope.verticalCenter
      iconText: "󰑐"
      iconSpinning: view.panel.restartPending && view.panel.opened
      tooltipText: view.panel.tr(view.panel.bridgeConnected ? "restartBridge" : "reconnect")
      onClicked: view.panel.bridgeConnected ? view.panel.restartBridge() : view.panel.refresh()
    }
  }

  Flickable {
    id: scroll
    anchors.top: header.bottom
    anchors.bottom: footer.top
    width: parent.width
    contentWidth: width
    contentHeight: content.implicitHeight
    clip: true
    boundsBehavior: Flickable.StopAtBounds

    WheelScroll { flickable: scroll; stepHeight: Style.space(62) }

    Column {
      id: content
      width: scroll.width
      spacing: Style.space(8)

      Rectangle {
        visible: view.empty || !view.panel.bridgeActive
        width: parent.width
        height: notice.implicitHeight + Style.space(view.empty ? 40 : 16)
        radius: Style.cornerRadius
        color: Util.alpha(view.panel.bridgeActive ? view.accountColor : view.accent, 0.08)
        Text {
          id: notice
          anchors.centerIn: parent
          width: parent.width - Style.space(24)
          text: view.panel.tr(view.panel.bridgeActive ? "noUnread" : view.panel.snapshot.setupRequired ? "setup" : "offline")
          textFormat: Text.PlainText
          wrapMode: Text.WordWrap
          horizontalAlignment: Text.AlignHCenter
          font.family: Style.font.family
          font.pixelSize: Style.font.subtitle
          color: view.ink
        }
      }

      Repeater {
        model: view.panel.opened ? view.panel.accounts : []
        delegate: Column {
          id: account
          required property var modelData
          required property int index
          readonly property bool expanded: view.panel.accountExpanded(modelData, index)
          width: content.width

          Rectangle {
            width: parent.width
            height: Style.space(38)
            radius: Style.cornerRadius
            color: Util.alpha(view.accountColor, accountTap.containsMouse ? 0.18 : 0.09)

            Label {
              id: arrow
              x: Style.space(12)
              anchors.verticalCenter: parent.verticalCenter
              text: account.expanded ? "" : ""
              color: view.accountColor
              font.pixelSize: Style.font.heading
            }
            Label {
              anchors.left: arrow.right
              anchors.leftMargin: Style.space(10)
              anchors.right: badge.left
              anchors.rightMargin: Style.space(10)
              anchors.verticalCenter: parent.verticalCenter
              text: account.modelData.email || account.modelData.name || ""
              color: view.accountColor
              font.bold: true
              font.pixelSize: Style.font.subtitle
            }
            Rectangle {
              id: badge
              anchors.right: parent.right
              anchors.rightMargin: Style.space(10)
              anchors.verticalCenter: parent.verticalCenter
              width: Math.max(Style.space(26), count.implicitWidth + Style.space(14))
              height: Style.space(21)
              radius: height / 2
              color: view.accent
              Label {
                id: count
                anchors.centerIn: parent
                text: String(account.modelData.unreadCount || 0)
                color: Util.luminance(view.accent) > 0.18 ? "black" : "white"
                font.bold: true
              }
            }
            MouseArea {
              id: accountTap
              anchors.fill: parent
              hoverEnabled: true
              cursorShape: Qt.PointingHandCursor
              onClicked: view.panel.toggleAccount(account.index)
            }
          }

          Repeater {
            model: account.expanded ? account.modelData.messages || [] : []
            delegate: Rectangle {
              id: mail
              required property var modelData
              required property int index
              readonly property var sender: Model.sender(modelData.author)
              readonly property color tint: Util.mix(view.accountColor, view.accent, (sender.name.charCodeAt(0) % 5 || 0) / 4)
              width: account.width
              height: Style.space(62)
              radius: Style.cornerRadius
              color: hover.hovered ? Util.alpha(view.ink, 0.07) : "transparent"
              HoverHandler { id: hover }

              Rectangle {
                visible: mail.index > 0
                x: summary.x
                width: parent.width - x - Style.space(10)
                height: 1
                color: view.line
              }
              Rectangle {
                id: avatar
                anchors.verticalCenter: parent.verticalCenter
                x: Style.space(8)
                width: Style.space(36)
                height: width
                radius: width / 2
                color: Util.alpha(mail.tint, 0.16)
                Label {
                  anchors.centerIn: parent
                  text: mail.sender.initials
                  color: Util.mix(mail.tint, view.ink, 0.24)
                  font.bold: true
                  font.pixelSize: Style.font.subtitle
                }
              }
              Column {
                id: summary
                anchors.left: avatar.right
                anchors.leftMargin: Style.space(12)
                anchors.right: actions.left
                anchors.rightMargin: Style.space(8)
                anchors.verticalCenter: parent.verticalCenter
                spacing: Style.space(3)

                Item {
                  width: parent.width
                  height: senderName.implicitHeight
                  Label {
                    id: senderName
                    width: Math.min(implicitWidth, mail.sender.address ? parent.width * 0.6 : parent.width)
                    text: mail.sender.name || view.panel.tr("unknown")
                    font.bold: true
                    font.pixelSize: Style.font.subtitle
                  }
                  Label {
                    anchors.left: senderName.right
                    anchors.leftMargin: Style.space(8)
                    anchors.right: parent.right
                    anchors.baseline: senderName.baseline
                    text: mail.sender.address
                    elide: Text.ElideMiddle
                    visible: width > Style.space(48)
                    color: Util.alpha(view.ink, 0.63)
                    font.pixelSize: Style.font.bodySmall
                  }
                }
                Label {
                  width: parent.width
                  text: mail.modelData.subject || view.panel.tr("noSubject")
                  color: view.secondary
                }
              }

              Row {
                id: actions
                anchors.right: parent.right
                anchors.rightMargin: Style.space(6)
                anchors.verticalCenter: parent.verticalCenter
                spacing: Style.space(2)
                Repeater {
                  model: hover.hovered ? [
                    { icon: "", action: "reply" },
                    { icon: "󰆴", action: "delete" },
                    { icon: "󰀪", action: "spam" }
                  ] : []
                  delegate: IconButton {
                    required property var modelData
                    iconText: modelData.icon
                    tooltipText: view.panel.tr(modelData.action)
                    enabled: view.panel.bridgeActive && !view.panel.actionPending
                    onClicked: view.panel.runAction(modelData.action, mail.modelData)
                  }
                }
                Column {
                  visible: !hover.hovered
                  spacing: Style.space(3)
                  Label {
                    anchors.right: parent.right
                    text: view.timestamp(mail.modelData.date)
                    color: view.secondary
                    font.pixelSize: Style.font.bodySmall
                  }
                  Label {
                    anchors.right: parent.right
                    text: (mail.modelData.hasAttachments ? "" : "") + (mail.modelData.flagged ? " " : "")
                    color: mail.modelData.flagged ? view.accent : view.accountColor
                    height: Style.space(16)
                    font.pixelSize: Style.font.icon
                  }
                }
              }

              Item {
                anchors.fill: parent
                anchors.rightMargin: hover.hovered ? actions.width + Style.space(6) : 0
                HoverHandler { cursorShape: Qt.PointingHandCursor }
                TapHandler {
                  acceptedButtons: Qt.LeftButton
                  gesturePolicy: TapHandler.DragThreshold
                  onTapped: view.panel.runAction("open", mail.modelData)
                }
              }
            }
          }
        }
      }
    }
  }

  Rectangle {
    anchors.right: parent.right
    anchors.rightMargin: -Style.space(5)
    width: Style.space(2)
    height: scroll.height * scroll.visibleArea.heightRatio
    y: scroll.y + scroll.height * scroll.visibleArea.yPosition
    visible: scroll.contentHeight > scroll.height && scroll.height > 0
    color: Util.alpha(view.accountColor, 0.55)
  }

  Item {
    id: footer
    width: parent.width
    height: modes.implicitHeight + Style.space(22)
    anchors.bottom: parent.bottom

    Rectangle {
      y: Style.space(8)
      width: parent.width
      height: 1
      color: view.line
    }
    Label {
      anchors.left: parent.left
      anchors.leftMargin: Style.space(6)
      anchors.right: modes.left
      anchors.rightMargin: Style.space(6)
      anchors.verticalCenter: modes.verticalCenter
      text: "󰂚  " + view.panel.tr("notifications")
      color: view.secondary
    }
    ButtonGroup {
      id: modes
      anchors.right: parent.right
      anchors.bottom: parent.bottom
      options: [
        { value: "full", label: view.panel.tr("full") },
        { value: "private", label: view.panel.tr("private"), icon: "󰌾" }
      ]
      value: view.panel.privacyMode
      foreground: view.ink
      accent: view.accent
      background: "transparent"
      spacing: Style.space(4)
      onChanged: function(value) { view.panel.choosePrivacyMode(value) }
    }
  }
}
