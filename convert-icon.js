const fs = require('fs');
const pngToIco = require('png-to-ico');

console.log('Starting icon conversion...');

// 动态导入，因为 png-to-ico 似乎是 ESM 模块
(async () => {
  try {
    const pngToIco = (await import('png-to-ico')).default;
    const buf = await pngToIco('public/icon.png');
    fs.writeFileSync('build/icon.ico', buf);
    console.log('Successfully created build/icon.ico');
  } catch (err) {
    console.error('Error converting icon:', err);
    process.exit(1);
  }
})();
