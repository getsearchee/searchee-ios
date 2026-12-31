function extraireResultatsWeb() {
  const bloque = /captcha|unusual traffic|trafic inhabituel|avant de continuer|before you continue/i
    .test(document.body?.innerText || '');
  const out = [], vus = new Set();
  document.querySelectorAll('a[href] h3, a[href] h2').forEach((h) => {
    const a = h.closest('a[href]');
    if (!a) return;
    let url = a.href;
    try {
      const u = new URL(url);
      if (/google\./.test(u.hostname) && u.pathname === '/url')
        url = u.searchParams.get('q') || url;
      const hote = new URL(url).hostname.replace(/^www\./, '');
      if (/(google|youtube|bing|duckduckgo|facebook|instagram|tiktok|pinterest)\./.test(hote)) return;
    } catch { return; }
    if (vus.has(url)) return;
    vus.add(url);
    let bloc = a;
    for (let i = 0; i < 5 && bloc.parentElement; i++) {
      bloc = bloc.parentElement;
      if ((bloc.innerText || '').length > 180) break;
    }
    let source = '';
    try { source = new URL(url).hostname.replace(/^www\./, ''); } catch {}
    out.push({ titre: (h.innerText || '').trim(), url, source,
      extrait: (bloc.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 420) });
  });
  return { bloque, resultats: out.slice(0, 10) };
}
