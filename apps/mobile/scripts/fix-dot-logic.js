const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// 1. Update dot type to include 'blue_light' and 'purple_light'
c = c.replace(
  `dot: 'green' | 'orange' | 'purple' | 'red' | 'gray'; isToday: boolean }[]`,
  `dot: 'green' | 'orange' | 'purple' | 'purple_light' | 'red' | 'blue_light' | 'gray'; isToday: boolean }[]`
);

// 2. Update dot variable declaration
c = c.replace(
  `let dot: 'green' | 'orange' | 'purple' | 'red' | 'gray' = 'gray';`,
  `let dot: 'green' | 'orange' | 'purple' | 'purple_light' | 'red' | 'blue_light' | 'gray' = 'gray';`
);

// 3. Update dot logic block - add isFuture = blue_light
const oldDotLogic = `        if (!isFuture && !isWeekend) {
          if (leaveDays.has(dateStr)) {
            dot = 'purple';
          } else if (rec) {`;

const newDotLogic = `        if (isFuture && !isWeekend) {
          dot = 'blue_light'; // ch\u01b0a \u0111\u1ebfn ca
        } else if (!isFuture && !isWeekend) {
          if (leaveDays.has(dateStr)) {
            dot = 'purple'; // ngh\u1ec9 ph\u00e9p c\u00f3 l\u01b0\u01a1ng (m\u1eb7c \u0111\u1ecbnh)
          } else if (rec) {`;

c = c.replace(oldDotLogic, newDotLogic);

// 4. Update dotColor mapping in render
const oldDotColor = `              const dotColor =
                d.dot === 'green'  ? '#10b981' :
                d.dot === 'orange' ? '#f59e0b' :
                d.dot === 'purple' ? '#8b5cf6' :
                d.dot === 'red'    ? '#ef4444' :
                '#d1d5db';`;

const newDotColor = `              const dotColor =
                d.dot === 'green'        ? '#10b981' :
                d.dot === 'orange'       ? '#f59e0b' :
                d.dot === 'purple'       ? '#8b5cf6' :
                d.dot === 'purple_light' ? '#a78bfa' :
                d.dot === 'red'          ? '#ef4444' :
                d.dot === 'blue_light'   ? '#93c5fd' :
                '#d1d5db';`;

c = c.replace(oldDotColor, newDotColor);

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');

// Verify
const checks = [
  'blue_light',
  'purple_light',
  '#93c5fd',
  '#a78bfa',
];
checks.forEach(s => {
  const found = c.includes(s);
  console.log(`  ${found ? '✅' : '❌'} ${s}`);
});
