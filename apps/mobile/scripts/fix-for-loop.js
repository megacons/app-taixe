const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Fix: "for (const d = new Date(s)" → "for (let d = new Date(s)"
// This is a runtime error — const cannot be used in this loop pattern
const bad = 'for (const d = new Date(s); d <= e; d.setDate(d.getDate() + 1))';
const good = 'for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1))';

if (c.includes(bad)) {
  c = c.replace(bad, good);
  console.log('✅ Fixed const→let in for loop');
} else {
  console.log('⚠️  Pattern not found');
  // Search for similar
  const idx = c.indexOf('for (');
  const matches = [...c.matchAll(/for \(const d/g)];
  console.log('const d loops found:', matches.length);
  matches.forEach(m => {
    console.log('  at index', m.index, ':', c.slice(m.index, m.index + 60));
  });
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
