const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../guide-portal.html"), "utf8");
function section(id) {
  const start = html.indexOf('<details class="task" id="' + id + '"');
  assert.ok(start >= 0, id);
  return html.slice(start, html.indexOf("</details>", start)).replace(/<[^>]+>/g, "");
}

test("invitation copies are per applicant, chosen each time without granting rights", () => {
  const steps = section("invite-copy");
  for (const label of ["入会希望者管理", "CC・BCCを追加", "団員名・パートで検索", "選択を解除",
    "今回の1通だけ", "権限は変わりません", "承認", "招待メールを再送", "招待メールを送信",
    "本人専用の参加リンク", "BCCのアドレスは他の受信者に見えません", "本文に個人名は入りません"]) {
    assert.ok(steps.includes(label), label);
  }
  assert.match(section("applicants"), /承認済み・入会手続き待ち/);
  assert.ok(html.includes('href="#invite-copy"'));
});

test("ongoing application alerts and permission assignments are distinct from CC and BCC", () => {
  const steps = section("join-alert");
  assert.match(steps, /入会申請の担当者設定/);
  assert.match(steps, /通知・権限を保存/);
  assert.match(steps, /担当者設定を変更せず/);
  assert.doesNotMatch(steps, /通知先を保存|1行ずつメールアドレス/);
});
