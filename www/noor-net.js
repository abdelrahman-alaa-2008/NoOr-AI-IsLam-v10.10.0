/* 10.10.3: كاش ومهلة ومنع تكرار لقوائم الشيوخ والقراء (لا يشمل ملفات الصوت) */
(function () {
  if (!window.fetch) return;
  var real = window.fetch.bind(window), busy = {}, TTL = 864e5, NAME = 'noor-lists-v1';
  var LIST = /^https:\/\/((www\.)?mp3quran\.net\/api\/|api\.alquran\.cloud\/v1\/edition|api\.quran\.com\/api\/v4\/resources\/recitations)/;
  function box() { try { return window.caches ? caches.open(NAME).catch(function () { return null; }) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
  function net(url, init, c) {
    if (busy[url]) return busy[url].then(function (r) { return r.clone(); });
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 8000);
    var p = real(url, Object.assign({}, init, { signal: ctl.signal })).then(function (r) {
      return r.blob().then(function (b) {
        var h = new Headers(r.headers); h.set('x-noor-at', String(Date.now()));
        var out = new Response(b, { status: r.status, headers: h });
        if (c && r.ok) c.put(url, out.clone()).catch(function () {});
        return out;
      });
    }).finally(function () { clearTimeout(t); delete busy[url]; });
    busy[url] = p; return p.then(function (r) { return r.clone(); });
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : '';
    if (!LIST.test(url) || (init && init.method && init.method !== 'GET')) return real(input, init);
    return box().then(function (c) {
      return Promise.resolve(c && c.match(url).catch(function () {})).then(function (old) {
        if (!old) return net(url, init, c);
        if (Date.now() - Number(old.headers.get('x-noor-at')) > TTL) net(url, init, c).catch(function () {});
        return old;
      });
    });
  };
})();
