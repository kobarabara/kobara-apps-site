const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const script = fs.readFileSync("assets/layout.js", "utf8");

test("one random ID per 30 days, no query or referrer, privacy signals honored", () => {
  const events = [];
  let saved, click, time = 0;
  function open(navigator = {}, referrer = "") {
    vm.runInNewContext(script, {
      navigator, crypto: require("node:crypto"), URL, Date: { now: () => time },
      document: { referrer, body: { dataset: { page: "index.html" } }, getElementById: () => null,
        addEventListener: (_, fn) => { click = fn; } },
      localStorage: { getItem: () => saved, setItem: (_, value) => { saved = value; } },
      fetch: async (url, opts) => {
        if (url.pathname === "/public/site-visits/") {
          assert.equal(opts.credentials, "omit");
          assert.equal(opts.referrerPolicy, "no-referrer");
          assert.deepEqual(Object.keys(JSON.parse(opts.body)), ["visitor", "page", "event"]);
          events.push({...JSON.parse(opts.body), ...Object.fromEntries(url.searchParams)});
        }
        return {ok: true, json: async () => ({})};
      }
    });
  }
  open({userAgent: "iPad"}, "https://www.google.co.jp/search?q=private");
  time = 29 * 86400000;
  open();
  for (const origin of ["https://music.kobaracreative.com", "https://schedule-engine-kobarabara-412f5655eb4f.herokuapp.com", "https://example.com"])
    click({target: {closest: () => ({origin})}});
  click({target: {closest: () => new URL("https://schedule-engine-kobarabara-412f5655eb4f.herokuapp.com/guide/")}});
  time += 86400000;
  open();
  open({globalPrivacyControl: true});
  open({doNotTrack: "1"});
  assert.deepEqual(events.map(e => e.event), ["view", "view", "portal", "scheduler", "view"]);
  assert.deepEqual(Object.keys(events[0]), ["visitor","page","event","source","device"]);
  assert.equal(events[0].source, "google");
  assert.equal(events[0].device, "tablet");
  assert.equal(events[1].source, "direct");
  assert.equal(JSON.stringify(events).includes("private"), false);
  assert.equal(events[0].visitor, events[3].visitor);
  assert.notEqual(events[0].visitor, events[4].visitor);
});

for (const asset of ["layout.js", "layout-footer-center.js"]) {
  test(asset + " counts Life links only on listed pages without leaking query strings", () => {
    const origin = "https://kobara-life-c296cae35f1f.herokuapp.com";
    const life = new URL(origin + "/?private=1");
    const other = [new URL(origin + ".example.org/"), new URL(origin + "/guide/"),
      new URL(origin + "/guide/help/"), { origin, pathname: "/", closest: () => ({}) }];
    function visit(links, navigator = {}) {
      const events = [];
      let click;
      vm.runInNewContext(fs.readFileSync("assets/" + asset, "utf8"), {
        navigator, crypto: require("node:crypto"), URL,
        document: { links, body: { dataset: { page: "index.html" } }, getElementById: () => null,
          addEventListener: (_, fn) => { click = fn; } },
        localStorage: { getItem: () => null, setItem() {} },
        fetch: async (url, opts) => {
          if (url.pathname !== "/public/site-visits/") return {ok: true, json: async () => ({})};
          assert.deepEqual(Object.keys(JSON.parse(opts.body)), ["visitor", "page", "event"]);
          events.push({...JSON.parse(opts.body), ...Object.fromEntries(url.searchParams)});
          return { ok: true, json: async () => ({}) };
        }
      });
      for (const link of links) click?.({target: { closest: () => link }});
      for (const data of events) {
        assert.deepEqual(Object.keys(data), data.event.startsWith("view") ? ["visitor", "page", "event", "source", "device"] : ["visitor", "page", "event"]);
        assert.equal(data.page, "index.html");
      }
      return events.map(e => e.event);
    }
    assert.deepEqual(visit(other), ["view"]);
    assert.deepEqual(visit([...other, life]), ["view_life", "life"]);
    assert.deepEqual(visit([life], { globalPrivacyControl: true }), []);
    assert.deepEqual(visit([life], { doNotTrack: "1" }), []);
  });
}
