const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Fix legendRow - bỏ gap, dùng marginRight + marginBottom thay thế
const oldLegendStyle = `  legendRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  legendItem:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot:    { width: 7, height: 7, borderRadius: 4 },
  legendLabel:  { fontSize: 10, color: '#9ca3af' },`;

const newLegendStyle = `  legendRow:    { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  legendItem:   { flexDirection: 'row', alignItems: 'center', marginRight: 10, marginBottom: 4 },
  legendDot:    { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  legendLabel:  { fontSize: 10, color: '#6b7280' },`;

if (c.includes(oldLegendStyle)) {
  c = c.replace(oldLegendStyle, newLegendStyle);
  console.log('\u2705 Fixed legend styles');
} else {
  console.log('\u26a0\ufe0f Legend style not found, trying partial...');
  // Try without gap
  const partial = `legendRow:    { flexDirection: 'row', flexWrap: 'wrap',`;
  const idx = c.indexOf(partial);
  if (idx !== -1) {
    console.log('Found at:', idx);
    console.log('Context:', c.slice(idx, idx + 200));
  }
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
