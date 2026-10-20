const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'static-server.js'), 'utf8');
const files = new Set([
  'style.css', 'images/Advanced Analytics.webp', 'images/diseño.webp',
].map(file => path.join(root, 'public', file)));

function request(url) {
  let handler;
  let stats = 0;
  const response = {
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; },
  };
  const modules = {
    http: { createServer(callback) {
      handler = callback;
      return { listen(port, host) {
        assert.equal(port, 8002);
        assert.equal(host, '127.0.0.1');
      } };
    } },
    fs: {
      stat(file, callback) {
        stats++;
        callback(files.has(file) ? null : new Error('ENOENT'), { isDirectory: () => false });
      },
      createReadStream(file) {
        assert.ok(files.has(file));
        return { pipe: res => res.end('asset') };
      },
    },
    path,
  };
  vm.runInNewContext(source, {
    __dirname: root,
    require(name) { assert.ok(Object.hasOwn(modules, name)); return modules[name]; },
  }, { filename: 'static-server.js' });
  handler({ url }, response);
  return { response, stats };
}

for (const url of ['/style.css', '/style.css?v=1', '/images/Advanced%20Analytics.webp', '/images/dise%C3%B1o.webp']) {
  test(`serves ${url}`, () => {
    const { response, stats } = request(url);
    assert.equal(response.status, 200);
    assert.equal(response.body, 'asset');
    assert.equal(stats, 1);
    assert.equal(response.headers['Cache-Control'], 'no-cache, no-store');
  });
}

for (const [url, status] of [
  ['/../private.txt', 403], ['/%2e%2e%2fprivate.txt', 403],
  ['/images/%ZZ.webp', 400], ['/images/%C3.webp', 400], ['/images/%00.webp', 400],
]) {
  test(`rejects ${url} before filesystem access`, () => {
    const result = request(url);
    assert.equal(result.response.status, status);
    assert.equal(result.stats, 0);
  });
}

test('missing assets remain 404', () => {
  assert.equal(request('/missing.webp').response.status, 404);
});
