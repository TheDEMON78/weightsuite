// Hook electron-builder « afterPack » : signature ad hoc de l'app macOS (sans compte Apple).
// Sans signature valide, macOS refuse de lancer l'app sur les Mac Apple Silicon.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  const app = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  console.log(`  • signature ad hoc  ${app}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
};
