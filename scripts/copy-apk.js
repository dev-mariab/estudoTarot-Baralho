const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const destination = path.join(root, 'Estudo-dos-Oraculos.apk');

if (!fs.existsSync(source)) {
  throw new Error(`Debug APK not found: ${source}`);
}

fs.copyFileSync(source, destination);
console.log(`APK copied to ${path.basename(destination)}`);
