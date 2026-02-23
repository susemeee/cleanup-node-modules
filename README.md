# 🧹 cleanup-node-modules

> 🚀 **Find and delete `node_modules` directories** to reclaim your precious disk space! 💎

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## ✨ Features

- 📂 **삭제 대상 나열** - 어떤 디렉터리 지울지 경로·파일수·용량으로 보여줌
- 📊 **끝나면 얼마나 지웠는지 쏙** - 몇 개 디렉터리, 몇 개 파일, 몇 GB 돌아왔는지 한눈에
- ⚠️ **확인 후 삭제** - `-y` 없으면 y/N 물어봄. `-y` 있으면 바로 진행
- 🛡️ **`--dry-run`** - 먼저 찍어보고 지울지 결정
- 🔍 하위 폴더까지 다 뒤져서 node_modules 싹 찾아줌

## 📦 Installation

```bash
# Run directly with npx (no install needed!)
npx cleanup-node-modules

# Or install globally
npm install -g cleanup-node-modules
```

## 🚀 Usage

### Basic Usage

```bash
# Clean current directory
npx cleanup-node-modules

# Clean specific path
npx cleanup-node-modules ./my-projects
npx cleanup-node-modules ~/Documents/workspace
```

### Options

| Option | Description |
|--------|-------------|
| `-y, --yes` | ⚡ Skip confirmation, delete immediately |
| `--dry-run` | 🔍 Preview what would be deleted (no actual deletion) |
| `--verbose` | 📋 Show details for each node_modules found |
| `--help` | 📖 Show help message |

### Examples

```bash
# Preview first (recommended!)
npx cleanup-node-modules ./projects --dry-run

# Delete with confirmation (lists directories, asks y/N)
npx cleanup-node-modules ./projects

# Skip confirmation, delete right away
npx cleanup-node-modules ./projects -y

# Verbose output
npx cleanup-node-modules . --verbose
```

## 📊 Sample Output

`-y` 없이 실행하면 삭제 전에 확인:

```
  🧹  cleanup-node-modules
  ═══════════════════════════════════════

  🔍 Scanning: /Users/you/projects

  📂 Directories to remove:

     • /Users/you/projects/app-a/node_modules
       📄 12,345 files | 💾 450 MB
     • /Users/you/projects/app-b/node_modules
       📄 8,901 files | 💾 320 MB

  📊 2 directories, 21,246 files, 770 MB total

  ⚠️  Delete these directories? (y/N) 
```

y 입력 후 삭제 완료:

```
  ═══════════════════════════════════════════════════════
  📊  IMPACT REPORT
  ═══════════════════════════════════════════════════════

  📁 Directories removed:  12
  📄 Files deleted:        45,231
  💾 Space reclaimed:      2.34 GB

  🎉 Cleanup complete! Your disk space has been freed!
```

## 📚 Programmatic Usage

```javascript
const { cleanupNodeModules, findNodeModules } = require('cleanup-node-modules');

(async () => {
  const paths = await findNodeModules('./my-projects');
  const summary = await cleanupNodeModules('./my-projects', {
    dryRun: true,
    verbose: true
  });
  console.log(`${summary.totalFiles} files, ${summary.totalSize} bytes`);
})();
```

## ⚠️ Important Notes

- 🗑️ **This permanently deletes** `node_modules` - you'll need to run `npm install` again in affected projects
- 🔒 **Use `--dry-run`** first to see what will be deleted
- ⚡ **CI/스크립트** - `-y` 쓰면 확인 없이 바로 삭제
- 📂 **Best for** - Old projects, build artifacts, CI cache cleanup, disk space emergencies 💡

## 🧪 Running Tests

```bash
npm test
```

## 🤝 Contributing

Contributions are welcome! 🎉 Feel free to open issues or submit PRs. 💪

## 📄 License

MIT © See [LICENSE](LICENSE) file for details. 📜

---

Made with ❤️ and lots of 🧹 ✨
