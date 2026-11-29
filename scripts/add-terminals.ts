import fs from 'fs';
import path from 'path';

const dirs = [
  path.join(process.cwd(), 'src/content/courses/aws-cloud-practitioner'),
  path.join(process.cwd(), 'src/content/courses/bash-scripting-pro'),
  path.join(process.cwd(), 'src/content/courses/github-actions-mastery')
];

function processDir(dir: string) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      processDir(fullPath);
    } else if (file.endsWith('.mdx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      if (!content.includes('<Terminal />') && !content.includes('<Terminal  />')) {
        console.log(`Adding <Terminal /> to: ${fullPath}`);
        content = content.trim() + '\n\n<Terminal />\n';
        fs.writeFileSync(fullPath, content, 'utf8');
      }
    }
  }
}

dirs.forEach(processDir);
console.log('Done!');
