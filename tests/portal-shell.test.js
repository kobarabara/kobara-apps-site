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
