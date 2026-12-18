const test = require('node:test');
const assert = require('node:assert/strict');
const {analyzeSubstreamCalls} = require('../substream-calls');

const snapshot = {revision: 'r1', generationOutputDirectory: '..'};
function workspace(documents = []) {
  return {Uri: {file: p => p}, workspace: {isTrusted: true, textDocuments: documents,
    getConfiguration: () => ({get: () => ''}), getWorkspaceFolder: () => ({}),
    onDidChangeTextDocument: () => assert.fail('Unexpected document listener'),
    onDidChangeConfiguration: () => assert.fail('Unexpected configuration listener'),
    createFileSystemWatcher: () => assert.fail('Unexpected file watcher')}};
}

test('refresh analyzes all services and returns one result for the supplied snapshot', async () => {
  const result = {status: 'success', revision: 'r1', links: [{source: 'a', target: 'b'}]};
  const actual = await analyzeSubstreamCalls(workspace(), '/project/model', snapshot, async (_, args) => {
    assert.deepEqual(args, ['ide-substream-calls', '--project', '/project/model', '--revision', 'r1', '--output-dir', '..']);
    return result;
  }, 'sa-dsl');
  assert.equal(actual, result);
});

test('unsaved source cannot silently be analyzed using older disk contents', async () => {
  const actual = await analyzeSubstreamCalls(workspace([{isDirty: true, uri: {scheme: 'file'}}]),
    '/project', snapshot, () => assert.fail('Unexpected CLI call'), 'sa-dsl');
  assert.equal(actual.status, 'failed');
  assert.match(actual.message, /Save source changes/);
});

test('stale results are rejected and CLI failures are returned for the requested revision', async () => {
  const analyze = invoke => analyzeSubstreamCalls(workspace(), '/project', snapshot, invoke, 'sa-dsl');
  const stale = await analyze(async () => ({status: 'success', revision: 'r2', links: []}));
  assert.equal(stale.status, 'failed');
  assert.equal(stale.revision, 'r1');
  const error = await analyze(async () => { throw new Error('timeout'); });
  assert.equal(error.status, 'failed');
  assert.match(error.message, /timeout/);
});
