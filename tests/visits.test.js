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

test("exclude this browser across tabs, keep previews out of visits, and resume", () => {
  const storage = new Map(), events = [];
  let click;
  function run(hostname = "apps.kobaracreative.com") {
    vm.runInNewContext(script, {
      location: {hostname}, navigator: {}, crypto: require("node:crypto"), URL,
      localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)},
      document: {body:{dataset:{page:"index.html"}}, getElementById:()=>null,
        addEventListener: (name, handler) => { if(name==="click") click=handler; }},
      fetch: async (url, options) => {
        if (url.pathname === "/public/site-visits/") events.push(JSON.parse(options.body).event);
        return { ok:true, json:async()=>({}) };
      }
    });
  }
  run("localhost");
  run("preview.pages.dev");
  assert.equal(storage.size, 0);
  run();
  storage.set("kobara.site.exclude", "1");
  click({target:{closest:()=>new URL("https://music.kobaracreative.com/")}});
  run();
  assert.deepEqual(events, ["view"]);
  storage.delete("kobara.site.exclude");
  run();
  assert.deepEqual(events, ["view", "view"]);
});

test("only visible time and real scroll count, once each", () => {
  let visible, scroll, timer;
  const events = [];
  const document = {body:{dataset:{page:"index.html"}}, getElementById:()=>null,
    documentElement:{scrollHeight:1000}, hidden:true,
    addEventListener(name, cb) { if (name==="visibilitychange") visible=cb; },
    removeEventListener() {}};
  const window = {innerHeight:500, scrollY:0,
    addEventListener(name, cb) {if(name==="scroll") scroll=cb;},
    removeEventListener() {scroll=null;}};
  const storage = new Map();
  vm.runInNewContext(script, {
    window,document,navigator:{},URL,crypto:require("node:crypto"),
    setTimeout(cb,ms){assert.equal(ms,30000);timer=cb;return 1;},
    clearTimeout(){timer=null;},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    fetch:async (url,opts)=>{
      if(url.pathname==="/public/site-visits/") events.push([JSON.parse(opts.body).event,url.searchParams.get("id_state")]);
      return {ok:true,json:async()=>({})};
    }
  });
  assert.equal(timer,null);
  document.hidden=false;visible();
  window.scrollY=249;scroll();
  window.scrollY=250;scroll();
  assert.equal(scroll,null);
  document.hidden=true;visible();
  assert.equal(timer,null);
  document.hidden=false;visible();timer();
  assert.deepEqual(events,[["view","new"],["scrolled",null],["stayed",null]]);
});
