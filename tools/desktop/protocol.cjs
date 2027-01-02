const path = require('node:path');
const fs = require('node:fs');
const { Readable } = require('node:stream');

const origin = 'nengmao://live/';
const local = url => url.startsWith(origin);
const mime = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript',
  mjs: 'text/javascript', json: 'application/json', txt: 'text/plain', md: 'text/markdown',
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2',
  glb: 'model/gltf-binary', vrm: 'model/gltf-binary',
};

// 逐条列出实机用到的接口。剧情调试跳转和管理页不进包。
const routes = {
  GET: [
    /^\/api\/(?:board|memes\/learned|mogents\/(?:session-state|ledger))$/,
    /^\/api\/mogents\/story\/[a-zA-Z0-9_-]{8,48}(?:\/(?:intimacy|replay\/\d+))?$/,
  ],
  POST: [
    /^\/api\/(?:session|name|log|tts|board\/(?:progress|forget)|regs\/(?:tick|attempt|ended))$/,
    /^\/api\/mogents\/(?:turn|v6-step|forget|qbox\/reopen|session-state|verify-door|ghost-pen)$/,
    /^\/api\/mogents\/story\/[a-zA-Z0-9_-]{8,48}\/(?:choose\/[a-zA-Z0-9_-]+|(?:save|restore)\/[1-6]|settle|pause|resume|minimize|restore|timeout|replay_open|replay_control|game_start|game_end|retry|asked|touch|screen|shots|controls|leave|return)$/,
  ],
};

function backend(testServer) {
  if (!testServer) return 'https://momo.3q.hair';
  const u = new URL(testServer);
  if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname) ||
      !u.port || u.port === '8931' || u.pathname !== '/' || u.search || u.hash || u.username || u.password)
    throw new Error('测试服务只接受本机临时端口');
  return u.origin;
}

async function proxy(server, request, url) {
  const { method, signal } = request;
  if (!routes[method]?.some(rule => rule.test(url.pathname))) return new Response(null, {status: 403});
  const type = request.headers.get('content-type');
  const response = await fetch(server + url.pathname + url.search, {
    method, signal, redirect: 'error',
    headers: type ? {'Content-Type': type} : {},
    body: request.body ? await request.arrayBuffer() : undefined,
  });
  // fetch 已对传输层解压，不能再透传原来的压缩长度。
  return new Response(response.body, {status: response.status, headers: {
    'Cache-Control': 'no-store',
    'Content-Type': response.headers.get('content-type') || 'application/octet-stream',
  }});
}

function interval(range, size) {
  if (!range) return [0, size - 1];
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || !(match[1] || match[2])) return null;
  const [, from, to] = match;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(size - 1, Number(to)) : size - 1;
  return start <= end ? [start, end] : null;
}

function handler(root, server) {
  return async request => {
    if (!local(request.url)) return new Response(null, {status: 403});
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return proxy(server, request, url);
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status: 405});
    let name;
    try { name = decodeURIComponent(url.pathname); }
    catch { return new Response(null, {status: 400}); }
    if (name.endsWith('/')) name += 'index.html';
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + path.sep) || /[:\\\0]/.test(name)) return new Response(null, {status: 403});
    const stat = await fs.promises.stat(file).catch(err => {
      if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') throw err;
    });
    if (!stat?.isFile()) return new Response(null, {status: 404});
    const range = request.headers.get('range');
    const span = interval(range, stat.size);
    if (!span) return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + stat.size}});
    const [start, end] = span;
    const headers = {
      'Accept-Ranges': 'bytes',
      'Content-Type': mime[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream',
      'Content-Length': String(end - start + 1),
      'Cache-Control': 'no-cache',
    };
    if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
    const body = request.method === 'HEAD' ? null :
      Readable.toWeb(fs.createReadStream(file, {start, end, signal: request.signal}));
    return new Response(body, {status: range ? 206 : 200, headers});
  };
}

module.exports = {origin, local, backend, handler};
