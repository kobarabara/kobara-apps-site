const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const origin = 'https://apps.kobaracreative.com';
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);

test('Sitemap URLs have unique metadata, valid structured data and self-canonicals', () => {
  const titles = new Set(), descriptions = new Set();
  assert.equal(urls.length, new Set(urls).size);
  for (const url of urls) {
    const u = new URL(url);
    assert.equal(u.origin, origin);
    assert.ok(!url.endsWith('.html'), url);
    const file = u.pathname.slice(1) + (url.endsWith('/') ? 'index.html' : '.html');
    const html = read(file);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), file);
    assert.ok(html.includes('property="og:url" content="' + url + '"'), file);
    assert.equal((html.match(/<h1\b/g)||[]).length,1,file);
    assert.doesNotMatch(html, /name="robots" content="[^"]*noindex/);
    titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
    const nodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    assert.ok(nodes.some(node=>node.url===url),file);
    if(url!==origin+'/') assert.ok(nodes.some(node=>node['@type']==='BreadcrumbList' && node.itemListElement.at(-1).item===url),file);
  }
  assert.equal(titles.size,urls.length);
  assert.equal(descriptions.size,urls.length);
});

test('100 distinct static prompts, ten per wheel, within Schedule input limits', () => {
  assert.ok(urls.includes(origin+'/roulette-topics'));
  const html = read('roulette-topics.html');
  const groups = [...html.matchAll(/<section class="topic" id="(.+?)">([\s\S]*?)<\/section>/g)];
  const options = [...html.matchAll(/<option value="(.+?)">/g)].map(m=>m[1]);
  assert.deepEqual(options,groups.map(m=>m[1]));
  assert.equal(groups.length,10);
  const seen = new Set();
  for (const [,id,body] of groups) {
    assert.ok(html.includes('href="#'+id+'"'));
    const items = [...body.matchAll(/<li>(.+?)<\/li>/g)];
    assert.equal(items.length,10,id);
    for (const [,text] of items) {
      assert.ok([...text].length<=60,text);
      seen.add(text.trim());
    }
  }
  assert.equal(seen.size,100);
});
