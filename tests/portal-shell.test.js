const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const guide = fs.readFileSync(path.join(__dirname, "../guide-portal.html"), "utf8");
function section(id) {
  const chunks = guide.split('<details class="task" id="' + id + '"');
  assert.equal(chunks.length, 2);
  return chunks[1].split("</details>")[0].replace(/<[^>]*>/g, "");
}
test("guide names both ways to open the butler", () => {
  assert.match(section("help"), /ページ下部.*「こばら執事に聞く」.*「メニュー」/);
  assert.match(section("help"), /「この画面の使い方」.*「操作から探す」/);
});
test("survey retention distinguishes named and anonymous text wherever departure is explained", () => {
  const retention = section("survey-retention");
  assert.match(retention, /記名式.*回答者名.*自由記述は削除.*選択肢・日付・評価は集計/);
  assert.match(retention, /匿名式.*自由記述も残ります/);
  assert.match(retention, /再入団しても.*再通知先にも自動では戻りません/);
  const departure = section("member-departure");
  assert.match(departure, /記名式の自由記述は削除.*匿名式の自由記述は残ります/);
  assert.match(departure, /申請がある場合は「承認して退団を確定」.*申請がない場合は「退団を確定して削除」/);
  assert.match(departure, /「退団申請一覧へ」.*「編集へ戻る」/);
  assert.match(departure, /最後の団体.*「残してマイページへ」/);
  assert.doesNotMatch(guide, /自由記述に(入力した|書かれた)氏名などは残ります/);
});
test("survey guide explains why the total may exceed the list of names", () => {
  const results = section("survey-results");
  assert.match(section("survey-access"), /集計のみ.*名前を表示しない回答.*団員名あり.*回答総数/);
  assert.match(results, /「回答総数」.*退団.*「回答対象者一覧」/);
  assert.match(results, /「団員名あり」.*「集計のみ」.*「質問ごとの集計」/);
  assert.match(results, /匿名式では名前と回答内容を結び付けて表示しません/);
});
test("homepage instructions follow the page order and distinguish the public album from editing", () => {
  const top = section("hp-top");
  assert.match(top, /ロゴのすぐ下.*「トップ写真・スライドショー」/);
  assert.ok(!top.includes("トップ写真を設定する"));
  assert.match(section("album-add"), /「演奏会情報」.*「活動アルバム」.*「練習風景を追加する」/);
  assert.match(section("album-publish"), /「活動アルバムを管理する」.*団員限定/);
  assert.match(section("album-manage"), /表紙.*「編集」.*団員限定に戻ります/);
  assert.match(section("album"), /「すべての記録を見る」.*「年」.*「種類」.*「絞り込む」.*「絞り込みを解除」/);
});
test("video removal is separate from hiding the recording or leaving the add screen", () => {
  const help = section("video-remove");
  for (const text of ["「編集」", "「削除」", "「この動画を削除しますか？」", "YouTubeの元動画は残ります",
    "取り消せません", "追加中は削除ボタンがありません", "HP編集担当者に掲載解除を依頼", "「会員ページに表示する」"]) {
    assert.ok(help.includes(text), text);
  }
  assert.ok(guide.includes('href="#video-remove"'));
});
