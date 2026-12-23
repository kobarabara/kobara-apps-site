const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const page = fs.readFileSync("guide-portal.html", "utf8");

function task(id, topic) {
  const text = page.split('id="' + id + '" data-topic="' + topic + '"');
  assert.equal(text.length, 2, id);
  assert.ok(page.includes('href="#' + id + '"'));
  return text[1].split("</details>")[0].replace(/<[^>]+>/g, "");
}

test("scores and videos are reviewed before sending, and comments are per delivery", () => {
  for (const id of ["score", "video"]) {
    const guide = task(id+"-mail", id+"_notify");
    assert.match(guide, /Standard以上/);
    assert.match(guide, /「コメント（任意）」/);
    assert.match(guide, /「送信内容を確認」.*「通知を送信する」/);
    assert.match(guide, /今回のメールだけ/);
    assert.match(guide, /500文字以内/);
    assert.match(guide, /空欄/);
  }
  const video = task("video-mail","video_notify");
  assert.match(video, /「動画の共有通知」.*「共有通知」/);
  assert.match(video, /会員用の一覧/);
  assert.match(video, /YouTubeのURLは.*貼らず/);
});
test("posting a notice and sending a notification have distinct completion steps", () => {
  const notice = task("notice-mail","notice_edit");
  assert.match(notice, /団員全員/);
  assert.match(notice, /送信内容を確認.*保存して通知を送信する/);
  assert.match(notice, /「送らない」→「保存」/);
  assert.match(task("notice-post","notice_post"), /ホームへ戻る/);
});
test("sender registration, proxy sign-off, review and delivery history", () => {
  const senders = task("mail-senders","mail_senders");
  assert.match(senders, /オーナー・管理者/);
  assert.match(senders, /登録を解除.*解除を確定する/);
  const proxy = task("mail-proxy","mail_proxy");
  assert.match(proxy, /送信者　田中 花子/);
  assert.match(proxy, /送信者：田中 花子（代理送信　佐藤 太郎）/);
  assert.match(task("mail-review","mail_review"), /修正する/);
  assert.match(task("mail-history","mail_history"), /送信履歴/);
});

test("invitation help can be followed without signing in", () => {
  assert.match(task("join", "join"), /団体の承認後.*迷惑メール/);
  const help = task("invite-delivery", "invite_delivery");
  assert.match(help, /迷惑メールフォルダ.*団体名で検索/);
  assert.match(help, /入会手続きへ進む/);
  assert.match(help, /宛先と配信状況の確認.*必要な場合だけ再送/);
  assert.doesNotMatch(help, /マイページ|メニュー/);
  assert.match(task("invite-login","invite"), /入会手続きへ進む/);
  assert.match(task("mail-help","mail_help"), /招待メールが届かないとき/);
});

test("delivery help distinguishes provider acceptance from membership, inbox placement and opens", () => {
  const status = task("invite-status", "invite_status");
  for (const label of ["入会希望者管理", "招待メール", "送信受付済み", "配信遅延", "受信サーバーに到着",
    "配信失敗", "未確認", "最終送信", "再送回数（記録開始後）", "迷惑メールフォルダ"]) {
    assert.ok(status.includes(label), label);
  }
  assert.match(status, /本人宛て.*CC・BCCの控え.*入会手続きは別/);
  assert.match(status, /受信箱に入ったか、開封したかは分かりません/);
  assert.match(status, /再送せず/);
  assert.match(task("invite-delivery", "invite_delivery"), /参加申請が承認されました/);
});
