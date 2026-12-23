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

test("member playback describes the thumbnail, fallback and return path", () => {
  const member = task("video", "videos");
  assert.match(member, /Freeを含む全プラン/);
  assert.match(member, /サムネイル.*中央.*「▶」.*画像が出なくても/);
  assert.match(member, /動画の画像はYouTubeから読み込みます。.*「YouTube動画について」/);
  assert.doesNotMatch(member, /IPアドレス|動画ID|端末情報|参照元のサイト/);
  assert.match(member, /同じ枠.*YouTubeの再生ボタン/);
  assert.match(member, /別の動画.*前の動画は止まります/);
  assert.match(member, /公開HP.*同じ手順/);
  assert.doesNotMatch(guide, /「YouTube動画を開く」/);
  assert.match(member, /「閉じる」/);
  assert.match(member, /「YouTubeで見る」/);
  assert.match(member, /「キーワード」.*「全カテゴリ」.*「検索」/);
  assert.doesNotMatch(guide, /「同意して読み込む」|「送信内容と利用規約」|同意後は/);
  assert.match(guide, /YouTube内の広告は、プランやサポーター加入にかかわらず/);
});

test("member rights confirmation and homepage publication have separate instructions", () => {
  const editor = task("video-edit", "video_edit");
  assert.match(editor, /「＋ 動画を追加」.*「＋ 追加」/);
  assert.match(editor, /「会員ページに表示する」/);
  assert.match(editor, /権利と出演者の許可/);
  assert.match(editor, /限定公開.*退団後/);
  const homepage = task("hp-video", "hp_video");
  assert.match(homepage, /「公開HPに掲載する」/);
  assert.match(homepage, /サムネイル中央の「▶」.*同じ枠.*再生ボタン/);
  assert.match(homepage, /チェックを外し/);
  assert.match(homepage, /公開動画と限定公開動画/);
  assert.match(homepage, /限定公開でも、URLを知っている人は誰でも視聴・再共有/);
  assert.match(homepage, /この動画と紹介文を、団員以外にも公開する許可を確認しました。/);
  assert.match(homepage, /HP掲載確認待ち/);
  assert.match(homepage, /1本ずつ確認して保存するまで非表示/);
  assert.match(homepage, /会員ページを非表示にしてもHPの掲載は止まりません/);
  assert.match(homepage, /「保存前に確認する」.*「この内容で保存する」/);
  assert.doesNotMatch(homepage, /一般公開のみ|確認できた動画だけ|確認エラーの解消後/);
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
  assert.match(terms, /公開動画・限定公開動画/);
  assert.match(privacy, /事前送信しません/);
  assert.match(privacy, /サムネイルを表示するとき.*再生ボタンを押す前.*i\.ytimg\.com.*動画ID.*画像の届け先.*IPアドレス.*参照元のページのURLを送らない/);
  assert.match(privacy, /再生ボタンを押したとき.*プライバシー強化モード/);
  assert.doesNotMatch(privacy, /YouTube Data API v3/);
  assert.match(privacy, /動画ID.*IPアドレス.*Cookie/);
  assert.doesNotMatch(privacy, /同意しないとき|同意して読み込む|読み込むたびに同意/);
});
