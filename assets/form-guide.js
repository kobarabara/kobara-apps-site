// No field values, field names, referrers or account identifiers in the report.
(() => {
    "use strict";
    const endpoint = document.currentScript.dataset.endpoint;
    const english = document.documentElement.lang.startsWith("en");
    const t = (ja, en) => english ? en : ja;
    const notes = new WeakMap();
    const attempted = new WeakSet();
    const focusing = new WeakSet();
    const optedOut = () => navigator.doNotTrack === "1" || navigator.globalPrivacyControl;
    function disableReceipts(form) {
        if (!optedOut()) return;
        for (const el of form.querySelectorAll('input[name="_pulse"],input[name="_reason"]')) el.disabled = true;
    }
    if (optedOut()) for (const form of document.forms) disableReceipts(form);
    let serial = 0;

    function check(el) {
        const state = el.validity;
        if (state.badInput && /^(date|time|datetime-local|month)$/.test(el.type))
            return ["date", t("日時を最後まで入力してください。", "Enter a complete date and time.")];
        if (state.badInput && el.type === "number")
            return ["limit", t("数字で入力してください。", "Enter a number.")];
        if (state.valueMissing || (el.form.dataset.inputFlow && el.required && /^(text|textarea)$/.test(el.type) && !el.value.trim()))
            return ["required", /^(select|checkbox|radio)/.test(el.type)
                ? t("選択してください。", "Choose an option.")
                : t("入力してください。", "Complete this field.")];
        if (state.tooShort || state.tooLong)
            return ["limit", t("文字数を確認してください。", "Check the number of characters.")];
        if (!state.valid) {
            if (el.type === "time" && state.stepMismatch && (!el.step || el.step === "60")
                    && !el.min && /:\d\d:[0-5]\d/.test(el.value))
                return ["date", t("秒は00にしてください。", "Set seconds to 00.")];
            if (el.type === "email")
                return ["email", t("メールアドレスを確認してください。例　name@example.com", "Enter an address like name@example.com.")];
            if (el.type === "datetime-local" && state.rangeUnderflow && el.form.dataset.inputFlow === "survey")
                return ["date", t("回答締切は現在より後の日時を選んでください。", "Choose a deadline in the future.")];
            if (/^(time|date|datetime-local|month)$/.test(el.type))
                return ["date", state.customError ? el.validationMessage :
                    t("日付や時刻を確認してください。", "Check the date and time.")];
            if (el.type === "number") {
                if (state.rangeUnderflow)
                    return ["limit", t(el.min+"以上で入力してください。", "Enter at least "+el.min+".")];
                if (state.rangeOverflow)
                    return ["limit", t(el.max+"以下で入力してください。", "Enter no more than "+el.max+".")];
                if (state.stepMismatch && el.step === "1")
                    return ["limit", t("整数で入力してください。", "Enter a whole number.")];
                return ["limit", state.stepMismatch && el.step
                    ? t(el.step+"刻みで入力してください。", "Use increments of "+el.step+".")
                    : t("数値を確認してください。", "Check this number.")];
            }
            return ["other", t("入力形式を確認してください。", "Check the format.")];
        }
        if (["signup", "public_signup"].includes(el.form.dataset.inputFlow)
                && el.name === "password2" && el.value && el.form.elements.password1?.value
                && el.value !== el.form.elements.password1.value)
            return ["other", t("上と同じパスワードを入力してください。", "Re-enter the same password.")];
        const detail = {field: el, issue: null};
        el.form.dispatchEvent(new CustomEvent("inputhelp:check", {bubbles:true, detail}));
        return detail.issue;
    }

    function hint(el, problem) {
        let note = notes.get(el);
        if (!problem) {
            if (!note) return;
            const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== note.id);
            if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
            else el.removeAttribute("aria-describedby");
            if (!note.hasAttribute("data-previous-invalid")) el.removeAttribute("aria-invalid");
            else el.setAttribute("aria-invalid", note.dataset.previousInvalid);
            el.removeAttribute("data-input-problem");
            note.remove();
            notes.delete(el);
            return;
        }
        if (!note) {
            note = document.createElement("span");
            note.id = "input-help-" + (++serial);
            note.className = "input-help-message";
            note.setAttribute("role", "status");
            if (el.hasAttribute("aria-invalid")) note.dataset.previousInvalid = el.getAttribute("aria-invalid");
            el.setAttribute("aria-describedby", ((el.getAttribute("aria-describedby") || "") + " " + note.id).trim());
            el.setAttribute("aria-invalid", "true");
            el.setAttribute("data-input-problem", "");
            const row = el.closest(".time-row, .ks-day");
            if (row && el.type === "time") row.append(note);
            else if (el.type === "radio")
                (el.closest('[role="radiogroup"], [data-input-wrapper]') || el.closest("label") || el).after(note);
            else (el.closest("[data-input-wrapper], .ks-date-control") || el).after(note);
            notes.set(el, note);
        }
        if (note.textContent !== problem[1]) note.textContent = problem[1];
    }

    // A signed, form-specific receipt is issued by the server. The normal
    // submission carries the same first reason to handle a slow or lost event.
    function count(form, reason) {
        if (!form || !reason || optedOut()) return;
        if (form.dataset.contactPulse) {
            form.dispatchEvent(new CustomEvent("contact-blocked", {detail: reason}));
            return;
        }
        const ticket = form.elements.namedItem("_pulse");
        const flag = form.elements.namedItem("_reason");
        const csrf = form.elements.namedItem("csrfmiddlewaretoken");
        if (!ticket || !flag || flag.value || !csrf || !endpoint) return;
        flag.value = reason;
        fetch(endpoint, {
            method: "POST", mode: "same-origin", keepalive: true, referrerPolicy: "origin",
            headers: {"X-CSRFToken": csrf.value},
            body: new URLSearchParams({ticket: ticket.value, reason})
        }).catch(() => {});
    }
    const eligible = form => form?.matches('form[method="post" i], [data-contact-pulse]');
    const field = el => el.matches?.("input, textarea, select") && eligible(el.form) &&
        el.type !== "hidden" && el.willValidate && !el.closest("[hidden]");
    function inspect(el) {
        // Native validation fires "invalid" for every empty radio in the group.
        if (el.type === "radio" && el.name && el.validity.valueMissing) {
            const owner = Array.from(el.form.elements).find(other => other.type === "radio"
                && other.name === el.name && field(other) && other.getClientRects().length);
            if (owner && owner !== el) {
                if (!notes.has(owner)) hint(owner, check(owner));
                hint(el, null);
                return "required";
            }
        }
        const problem = check(el);
        hint(el, problem);
        return problem?.[0];
    }
    // Wait for a pointer press to finish before moving any field or button.
    // In particular, a focusout between pointerdown and click can lose a tap.
    let pressing = false;
    let deferred;
    document.addEventListener("pointerdown", () => { pressing = true; }, true);
    for (const name of ["pointerup", "pointercancel"]) {
        document.addEventListener(name, () => {
            pressing = false;
            const el = deferred;
            deferred = undefined;
            if (el) setTimeout(() => {
                if (el.isConnected && el !== document.activeElement && field(el)) inspect(el);
            }, 0);
        }, true);
    }
    document.addEventListener("focusout", event => {
        if (!field(event.target)) return;
        if (pressing) deferred = event.target;
        else inspect(event.target);
    });
    function refresh({target: el, isComposing}) {
        if (isComposing || !eligible(el.form)) return;
        for (const linked of el.closest(".time-row")?.querySelectorAll("input") || []) {
            if (linked.validity.customError && field(linked)) inspect(linked);
        }
        for (const current of el.form.elements) {
            if (notes.has(current)) {
                if (field(current)) inspect(current);
                else hint(current, null);
            }
        }
    }
    document.addEventListener("input", refresh);
    document.addEventListener("change", event => {
        const el = event.target;
        if (field(el) && /^(date|time|datetime-local|month|select-one)$/.test(el.type)) inspect(el);
        refresh(event);
    });
    document.addEventListener("compositionend", refresh);

    // Do not turn blur, checkValidity() or a cancelled edit into failed saves.
    function intent(form) {
        if (!eligible(form)) return;
        attempted.add(form);
        setTimeout(() => attempted.delete(form), 0);
    }
    document.addEventListener("click", e => {
        const button = e.target.closest?.("button, input");
        if (button?.type === "submit" && !button.formNoValidate) intent(button.form);
    }, true);
    document.addEventListener("keydown", e => {
        if (e.key === "Enter" && !e.isComposing && e.target.tagName === "INPUT") intent(e.target.form);
    }, true);
    document.addEventListener("invalid", event => {
        const el = event.target;
        if (el.id === "entries" && !el.form) {
            count(document.getElementById("create-room"), "limit");
            return;
        }
        if (!field(el)) return;
        const reason = inspect(el);
        const form = el.form;
        if (!attempted.has(form) || !reason) return;
        count(form, reason);
        // The field now has an accessible description. Avoid hiding the next
        // input under a second browser popup. Leave hidden controls to the UA.
        if (!el.getClientRects().length || (!form.dataset.inputFlow && !form.elements._pulse)) return;
        event.preventDefault();
        if (focusing.has(form)) return;
        focusing.add(form);
        requestAnimationFrame(() => {
            focusing.delete(form);
            if (!el.isConnected || !notes.has(el)) return;
            if (el.type === "radio" && el.checked) return;
            el.focus({preventScroll:true});
            el.scrollIntoView({block:"center"});
        });
    }, true);

    document.addEventListener("submit", event => {
        const form = event.target;
        disableReceipts(form);
        if (!form.dataset.inputFlow || event.submitter?.formNoValidate || event.defaultPrevented) return;
        // Cross-field checks mirror server rules on participating screens.
        let first;
        let primary;
        for (const el of form.elements) {
            if (!field(el) || !el.getClientRects().length) continue;
            const reason = inspect(el);
            if (reason && !first) {
                first = el;
                primary = reason;
            }
        }
        if (!first) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        first.focus();
        first.scrollIntoView({block:"center"});
        count(form, primary);
        // Preserve the existing Schedule interaction counter for blocked submissions.
        if (form.dataset.start) form.dispatchEvent(new Event("invalid"));
    }, true);
})();
