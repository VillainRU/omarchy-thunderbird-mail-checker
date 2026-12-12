const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")

const source = fs.readFileSync(path.join(__dirname, "..", "Model.js"), "utf8")
const model = {}
vm.runInNewContext(source.replace(/^\.pragma library/, ""), model)

function checkSender(author, name, address, initials) {
  assert.deepEqual({ ...model.sender(author) }, { name, address, initials })
}

checkSender('"Анна Ветрова" <anna@example.org>', "Анна Ветрова", "anna@example.org", "АВ")
checkSender("Orbit Design Team <hello@example.org>", "Orbit Design Team", "hello@example.org", "OT")
checkSender("mail@example.com", "mail@example.com", "", "M")
checkSender("<mail@example.com>", "mail@example.com", "", "M")
checkSender("Mail <mail@example.com>", "Mail", "mail@example.com", "M")
checkSender("📔 Notes", "📔 Notes", "", "📔N")
checkSender(null, "", "", "?")

console.log("mail sender display: ok")
