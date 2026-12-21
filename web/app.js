import * as api from './data/api.js';
import * as store from './data/store.js';
import { home } from './views/home.js';
import { learn } from './views/learn.js';
import { review } from './views/review.js';
import { english } from './views/english.js';
import { lab } from './views/lab.js';
import { quiz } from './views/quiz.js';
import { mock } from './views/mock.js';

const app = document.getElementById('app');
const routes = { '': home, learn, review, english, lab, quiz, mock };

async function route() {
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const view = routes[name] ?? home;
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  try { app.innerHTML = ''; await view(app, args, api); } catch (e) { console.error(e); app.innerHTML = `<div class="narrow"><h1>Có lỗi khi tải trang</h1><p>${String(e.message).replace(/</g, '&lt;')}</p></div>`; }
  reveal(); window.scrollTo(0, 0);
}
function reveal() {
  const els = app.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('is-in'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  els.forEach((e, i) => { e.style.setProperty('--i', i % 4); io.observe(e); });
}
addEventListener('hashchange', route);
route();

document.getElementById('theme').addEventListener('click', () => {
  const d = document.documentElement; const next = d.dataset.theme === 'dark' ? 'light' : 'dark';
  d.dataset.theme = next; localStorage.setItem('theme', next);
});
document.getElementById('settings').addEventListener('click', () => {
  const dlg = document.getElementById('dlg');
  const opts = store.profile.list().map((p) => `<option ${p === store.profile.get() ? 'selected' : ''}>${p.replace(/</g, '&lt;')}</option>`).join('');
  dlg.innerHTML = `<h2>Hồ sơ và tiến độ</h2><p class="toast">Tiến độ lưu trong trình duyệt này. Xuất tệp để chuyển sang máy khác.</p>
    <label>Hồ sơ<select id="p-sel">${opts}</select></label>
    <label>Tạo hồ sơ mới<input id="p-new" placeholder="Tên hiển thị"></label>
    <div class="toolbar"><button class="btn small" id="p-go">Dùng hồ sơ</button><button class="btn small ghost" id="p-exp">Xuất JSON</button>
    <label class="btn small ghost">Nhập JSON<input id="p-imp" type="file" accept="application/json" hidden></label><button class="btn small ghost" id="p-x">Đóng</button></div>`;
  dlg.showModal();
  dlg.querySelector('#p-x').onclick = () => dlg.close();
  dlg.querySelector('#p-go').onclick = () => {
    const n = dlg.querySelector('#p-new').value.trim() || dlg.querySelector('#p-sel').value;
    store.profile.add(n); store.profile.set(n); dlg.close(); route();
  };
  dlg.querySelector('#p-exp').onclick = async () => {
    const blob = new Blob([JSON.stringify(await store.exportAll())], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'interview-studio-progress.json' }); a.click();
  };
  dlg.querySelector('#p-imp').onchange = async (e) => {
    try { await store.importAll(JSON.parse(await e.target.files[0].text())); dlg.close(); route(); } catch (err) { alert(err.message); }
  };
});
