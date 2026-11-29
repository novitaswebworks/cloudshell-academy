// One-off Node (CommonJS) codemod, kept for reference.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? 
      walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

walkDir('./src', function(filePath) {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    // Regex to match 'dark:' followed by any Tailwind class characters
    // Tailwind classes can contain letters, numbers, dashes, slashes, and brackets for arbitrary values
    const newContent = content.replace(/dark:[a-zA-Z0-9\-\/\[\]\#\.\%]+/g, '').replace(/ {2,}/g, ' '); // also clean up double spaces
    
    if (content !== newContent) {
      fs.writeFileSync(filePath, newContent, 'utf8');
      console.log(`Updated ${filePath}`);
    }
  }
});
