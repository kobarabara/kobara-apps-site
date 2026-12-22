const box=document.querySelector('#browse'),cards=[...document.querySelectorAll('.blog [data-tags]')];
box.hidden=false;
function choose(b){
 const v=b.textContent;
 box.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
 cards.forEach(a=>a.hidden=v!=='すべて'&&!a.dataset.tags.split(' ').includes(v));
 box.querySelector('#count').textContent=(v==='すべて'?'新着順':v)+'　'+cards.filter(a=>!a.hidden).length+'件';
}
box.querySelectorAll('button').forEach(b=>b.onclick=()=>choose(b));choose(box.querySelector('button'));
