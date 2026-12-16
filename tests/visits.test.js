const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const script = fs.readFileSync("assets/layout.js", "utf8");

test("one random ID per 30 days, no query or referrer, privacy signals honored", () => {
  const events = [];
  let saved, click, time = 0;
  function open(navigator = {}) {
    vm.runInNewContext(script, {
      navigator, crypto: require("node:crypto"), URL, Date: { now: () => time },
      document: { body: { dataset: { page: "index.html" } }, getElementById: () => null,
        addEventListener: (_, fn) => { click = fn; } },
      localStorage: { getItem: () => saved, setItem: (_, value) => { saved = value; } },
      fetch: async (url, opts) => {
        if (url.pathname === "/public/site-visits/") {
          assert.equal(opts.credentials, "omit");
          assert.equal(opts.referrerPolicy, "no-referrer");
          events.push(JSON.parse(opts.body));
        }
        return {ok: true, json: async () => ({})};
      }
    });
  }
  open();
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
  assert.deepEqual(Object.keys(events[0]), ["visitor","page","event"]);
  assert.equal(events[0].visitor, events[3].visitor);
  assert.notEqual(events[0].visitor, events[4].visitor);
});
