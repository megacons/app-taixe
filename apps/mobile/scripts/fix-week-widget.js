/**
 * Fix:
 * 1. Thêm dấu tiếng Việt vào legend labels
 * 2. Fix logic dot màu: ngày tương lai = blue_light, hôm nay chấm vào chưa ra = red
 * 3. Xóa nút "Số chuyến" khỏi FUNCTIONS_EMPLOYEE
 */
const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// ── 1. Fix legend labels (thêm dấu tiếng Việt) ──
const oldLabels = [
  `{ color: '#d1d5db', label: 'Khong cham' }`,
  `{ color: '#93c5fd', label: 'Chua den ca' }`,
  `{ color: '#10b981', label: 'Dung gio' }`,
  `{ color: '#f59e0b', label: 'Vao tre/ra som' }`,
  `{ color: '#ef4444', label: 'Chua vao/ra' }`,
  `{ color: '#8b5cf6', label: 'Phep co luong' }`,
  `{ color: '#a78bfa', label: 'Phep khong luong' }`,
];
const newLabels = [
  `{ color: '#d1d5db', label: 'Kh\u00f4ng ch\u1ea5m' }`,
  `{ color: '#93c5fd', label: 'Ch\u01b0a \u0111\u1ebfn ca' }`,
  `{ color: '#10b981', label: '\u0110\u00fang gi\u1edd' }`,
  `{ color: '#f59e0b', label: 'V\u00e0o tr\u1ec5/ra s\u1edbm' }`,
  `{ color: '#ef4444', label: 'Ch\u01b0a v\u00e0o/ra' }`,
  `{ color: '#8b5cf6', label: 'Ph\u00e9p c\u00f3 l\u01b0\u01a1ng' }`,
  `{ color: '#a78bfa', label: 'Ph\u00e9p kh\u00f4ng l\u01b0\u01a1ng' }`,
];
oldLabels.forEach((old, i) => {
  if (c.includes(old)) {
    c = c.replace(old, newLabels[i]);
    console.log(`✅ Fixed label ${i + 1}`);
  } else {
    console.log(`⚠️  Label ${i + 1} not found: ${old}`);
  }
});

// ── 2. Fix dot logic ──
// Vấn đề 1: ngày tương lai trong tuần không hiện blue_light
// Vấn đề 2: hôm nay chấm vào chưa ra không hiện red
// Logic hiện tại check "isFuture = dateStr > todayStr" nhưng todayStr tính theo local
// Cần đảm bảo ngày T5, T6 (tương lai) được đánh dấu blue_light
// Và "hôm nay đang checked_in" cũng được xử lý đúng

const oldDotLogic = `        if (isFuture && !isWeekend) {
          dot = 'blue_light';
        } else if (!isFuture && !isWeekend) {
          if (leaveDays.has(dateStr)) {
            dot = 'purple';
          } else if (rec) {
            const sessions = rec.sessions?.length > 0 ? rec.sessions
              : rec.check_in_time ? [{ check_in_time: rec.check_in_time, check_out_time: rec.check_out_time }]
              : [];
            const firstCin = sessions[0]?.check_in_time ?? rec.check_in_time;
            const lastCout = sessions[sessions.length - 1]?.check_out_time ?? rec.check_out_time;
            if (firstCin && lastCout) {
              const cinMins = new Date(firstCin).getHours() * 60 + new Date(firstCin).getMinutes();
              dot = cinMins > (sh * 60 + sm + lateMins) ? 'orange' : 'green';
            } else if (firstCin && !lastCout) {
              dot = 'red';
            }
          }
        }`;

const newDotLogic = `        if (isFuture && !isWeekend) {
          dot = 'blue_light'; // ch\u01b0a \u0111\u1ebfn ca
        } else if (!isFuture && !isWeekend) {
          if (leaveDays.has(dateStr)) {
            dot = 'purple';
          } else if (rec) {
            const sessions: any[] = rec.sessions?.length > 0 ? rec.sessions
              : rec.check_in_time ? [{ check_in_time: rec.check_in_time, check_out_time: rec.check_out_time }]
              : [];
            const firstCin = sessions[0]?.check_in_time ?? rec.check_in_time;
            const lastCout = sessions[sessions.length - 1]?.check_out_time ?? rec.check_out_time;
            if (firstCin && lastCout) {
              const cinMins = new Date(firstCin).getHours() * 60 + new Date(firstCin).getMinutes();
              dot = cinMins > (sh * 60 + sm + lateMins) ? 'orange' : 'green';
            } else if (firstCin && !lastCout) {
              // Ch\u1ea5m v\u00e0o nh\u01b0ng ch\u01b0a ch\u1ea5m ra (k\u1ec3 c\u1ea3 h\u00f4m nay)
              dot = 'red';
            }
          } else if (isToday && status === 'checked_in') {
            // H\u00f4m nay \u0111ang checked_in nh\u01b0ng API ch\u01b0a tr\u1ea3 rec (d\u1eef li\u1ec7u m\u1edbi)
            dot = 'red';
          }
        }`;

if (c.includes(oldDotLogic)) {
  c = c.replace(oldDotLogic, newDotLogic);
  console.log('✅ Fixed dot logic');
} else {
  console.log('⚠️  Dot logic pattern not found');
}

// ── 3. Xóa nút "Số chuyến" khỏi FUNCTIONS_EMPLOYEE ──
const oldMyTrips = `  { id: 'my_trips',           label: 'S\u1ed1 chuy\u1ebfn',  icon: '\uD83D\uDE9A', route: 'MyTrips',          color: Colors.primary },
`;
const oldMyTripsAscii = `  { id: 'my_trips',           label: 'So chuyen',  icon: '\\uD83D\\uDE9A', route: 'MyTrips',          color: Colors.primary },\n`;

// Try different patterns
const myTripsPatterns = [
  `  { id: 'my_trips',           label: 'S\u1ed1 chuy\u1ebfn',  icon: '\uD83D\uDE9A', route: 'MyTrips',          color: Colors.primary },`,
  `  { id: 'my_trips',           label: 'So chuyen',  icon: '\\uD83D\\uDE9A', route: 'MyTrips',          color: Colors.primary },`,
];

// Find my_trips in FUNCTIONS_EMPLOYEE section
const empFuncStart = c.indexOf('FUNCTIONS_EMPLOYEE');
const empFuncEnd = c.indexOf('];', empFuncStart);
if (empFuncStart !== -1 && empFuncEnd !== -1) {
  const empSection = c.slice(empFuncStart, empFuncEnd);
  console.log('Employee section found, looking for my_trips...');
  
  // Find my_trips line in employee section
  const lines = c.split('\n');
  let inEmployeeFunc = false;
  let employeeEndLine = -1;
  let myTripsLine = -1;
  
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('FUNCTIONS_EMPLOYEE')) inEmployeeFunc = true;
    if (inEmployeeFunc && lines[i].includes('];')) {
      employeeEndLine = i;
      inEmployeeFunc = false;
    }
    if (inEmployeeFunc && lines[i].includes("'my_trips'")) {
      myTripsLine = i;
      console.log(`Found my_trips at line ${i + 1}: ${lines[i]}`);
    }
  }
  
  if (myTripsLine !== -1 && myTripsLine < employeeEndLine) {
    lines.splice(myTripsLine, 1);
    c = lines.join('\n');
    console.log('✅ Removed my_trips from FUNCTIONS_EMPLOYEE');
  } else {
    console.log('⚠️  my_trips not found in FUNCTIONS_EMPLOYEE');
  }
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
