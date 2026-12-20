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
test("video removal is separate from hiding the recording or leaving the add screen", () => {
  const help = section("video-remove");
  for (const text of ["「編集」", "「削除」", "「この動画を削除しますか？」", "YouTubeの元動画は残ります",
    "取り消せません", "追加中は削除ボタンがありません", "HP編集担当者に掲載解除を依頼", "「会員ページに表示する」"]) {
    assert.ok(help.includes(text), text);
  }
  assert.ok(guide.includes('href="#video-remove"'));
});
