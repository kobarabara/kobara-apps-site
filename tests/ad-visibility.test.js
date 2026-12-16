const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

test("count only continuous visible ad time and omit browser identity", async () => {
  let callback, timer, visibility, html, sent = [];
  const url = "https://example.org/impression";
  const target = {dataset:{adView:url}, isConnected:true, removeAttribute:()=>delete target.dataset.adView};
  const container = {set innerHTML(value){html=value;}};
  const document = {
    body:{dataset:{page:"index.html"}}, hidden:false,
    getElementById: id => id === "site-side-ads" ? container : null,
    querySelectorAll: () => [target],
    addEventListener(name,fn) {if(name==="visibilitychange") visibility=fn;}
  };
  vm.runInNewContext(fs.readFileSync("assets/layout.js","utf8"), {
    document, window:{IntersectionObserver:true}, navigator:{}, URL, console,
    IntersectionObserver:class {
      constructor(fn) {callback=fn;}
      observe() {} unobserve() {} disconnect() {}
    },
    setTimeout(fn,ms) {assert.equal(ms,1000); timer=fn; return 1;},
    clearTimeout() {timer=null;},
    fetch:async (dest,opts) => {
      if(dest===url) sent.push(opts);
      return {ok:true,json:async()=>({ok:true,ads_by_slot:{SITE_DESKTOP_SIDE_30:[{impression_url:url}]}})};
    }
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(html.includes('data-ad-view="'+url+'"'));
  const show = ratio => callback([{target,intersectionRatio:ratio}]);
  show(.7); show(.49);
  assert.equal(timer,null);
  show(.8); document.hidden=true; visibility();
  assert.equal(timer,null);
  document.hidden=false; visibility(); show(.5); timer();
  assert.equal(sent.length,1);
  assert.equal(sent[0].credentials,"omit");
  assert.equal(sent[0].referrerPolicy,"no-referrer");
  assert.equal(target.dataset.adView,undefined);
});
