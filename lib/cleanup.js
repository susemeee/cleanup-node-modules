/**
 * 🔧 Core cleanup logic for node_modules directories
 */

const path = require('path');
const fsp = require('fs/promises');

/**
 * Recursively find all node_modules directories (async, parallelized)
 */
async function findNodeModules(targetPath) {
  const resolvedPath = path.resolve(targetPath);

  try {
    const stat = await fsp.stat(resolvedPath);
    if (!stat.isDirectory()) {
      throw new Error(`📛 Path is not a directory: ${resolvedPath}`);
    }
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(`📛 Path does not exist: ${resolvedPath}`);
    }
    throw err;
  }

  const entries = await fsp.readdir(resolvedPath, { withFileTypes: true });
  const results = [];
  const subdirsToRecurse = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(resolvedPath, entry.name);
    if (entry.name === 'node_modules') {
      results.push(fullPath);
    } else if (!entry.name.startsWith('.')) {
      subdirsToRecurse.push(fullPath);
    }
  }

  const subResults = await Promise.all(
    subdirsToRecurse.map((p) =>
      findNodeModules(p).catch(() => [])
    )
  );
  return results.concat(subResults.flat());
}

/**
 * Get directory size and file count (async, parallelized per directory level)
 * Uses lstat to avoid following symlinks - symlinks are counted by their own
 * size (path length), not the target file's size, to report accurate reclaimed space.
 */
async function getDirectoryStats(dirPath) {
  const stat = await fsp.lstat(dirPath);
  if (stat.isFile()) {
    return { size: stat.size, fileCount: 1 };
  }
  if (stat.isSymbolicLink()) {
    return { size: stat.size, fileCount: 1 };
  }
  if (!stat.isDirectory()) {
    return { size: 0, fileCount: 0 };
  }

  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  const results = await Promise.all(
    entries.map((entry) =>
      getDirectoryStats(path.join(dirPath, entry.name)).catch(() => ({
        size: 0,
        fileCount: 0,
      }))
    )
  );

  return results.reduce(
    (acc, r) => ({
      size: acc.size + r.size,
      fileCount: acc.fileCount + r.fileCount,
    }),
    { size: 0, fileCount: 0 }
  );
}

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Delete a directory recursively (async)
 * Manual implementation: 파일/심볼릭링크 먼저 unlink, 빈 디렉터리만 rmdir
 * → pnpm 심볼릭링크 구조에서 ENOTEMPTY 방지
 */
async function deleteDirectory(dirPath) {
  const stat = await fsp.lstat(dirPath);
  if (stat.isSymbolicLink() || stat.isFile()) {
    await fsp.unlink(dirPath);
    return;
  }
  if (!stat.isDirectory()) return;

  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  await Promise.all(
    entries.map((entry) =>
      deleteDirectory(path.join(dirPath, entry.name)).catch(() => {})
    )
  );
  await fsp.rmdir(dirPath);
}

/**
 * Clean up all node_modules in the target path (async, parallelized)
 * @param {Function} options.onProgress - (completed, total, phase) => void
 * @param {Function} options.confirmBeforeDelete - async (summary) => boolean
 */
async function cleanupNodeModules(targetPath, options = {}) {
  const { dryRun = false, verbose = false, onProgress, confirmBeforeDelete } = options;
  const nodeModulesPaths = await findNodeModules(targetPath);

  let completed = 0;
  const total = nodeModulesPaths.length;

  const statsResults = await Promise.all(
    nodeModulesPaths.map(async (dirPath) => {
      const { size, fileCount } = await getDirectoryStats(dirPath);
      completed++;
      onProgress?.(completed, total, 'scan');
      return { path: dirPath, size, fileCount };
    })
  );

  const summary = {
    paths: statsResults,
    totalSize: statsResults.reduce((s, r) => s + r.size, 0),
    totalFiles: statsResults.reduce((s, r) => s + r.fileCount, 0),
    deleted: false,
  };

  for (const { path: dirPath, size, fileCount } of statsResults) {
    if (verbose) {
      console.log(`  📂 ${dirPath}`);
      console.log(`     📄 ${fileCount} files | 💾 ${formatBytes(size)}`);
    }
  }

  let shouldDelete = !dryRun && nodeModulesPaths.length > 0;
  if (shouldDelete && confirmBeforeDelete) {
    shouldDelete = await confirmBeforeDelete(summary);
  }
  if (shouldDelete) {
    summary.deleted = true;
    completed = 0;
    const deleteOrder = [...nodeModulesPaths].sort(
      (a, b) => b.length - a.length
    );
    await Promise.all(
      deleteOrder.map(async (dirPath) => {
        await deleteDirectory(dirPath);
        completed++;
        onProgress?.(completed, total, 'delete');
      })
    );
  }

  return summary;
}

module.exports = {
  findNodeModules,
  getDirectoryStats,
  formatBytes,
  cleanupNodeModules,
};
