/**
 * 🧪 Test suite for cleanup-node-modules
 */

const fs = require('fs');
const path = require('path');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const {
  findNodeModules,
  getDirectoryStats,
  formatBytes,
  cleanupNodeModules,
} = require('../lib/cleanup');

const TEST_DIR = path.join(__dirname, 'fixtures');

function createTestStructure() {
  const root = path.join(TEST_DIR, 'project-root');
  const nested = path.join(root, 'packages', 'pkg-a');
  const deep = path.join(root, 'packages', 'pkg-b', 'sub');

  fs.mkdirSync(path.join(root, 'node_modules'), { recursive: true });
  fs.mkdirSync(path.join(nested, 'node_modules'), { recursive: true });
  fs.mkdirSync(path.join(deep, 'node_modules'), { recursive: true });

  // Add some files to make size > 0
  fs.writeFileSync(path.join(root, 'node_modules', 'file1.txt'), 'hello');
  fs.writeFileSync(path.join(nested, 'node_modules', 'file2.txt'), 'world');
  fs.writeFileSync(path.join(deep, 'node_modules', 'dep.txt'), 'x'.repeat(100));

  return root;
}

function cleanupTestStructure() {
  if (fs.existsSync(TEST_DIR)) {
    fs.rmSync(TEST_DIR, { recursive: true, force: true });
  }
}

describe('🔍 findNodeModules', () => {
  before(() => {
    cleanupTestStructure();
  });

  after(() => {
    cleanupTestStructure();
  });

  it('finds all node_modules in nested structure', async () => {
    const root = createTestStructure();
    const found = await findNodeModules(root);
    assert.strictEqual(found.length, 3, 'Should find 3 node_modules directories');
    assert.ok(found.some((p) => p.endsWith('project-root/node_modules')));
    assert.ok(found.some((p) => p.endsWith('pkg-a/node_modules')));
    assert.ok(found.some((p) => p.endsWith('sub/node_modules')));
  });

  it('returns empty array when no node_modules exist', async () => {
    const emptyDir = path.join(TEST_DIR, 'empty');
    fs.mkdirSync(emptyDir, { recursive: true });
    const found = await findNodeModules(emptyDir);
    assert.strictEqual(found.length, 0);
  });

  it('throws for non-existent path', async () => {
    await assert.rejects(
      () => findNodeModules('/nonexistent/path/12345'),
      /Path does not exist/
    );
  });

  it('throws for file path (not directory)', async () => {
    const filePath = path.join(TEST_DIR, 'a-file');
    fs.mkdirSync(TEST_DIR, { recursive: true });
    fs.writeFileSync(filePath, 'x');
    await assert.rejects(() => findNodeModules(filePath), /not a directory/);
  });
});

describe('📊 getDirectoryStats', () => {
  it('counts files and calculates size', async () => {
    const dir = path.join(TEST_DIR, 'stats-test');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'a.txt'), '12345'); // 5 bytes
    fs.writeFileSync(path.join(dir, 'b.txt'), 'ab'); // 2 bytes
    fs.mkdirSync(path.join(dir, 'sub'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'sub', 'c.txt'), 'x'); // 1 byte

    const { size, fileCount } = await getDirectoryStats(dir);
    assert.strictEqual(fileCount, 3);
    assert.strictEqual(size, 8);

    fs.rmSync(dir, { recursive: true });
  });

  it('counts symlinks by their own size, not target file size', async () => {
    const dir = path.join(TEST_DIR, 'symlink-test');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'bigfile.txt'), 'x'.repeat(1000)); // 1000 bytes
    fs.symlinkSync('bigfile.txt', path.join(dir, 'link-to-bigfile'));

    const { size, fileCount } = await getDirectoryStats(dir);
    assert.strictEqual(fileCount, 2);
    assert.ok(size < 1100, 'Should not double-count: symlink uses path length (~11), not target (1000)');
    assert.ok(size >= 1000, 'Real file (1000) + symlink (path length) should be at least 1000');

    fs.rmSync(dir, { recursive: true });
  });
});

describe('💾 formatBytes', () => {
  it('formats bytes correctly', () => {
    assert.strictEqual(formatBytes(0), '0 B');
    assert.strictEqual(formatBytes(500), '500 B');
    assert.strictEqual(formatBytes(1024), '1 KB');
    assert.strictEqual(formatBytes(1536), '1.5 KB');
    assert.strictEqual(formatBytes(1024 * 1024), '1 MB');
    assert.strictEqual(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
  });
});

describe('🧹 cleanupNodeModules', () => {
  before(() => {
    cleanupTestStructure();
  });

  after(() => {
    cleanupTestStructure();
  });

  it('dry run does not delete anything', async () => {
    const root = createTestStructure();
    const nodeModulesPath = path.join(root, 'node_modules');
    assert.ok(fs.existsSync(nodeModulesPath));

    const summary = await cleanupNodeModules(root, { dryRun: true });
    assert.strictEqual(summary.deleted, false);
    assert.ok(fs.existsSync(nodeModulesPath));
    assert.ok(summary.totalFiles > 0);
    assert.ok(summary.totalSize > 0);
  });

  it('actually deletes node_modules when not dry run', async () => {
    const root = createTestStructure();
    const nodeModulesPath = path.join(root, 'node_modules');
    assert.ok(fs.existsSync(nodeModulesPath));

    const summary = await cleanupNodeModules(root, { dryRun: false });
    assert.strictEqual(summary.deleted, true);
    assert.ok(!fs.existsSync(nodeModulesPath));
    assert.strictEqual(summary.paths.length, 3);
  });

  it('does not delete when confirmBeforeDelete returns false', async () => {
    const root = createTestStructure();
    const nodeModulesPath = path.join(root, 'node_modules');
    assert.ok(fs.existsSync(nodeModulesPath));

    const summary = await cleanupNodeModules(root, {
      dryRun: false,
      confirmBeforeDelete: async () => false,
    });
    assert.strictEqual(summary.deleted, false);
    assert.ok(fs.existsSync(nodeModulesPath));
    assert.strictEqual(summary.paths.length, 3);
  });

  it('deletes when confirmBeforeDelete returns true', async () => {
    const root = createTestStructure();
    const nodeModulesPath = path.join(root, 'node_modules');
    assert.ok(fs.existsSync(nodeModulesPath));

    const summary = await cleanupNodeModules(root, {
      dryRun: false,
      confirmBeforeDelete: async () => true,
    });
    assert.strictEqual(summary.deleted, true);
    assert.ok(!fs.existsSync(nodeModulesPath));
  });

  it('deletes node_modules with symlinks (pnpm-like structure)', async () => {
    const root = path.join(TEST_DIR, 'symlink-delete');
    const nodeModules = path.join(root, 'node_modules');
    fs.mkdirSync(nodeModules, { recursive: true });
    fs.writeFileSync(path.join(nodeModules, 'real.txt'), 'x');
    fs.symlinkSync('real.txt', path.join(nodeModules, 'link.txt'));

    const summary = await cleanupNodeModules(root, { dryRun: false });
    assert.strictEqual(summary.deleted, true);
    assert.ok(!fs.existsSync(nodeModules));
  });

  it('summary.paths includes path, size, fileCount for each directory', async () => {
    const root = createTestStructure();
    const summary = await cleanupNodeModules(root, { dryRun: true });

    assert.strictEqual(summary.paths.length, 3);
    for (const p of summary.paths) {
      assert.ok('path' in p);
      assert.ok('size' in p);
      assert.ok('fileCount' in p);
      assert.ok(typeof p.size === 'number');
      assert.ok(typeof p.fileCount === 'number');
    }
  });
});
