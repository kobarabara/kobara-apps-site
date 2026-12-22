document.querySelectorAll('.sample button').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const text = button.parentElement.querySelector('pre');
    const status = button.nextElementSibling;
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = ' コピーしました';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      status.textContent = ' 選択した部分をコピーしてください';
    }
  });
});
