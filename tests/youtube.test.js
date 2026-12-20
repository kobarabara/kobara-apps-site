const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const read = file => fs.readFileSync(file + ".html", "utf8");
const guide = read("guide-portal");
const terms = read("terms");
const privacy = read("privacy");

function task(anchor, topic) {
  const start = 'id="' + anchor + '" data-topic="' + topic + '"';
  const sections = guide.split(start);
  assert.equal(sections.length, 2, "one stable help target for " + anchor);
  return sections[1].split("</details>")[0].replace(/<[^>]*>/g, "");
}

test("member playback describes the consent step, offline fallback and return path", () => {
  const member = task("video", "videos");
  assert.match(member, /Freeを含む全プラン/);
  assert.match(member, /「YouTube動画を開く」.*「同意して読み込む」/);
  assert.match(member, /「閉じる」/);
  assert.match(member, /「YouTubeで見る」/);
  assert.match(member, /「すべてのカテゴリ」/);
  assert.doesNotMatch(member, /画像を押し|サムネイルを押/);
  assert.match(guide, /YouTube内の広告は、プランやサポーター加入にかかわらず/);
});

test("member rights confirmation and homepage publication have separate instructions", () => {
  const editor = task("video-edit", "video_edit");
  assert.match(editor, /「会員ページに表示する」/);
  assert.match(editor, /権利と出演者の許可/);
  assert.match(editor, /限定公開.*退団後/);
  const homepage = task("hp-video", "hp_video");
  assert.match(homepage, /「公開HPに掲載する」/);
  assert.match(homepage, /チェックを外し/);
  assert.match(homepage, /限定公開・非公開・公開状態を確認できない/);
  assert.match(homepage, /従来の動画掲載権/);
  assert.match(guide, /href="#hp-video"/);
});

test("terms and privacy anchors link the external policies, data flows and contact path", () => {
  for (const page of [terms, privacy]) {
    assert.equal(page.split('id="youtube"').length, 2);
    assert.match(page, /href="https:\/\/www.youtube.com\/t\/terms"/);
    assert.match(page, /href="contact.html"/);
  }
  assert.match(terms, /href="privacy.html#youtube"/);
  assert.match(terms, /動画の視聴自体にPortalが料金を課すことはありません/);
  assert.match(privacy, /href="https:\/\/policies.google.com\/privacy"/);
  assert.match(privacy, /YouTube Data API v3/);
  assert.match(privacy, /動画ID.*IPアドレス.*Cookie/);
  assert.match(privacy, /同意しないとき/);
});
