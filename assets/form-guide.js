(() => {
  const endpoint = document.currentScript.dataset.endpoint;
  const hints = new WeakMap();
  let sequence = 0;

  function problem(field) {
    const v = field.validity;
    if (!field.willValidate || v.valid) return null;
    if (v.badInput) return [field.type === 'number' ? 'limit' : 'date', field.type === 'number' ? '数値を入力してください。' : '日時を最後まで入力してください。'];
    if (v.valueMissing) return ['required', field.matches('select,[type=checkbox],[type=radio]') ?
      '選択してください。' : 'この項目を入力してください。'];
    if (field.type === 'email' && v.typeMismatch) return ['email', 'メールアドレスの形式を確認してください。'];
    if (['date','time','datetime-local'].includes(field.type)) return ['date', field.validationMessage];
    if (v.rangeOverflow || v.rangeUnderflow || v.tooShort || v.tooLong) return ['limit', field.validationMessage];
    return ['other', field.validationMessage];
  }

  function show(field, error) {
    let hint = hints.get(field);
    if (!error && !hint) return;
    if (!hint) {
      hint = document.createElement('small');
      hint.id = 'field-guidance-' + (++sequence);
      hint.setAttribute('role', 'status');
      hint.style.cssText = 'display:block;color:#a51b46;background:#fff3f6;padding:4px 7px;border-radius:6px;font:500 .88rem/1.5 system-ui;white-space:normal';
      const anchor = field.closest('.ks-date-control') || field;
      const row = field.closest('.time-row, .ks-day');
      if (row && field.type === 'time') {
        hint.style.gridColumn = '1 / -1';
        row.append(hint);
      } else {
        anchor.after(hint);
      }
      hints.set(field, hint);
      field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'),hint.id].filter(Boolean).join(' '));
    }
    if (error) {
      if (hint.textContent !== error[1]) hint.textContent = error[1];
    } else {
      const ids = (field.getAttribute('aria-describedby') || '').split(' ').filter(id => id !== hint.id);
      if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
      else field.removeAttribute('aria-describedby');
      hint.remove();
      hints.delete(field);
    }
  }

  function blocked(form, reason) {
    if (!form || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
    if (form.dataset.contactPulse) {
      form.dispatchEvent(new CustomEvent('contact-blocked', {detail: reason}));
      return;
    }
    const ticket = form.elements._pulse, flag = form.elements._reason;
    if (!ticket || !flag || flag.value) return;
    flag.value = reason;
    const csrf = form.elements.csrfmiddlewaretoken;
    if (!csrf || !endpoint) return;
    fetch(endpoint, {method:'POST', mode:'same-origin', keepalive:true, referrerPolicy:'origin',
      headers:{'X-CSRFToken':csrf.value},body:new URLSearchParams({ticket:ticket.value,reason})}).catch(() => {});
  }

  document.addEventListener('invalid', e => {
    const field = e.target;
    if (!field.validity || (!field.form && field.id !== 'entries')) return;
    const error = problem(field);
    if (error) show(field,error);
    blocked(field.form || (field.id === 'entries' && document.getElementById('create-room')), error?.[0] || 'other');
  }, true);
  // Don't shift a tapped control between pointerdown and click.
  let pressing = false;
  document.addEventListener('pointerdown', () => { pressing = true; }, true);
  for (const event of ['pointerup','pointercancel']) {
    document.addEventListener(event, () => { pressing = false; }, true);
  }
  for (const event of ['focusout','input','change']) {
    document.addEventListener(event, e => {
      const field = e.target;
      if (!field.form || !field.validity || !field.form.matches('form[method="post" i], [data-contact-pulse]')) return;
      // Wait until focus leaves the field before showing new errors.
      if (event === 'focusout' && pressing) {
        const later = () => {
          document.removeEventListener('pointerup', later, true);
          document.removeEventListener('pointercancel', later, true);
          setTimeout(() => {
            if (field.isConnected && document.activeElement !== field) show(field,problem(field));
          }, 0);
        };
        document.addEventListener('pointerup', later, true);
        document.addEventListener('pointercancel', later, true);
        return;
      }
      queueMicrotask(() => {
        if (event === 'focusout' || hints.has(field)) show(field, problem(field));
        for (const linked of field.closest('.time-row')?.querySelectorAll('input') || []) {
          if (hints.has(linked) || linked.validity.customError) show(linked,problem(linked));
        }
      });
    });
  }
})();
