// Added to the page only in the desktop version: a way out on the title screen and in the pause menu. Closing the window does the asking (main.cjs).
(() => {
  const quit = () => { window.open('millbrook://quit'); };   // not window.close(): that would skip the question
  const add = () => {
    const last = document.querySelector('#intro #tcred'); if (last && !document.getElementById('tquit')) { const b = document.createElement('button'); b.className = 'tbtn'; b.id = 'tquit'; b.textContent = 'Quit'; b.onclick = quit; last.after(b); const f = document.querySelector('#intro .tver'); if (f) f.textContent = f.textContent.replace('saves stay in this browser', 'saves stay on this computer'); }
    for (const m of document.querySelectorAll('.modal')) { const s = m.querySelector('[data-settings]'); if (s && !m.querySelector('[data-quit]') && m.querySelector('h2')?.textContent === 'Paused') { const b = document.createElement('button'); b.className = 'btn'; b.dataset.quit = ''; b.textContent = 'Quit'; b.onclick = quit; s.after(' ', b); } }
    for (const c of document.querySelectorAll('.modal .card')) if (!c.dataset.desk && c.querySelector('h3')?.textContent === 'This game on your device') { c.dataset.desk = '1'; const r = [...c.querySelectorAll('.row2')].find(q => q.firstElementChild?.textContent.trim() === 'Saves'); if (r) r.innerHTML = '<span>Saves</span><span>Kept on this computer, apart from any browser</span>'; }   // there is no browser here to ask
  };
  new MutationObserver(add).observe(document.body, { childList: true, subtree: true }); add();
})();
