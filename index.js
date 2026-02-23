#!/usr/bin/env node

/**
 * 🧹 cleanup-node-modules
 * Find and delete node_modules directories to reclaim disk space!
 */

const path = require('path');
const readline = require('readline');
const cliProgress = require('cli-progress');
const {
  cleanupNodeModules,
  formatBytes,
  findNodeModules,
  getDirectoryStats,
} = require('./lib/cleanup');

// Export for programmatic use when required as module
if (require.main !== module) {
  module.exports = {
    cleanupNodeModules,
    formatBytes,
    findNodeModules,
    getDirectoryStats,
  };
  return;
}

function printBanner() {
  console.log(`
  🧹  cleanup-node-modules
  ═══════════════════════════════════════
  `);
}

function printUsage() {
  console.log(`
  📖 Usage:
    npx cleanup-node-modules [path] [options]

  📂 Arguments:
    path    Target directory to search (default: current directory)

  ⚙️  Options:
    -y, --yes       Skip confirmation, delete immediately
    --dry-run       Preview what would be deleted without actually deleting
    --verbose       Show details for each node_modules found
    --help          Show this help message

  📌 Examples:
    npx cleanup-node-modules
    npx cleanup-node-modules ./projects
    npx cleanup-node-modules ~/Documents --dry-run
  `);
}

function printDirectoriesList(paths) {
  console.log('\n  📂 Directories to remove:\n');
  for (const { path: dirPath, size, fileCount } of paths) {
    console.log(`     • ${dirPath}`);
    console.log(`       📄 ${fileCount.toLocaleString()} files | 💾 ${formatBytes(size)}`);
  }
  console.log('');
}

function printImpact(summary, options = {}) {
  const { paths, totalSize, totalFiles, deleted } = summary;
  const { skipList } = options;

  if (paths.length === 0) {
    console.log('\n  ✨ No node_modules directories found! Your disk is already clean!\n');
    return;
  }

  if (!skipList) printDirectoriesList(paths);

  console.log('  ═══════════════════════════════════════════════════════');
  console.log('  📊  IMPACT REPORT');
  console.log('  ═══════════════════════════════════════════════════════\n');

  console.log(`  📁 Directories ${deleted ? 'removed' : 'found'}:  ${paths.length}`);
  console.log(`  📄 Files ${deleted ? 'deleted' : 'to delete'}:     ${totalFiles.toLocaleString()}`);
  console.log(`  💾 Space ${deleted ? 'reclaimed' : 'to reclaim'}:  ${formatBytes(totalSize)}`);
  console.log('');

  if (deleted) {
    console.log('  🎉 Cleanup complete! Your disk space has been freed!\n');
  } else {
    console.log('  💡 Add -y to confirm, or run without --dry-run to delete.\n');
  }
}

function askConfirmation(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(/^y(es)?$/i.test(answer.trim()));
    });
  });
}

async function runCLI() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    printBanner();
    printUsage();
    process.exit(0);
  }

  const dryRun = args.includes('--dry-run');
  const yes = args.includes('-y') || args.includes('--yes');
  const verbose = args.includes('--verbose');
  const pathArg = args.find((a) => !a.startsWith('-'));

  const targetPath = pathArg ? path.resolve(pathArg) : process.cwd();

  printBanner();

  try {
    console.log(`  🔍 Scanning: ${targetPath}\n`);
    if (dryRun) {
      console.log('  ⚠️  DRY RUN - No files will be deleted\n');
    }

    let bar = null;
    const showProgress = !verbose;

    const summary = await cleanupNodeModules(targetPath, {
      dryRun,
      verbose,
      confirmBeforeDelete:
        !dryRun && !yes
          ? async (s) => {
              printDirectoriesList(s.paths);
              console.log(`  📊 ${s.paths.length} directories, ${s.totalFiles.toLocaleString()} files, ${formatBytes(s.totalSize)} total\n`);
              const ok = await askConfirmation('  ⚠️  Delete these directories? (y/N) ');
              if (!ok) console.log('\n  ❌ Cancelled.\n');
              return ok;
            }
          : undefined,
      onProgress: showProgress
        ? (completed, total, phase) => {
            if (total === 0) return;
            if (!bar) {
              bar = new cliProgress.SingleBar(
                {
                  format: `  ${phase === 'scan' ? '📊' : '🗑️'} {phase} |{bar}| {percentage}% | {value}/{total}`,
                  barCompleteChar: '\u2588',
                  barIncompleteChar: '\u2591',
                  hideCursor: true,
                },
                cliProgress.Presets.shades_classic
              );
              bar.start(total, 0, { phase: phase === 'scan' ? 'Scanning' : 'Deleting' });
            }
            bar.update(completed, { phase: phase === 'scan' ? 'Scanning' : 'Deleting' });
            if (completed === total) {
              bar.stop();
              bar = null;
            }
          }
        : undefined,
    });

    if (bar) bar.stop();

    if (summary.paths.length > 0 && !summary.deleted && !dryRun) {
      process.exit(0);
    }
    printImpact(summary, { skipList: !dryRun && !yes && summary.deleted });
  } catch (err) {
    console.error('\n  ❌ Error:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  runCLI();
}
