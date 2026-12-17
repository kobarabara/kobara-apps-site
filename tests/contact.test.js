const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const html = fs.readFileSync("contact.html", "utf8");
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(source => source.includes('getElementById("contact-form")'));
const origin = "https://apps.kobaracreative.com";
const flush = () => new Promise(resolve => setImmediate(resolve));

function page(options = {}) {
  const events = [], handlers = {}, worker = [];
  const fields = {
    "contact-form": { addEventListener(name, fn) { handlers[name] = fn; }, reset() { fields.reset = true; } },
    "submit-button": {}, "form-status": {}, "inquiry-type": { value: "general" },
    name: { value: "Fictional User" }, email: { value: "example@example.invalid" },
    message: { value: "Never send this message to analytics" }
  };
  vm.runInNewContext(script, {
    document: { getElementById: name => fields[name] },
    navigator: options.navigator || {}, location: { origin: options.origin || origin },
    window: { crypto }, crypto,
    localStorage: { getItem: key => key === "kobara.site.exclude" && options.excluded ? "1" : null },
    fetch: async (target, init) => {
      if (target.endsWith("/public/contact-issue/")) {
        events.push(init);
        if (options.offline) throw Error("measurement endpoint unavailable");
        return { ok: true };
      }
      worker.push(JSON.parse(init.body));
      return { ok: !options.fail, json: async () => ({ ok: true }) };
    }
  });
  return {
    fields, events, worker,
    blocked: reason => handlers["contact-blocked"]({ detail: reason }),
    submit: async () => { await handlers.submit({ preventDefault() {} }); await flush(); }
  };
}

test("only the first reason is sent and only an accepted request recovers", async () => {
  const options = { fail: true };
  const p = page(options);
  p.blocked("invalid");
  p.blocked("email");
  p.blocked("required");
  await p.submit();
  assert.equal(p.events.length, 1);
  assert.ok(p.fields["form-status"].className.includes("is-error"));
  assert.ok(!p.fields.reset);
  options.fail = false;
  await p.submit();
  assert.equal(p.events.length, 2);
  const [blocked, done] = p.events.map(event => JSON.parse(event.body));
  assert.deepEqual(Object.keys(blocked).sort(), ["done", "reason", "ticket"]);
  assert.match(blocked.ticket, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  assert.equal(blocked.reason, "email");
  assert.equal(blocked.done, false);
  assert.deepEqual(done, { ...blocked, done: true });
  assert.ok(p.fields.reset);
  for (const request of p.events) {
    assert.equal(request.credentials, "omit");
    assert.equal(request.referrerPolicy, "no-referrer");
    assert.equal(request.headers["Content-Type"], "text/plain");
    for (const field of ["name", "email", "message"]) {
      assert.ok(!request.body.includes(p.worker[0][field]));
    }
  }
  await p.submit();
  assert.equal(p.events.length, 2);
});

test("privacy signals and previews suppress measurement without blocking contact", async () => {
  for (const options of [{ excluded: true }, { navigator: { doNotTrack: "1" } },
      { navigator: { globalPrivacyControl: true } }, { origin: "https://preview.example" }]) {
    const p = page(options);
    p.blocked("required");
    await p.submit();
    assert.equal(p.events.length, 0);
    assert.equal(p.worker.length, 1);
    assert.ok(p.fields.reset);
  }
});

test("measurement failure does not cause duplicate sends or a false error", async () => {
  const p = page({ offline: true });
  p.blocked("required");
  await p.submit();
  assert.equal(p.worker.length, 1);
  assert.ok(p.fields.reset);
  assert.equal(p.fields["submit-button"].disabled, false);
  assert.ok(p.fields["form-status"].className.includes("is-success"));
});

test("overlapping submissions send once and a failed request can be retried", async () => {
  const options = { fail: true };
  const p = page(options);
  await Promise.all([p.submit(), p.submit()]);
  assert.equal(p.worker.length, 1);
  assert.equal(p.fields["submit-button"].disabled, false);
  assert.ok(!p.fields.reset);

  options.fail = false;
  await Promise.all([p.submit(), p.submit()]);
  assert.equal(p.worker.length, 2);
  assert.ok(p.fields.reset);
  assert.equal(p.fields["submit-button"].disabled, false);
});
