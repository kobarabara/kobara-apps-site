(() => {
  const groups = [...document.querySelectorAll('.topic')];
  const picker = document.querySelector('#picker');
  const spin = document.querySelector('#spin');
  const result = document.querySelector('#result');
  const wheel = document.querySelector('#wheel');
  const list = document.querySelector('#current');
  const prompts = group => [...group.querySelectorAll('li')].map(li => li.textContent);
  let angle = 0;
  function change() {
    const group = groups[picker.selectedIndex];
    list.href = '#' + group.id;
    result.textContent = prompts(group)[0] + '　など10個';
  }
  picker.onchange = change;
  change();
  spin.onclick = () => {
    if (spin.disabled) return;
    const choices = prompts(groups[picker.selectedIndex]);
    const index = Math.floor(Math.random() * choices.length);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    spin.disabled = picker.disabled = true;
    result.textContent = '抽選中…';
    angle = (Math.ceil(angle / 360) + 4) * 360 - index * 36;
    wheel.style.transform = 'rotate(' + angle + 'deg)';
    setTimeout(() => {
      result.textContent = (index + 1) + '　' + choices[index];
      spin.disabled = picker.disabled = false;
      spin.textContent = 'もう一度回す';
    }, reduced ? 0 : 2050);
  };
  groups.forEach((group,i) => {
    const field = group.querySelector('textarea');
    field.value = prompts(group).join('\n');
    const status = group.querySelector('[role=status]');
    group.querySelector('.try').onclick = () => {
      if (spin.disabled) return;
      picker.selectedIndex = i;
      change();
      spin.focus({preventScroll:true});
      document.querySelector('#play').scrollIntoView({behavior:"instant"});
      spin.click();
    };
    group.querySelector('.copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = '10個コピーしました。アプリの候補欄に貼り付けてください。';
      } catch {
        field.hidden = false;
        field.focus();
        field.select();
        status.textContent = '下の欄からお題をコピーしてください。';
      }
    };
  });
  document.querySelectorAll('.enhanced').forEach(x => x.hidden = false);
})();
