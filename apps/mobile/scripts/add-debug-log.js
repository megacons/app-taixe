const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Add debug logs right after setWeekDots
const old = `      setWeekDots(dots);
    } catch (_) {}`;

const newCode = `      console.log('[WeekDots] dots:', JSON.stringify(dots.map(d => ({ d: d.dateStr, dot: d.dot }))));
      console.log('[WeekDots] attMap keys:', Object.keys(attMap));
      console.log('[WeekDots] todayStr:', todayStr);
      setWeekDots(dots);
    } catch (e: any) {
      console.log('[WeekDots] ERROR:', e?.message, e?.stack);
    }`;

if (c.includes(old)) {
  c = c.replace(old, newCode);
  console.log('✅ Added debug logs');
} else {
  console.log('⚠️  Pattern not found');
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
