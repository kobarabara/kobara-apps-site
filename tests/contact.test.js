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
    "contact-form": {
      querySelectorAll() { return [fields["inquiry-type"], fields.name, fields.email, fields.message]; },
      addEventListener(name, fn) { handlers[name] = fn; }, reset() { fields.reset = true; } },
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
    blocked: reason => handlers["contact-blocked"]?.({ detail: reason }),
    submit: async () => { await handlers.submit({ preventDefault() {} }); await flush(); }
  };
}

test("no issue reports for blocked, failed, retried or successful submissions", async () => {
  const options = { fail: true };
  const p = page(options);
  for (const reason of ["email", "required", "other"]) p.blocked(reason);
  await p.submit();
  assert.equal(p.events.length, 0);
  assert.ok(p.fields["form-status"].className.includes("is-error"));
  assert.ok(!p.fields.reset);
  options.fail = false;
  await p.submit();
  assert.equal(p.events.length, 0);
  assert.ok(p.fields.reset);
  assert.equal(p.worker.length, 2);
  for (const body of p.worker) {
    assert.deepEqual(body, {
      inquiry_type: "general", name: "Fictional User", email: "example@example.invalid",
      message: "Never send this message to analytics"
    });
  }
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

test("contact works without any measurement endpoint", async () => {
  const p = page({ offline: true });
  p.blocked("required");
  await p.submit();
  assert.equal(p.worker.length, 1);
  assert.ok(p.fields.reset);
  assert.equal(p.fields["submit-button"].disabled, false);
  assert.equal(p.events.length, 0);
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

test("lock pending fields and restore after both failure and success", async () => {
  for (const fail of [true, false]) {
    const p = page({ fail });
    const controls = ["inquiry-type", "name", "email", "message"].map(key => p.fields[key]);
    const pending = p.submit();
    assert.ok(controls.every(el => el.disabled));
    await pending;
    assert.ok(controls.every(el => !el.disabled));
    assert.equal(Boolean(p.fields.reset), !fail);
  }
});
