const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync("assets/layout.js", "utf8");

function load({path = "/privacy.html", from = "", previous} = {}) {
  const origin = "https://apps.kobaracreative.com";
  let click;
  let backs = 0;
  let prevented = false;
  const link = {href: "/", addEventListener: (_, handler) => { click = handler; }};
  const header = {querySelector: () => header.innerHTML.includes("data-site-back") ? link : null};
  const navigation = previous && {
    currentEntry: {index: 1},
    canGoBack: true,
    entries: () => [{url: previous}],
    back: () => { backs++; return {finished: Promise.resolve()}; },
  };
  vm.runInNewContext(source, {
    URL, location: new URL(path, origin), window: {navigation}, navigator: {},
    document: {
      referrer: from, body: {dataset: {page: path.slice(1)}},
      getElementById: id => id === "site-header" ? header : null,
      addEventListener() {},
    },
  });
  return {
    html: header.innerHTML, href: link.href,
    click: (modifiers = {}) => {
      click({button: 0, preventDefault: () => { prevented = true; }, ...modifiers});
      return {backs, prevented};
    },
  };
}

test("main page does not show a redundant back link", () => {
  assert.doesNotMatch(load({path: "/index.html"}).html, /data-site-back/);
});
test("direct entry and prior off-site entry go to the homepage", () => {
  assert.equal(load().href, "/");
  const page = load({from: "https://other.test/guide-portal", previous: "https://other.test/guide-portal"});
  assert.equal(page.href, "/");
  assert.deepEqual(page.click(), {backs: 0, prevented: false});
});
test("go back to a known site page or use its link on older browsers", () => {
  const from = "https://apps.kobaracreative.com/guide-portal#member-departure";
  const page = load({from, previous: from});
  assert.equal(page.href, from);
  assert.deepEqual(page.click(), {backs: 1, prevented: true});
  const olderBrowser = load({from});
  assert.equal(olderBrowser.href, from);
  assert.deepEqual(olderBrowser.click(), {backs: 0, prevented: false});
});

test("the new nested article has a root fallback when opened from a shortcut", () => {
  const article = load({path: "/blog/ensemble-portal.html"});
  assert.match(article.html, /href="\/" data-site-back/);
  assert.equal(article.href, "/");
  assert.deepEqual(article.click(), {backs: 0, prevented: false});
});

test("return to the new article from the guide on modern and older browsers", () => {
  const from = "https://apps.kobaracreative.com/blog/ensemble-portal.html";
  const current = "/guide-portal.html#daily";
  const modern = load({path: current, from, previous: from});
  assert.equal(modern.href, from);
  assert.deepEqual(modern.click(), {backs: 1, prevented: true});
  const older = load({path: current, from});
  assert.equal(older.href, from);
  assert.deepEqual(older.click(), {backs: 0, prevented: false});
});
