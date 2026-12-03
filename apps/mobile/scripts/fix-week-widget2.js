const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Remove the stale status reference in loadWeekDots
const badFallback = `          } else if (isToday && status === 'checked_in') {
            // H\u00f4m nay \u0111ang checked_in nh\u01b0ng API ch\u01b0a tr\u1ea3 rec (d\u1eef li\u1ec7u m\u1edbi)
            dot = 'red';
          }`;

const goodFallback = `          }`;

if (c.includes(badFallback)) {
  c = c.replace(badFallback, goodFallback);
  console.log('\u2705 Removed stale status reference');
} else {
  console.log('\u26a0\ufe0f  Pattern not found');
}

// Also add 'status' to useEffect deps so loadWeekDots re-runs when checkin status changes
// Find: useEffect(() => { loadWeekDots(); }, [loadWeekDots]);
// Replace with one that also triggers on today's check-in
const oldEffect = `  useEffect(() => { loadWeekDots(); }, [loadWeekDots]);`;
const newEffect = `  useEffect(() => { loadWeekDots(); }, [loadWeekDots]);
  // Re-run when today's status changes (checkin/checkout)
  useEffect(() => { loadWeekDots(); }, [status]);`;

if (c.includes(oldEffect)) {
  c = c.replace(oldEffect, newEffect);
  console.log('\u2705 Added status to effect deps');
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
