(() => {
  const group = document.querySelector(".reactions");
  if (!group) return;
  const page = document.body.dataset.page;
  const key = "kobara-vote:" + page;
  const buttons = group.querySelectorAll("button");
  const count = group.querySelector("b");
  const error = group.querySelector("[role=status]");
  let busy = false;

  async function update(action) {
    if (busy) return;
    busy = true;
    buttons.forEach(button => button.disabled = true);
    error.textContent = "";
    try {
      let token = localStorage.getItem(key);
      if (!token && action !== "read") {
        token = crypto.randomUUID();
        localStorage.setItem(key, token);
      }
      const response = await fetch("https://platform-control-kobara-fe1c9e302fdc.herokuapp.com/public/blog-reactions/", {
        method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
        headers: {"Content-Type": "text/plain"},
        body: JSON.stringify({page, token, action}),
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error();
      const {good, selected} = await response.json();
      if (!Number.isSafeInteger(good) || good < 0 || ![true, false, null].includes(selected)) throw new Error();
      count.textContent = good.toLocaleString("ja-JP");
      buttons.forEach(button => {
        const pressed = selected !== null && selected === (button.value === "good");
        button.setAttribute("aria-pressed", String(pressed));
      });
      group.hidden = false;
    } catch {
      if (!group.hidden) error.textContent = "通信できませんでした。もう一度お試しください。";
    } finally {
      buttons.forEach(button => button.disabled = false);
      busy = false;
    }
  }

  buttons.forEach(button => button.addEventListener("click", () => {
    update(button.getAttribute("aria-pressed") === "true" ? "clear" : button.value);
  }));
  window.addEventListener("pageshow", e => { if (e.persisted) update("read"); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) update("read"); });
  update("read");
})();
