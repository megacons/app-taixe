/**
 * Rebuild toàn bộ loadWeekDots với logic mới:
 * - Xám: ngày làm việc đã qua, không chấm gì
 * - Xanh: vào đúng giờ + ra đúng giờ
 * - Cam: vào trễ (bất kể ra giờ nào)
 * - Đỏ: chấm vào chưa ra OR vào đúng giờ nhưng ra sớm
 * - Tím: nghỉ phép được duyệt
 * - Ngày tương lai: không hiện chấm (gray, không tô màu)
 * - T7, CN: không hiện chấm (gray)
 */
const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Find and replace the entire loadWeekDots function body
const startMarker = '  const loadWeekDots = useCallback(async () => {';
const endMarker = '  }, []);';

const startIdx = c.indexOf(startMarker);
// Find the matching }, []) after startIdx
let endIdx = c.indexOf(endMarker, startIdx);
if (startIdx === -1 || endIdx === -1) {
  console.log('ERROR: Cannot find loadWeekDots');
  process.exit(1);
}
endIdx += endMarker.length;

const newLoadWeekDots = `  const loadWeekDots = useCallback(async () => {
    try {
      // L\u1ea5y config ca l\u00e0m
      const cfgRes = await api.get('/attendance/config').catch(() => ({ data: { data: null } }));
      const cfg = cfgRes.data.data ?? { shift_start: '08:00', shift_end: '17:00', late_threshold: 5, early_threshold: 5 };

      const today = new Date();
      const todayStr = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
      const dow = today.getDay();
      const daysSinceMonday = dow === 0 ? 6 : dow - 1;
      const monday = new Date(today);
      monday.setDate(today.getDate() - daysSinceMonday);

      const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
      const dateStrs: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        dateStrs.push(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }));
      }

      const monthStr = dateStrs[0].slice(0, 7);
      const [attRes, leaveRes] = await Promise.all([
        api.get('/attendance/list', { params: { month: monthStr } }).catch(() => ({ data: { data: { list: [] } } })),
        api.get('/requests', {
          params: { type: 'leave', status: 'approved', from: dateStrs[0], to: dateStrs[6], limit: 50 },
        }).catch(() => ({ data: { data: { requests: [] } } })),
      ]);

      // Map attendance theo date string
      const attMap: Record<string, any> = {};
      (attRes.data.data?.list ?? []).forEach((a: any) => {
        if (a.date) attMap[a.date] = a;
      });

      // Set ngày nghỉ phép
      const leaveDays = new Set<string>();
      (leaveRes.data.data?.requests ?? []).forEach((r: any) => {
        if (!r.start_date || !r.end_date) return;
        for (let d = new Date(r.start_date); d <= new Date(r.end_date); d.setDate(d.getDate() + 1)) {
          leaveDays.add(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }));
        }
      });

      // Parse giờ ca từ config
      const parseTime = (t: string) => {
        const [h, m] = (t || '08:00').split(':').map(Number);
        return h * 60 + (m || 0);
      };
      const shiftStartMins = parseTime(cfg.shift_start ?? '08:00');
      const shiftEndMins   = parseTime(cfg.shift_end   ?? '17:00');
      const lateMins       = Number(cfg.late_threshold)  || 5;
      const earlyMins      = Number(cfg.early_threshold) || 5;

      const dots = dateStrs.map((dateStr, i) => {
        const isToday   = dateStr === todayStr;
        const isFuture  = dateStr > todayStr;
        const rec       = attMap[dateStr];
        const dayOfWeek = new Date(dateStr + 'T12:00:00').getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

        // Ngày tương lai hoặc cuối tuần → không hiện chấm (gray)
        let dot: 'green' | 'orange' | 'red' | 'purple' | 'gray' = 'gray';

        if (!isFuture && !isWeekend) {
          if (leaveDays.has(dateStr)) {
            dot = 'purple';
          } else if (rec) {
            // Lấy sessions
            const sessions: any[] = rec.sessions?.length > 0
              ? rec.sessions
              : rec.check_in_time
                ? [{ check_in_time: rec.check_in_time, check_out_time: rec.check_out_time }]
                : [];

            const firstCin  = sessions[0]?.check_in_time ?? null;
            const lastCout  = sessions[sessions.length - 1]?.check_out_time ?? null;

            if (!firstCin) {
              dot = 'gray'; // không có check-in
            } else if (!lastCout) {
              dot = 'red'; // chấm vào chưa ra
            } else {
              // Có cả vào lẫn ra — tính phút
              const cinTime = new Date(firstCin);
              const coutTime = new Date(lastCout);
              const cinMins  = cinTime.getHours() * 60 + cinTime.getMinutes();
              const coutMins = coutTime.getHours() * 60 + coutTime.getMinutes();

              const isLateIn   = cinMins  > shiftStartMins + lateMins;
              const isEarlyOut = coutMins < shiftEndMins   - earlyMins;

              if (isLateIn) {
                dot = 'orange'; // vào trễ (bất kể ra giờ nào)
              } else if (isEarlyOut) {
                dot = 'red'; // vào đúng giờ nhưng ra sớm
              } else {
                dot = 'green'; // đúng giờ cả vào lẫn ra
              }
            }
          }
          // rec === null và không phải tương lai → gray (vắng mặt không giải thích)
        }

        return {
          day:     DAY_LABELS[i],
          date:    String(new Date(dateStr + 'T12:00:00').getDate()),
          dateStr,
          dot,
          isToday,
          isFuture,
          isWeekend,
        };
      });

      setWeekDots(dots);
    } catch (e: any) {
      console.log('[WeekDots] error:', e?.message);
    }
  }, []);`;

const before = c.slice(0, startIdx);
const after  = c.slice(endIdx);
c = before + newLoadWeekDots + after;

// Update state type to remove blue_light and purple_light
c = c.replace(
  `dot: 'green' | 'orange' | 'purple' | 'purple_light' | 'red' | 'blue_light' | 'gray'; isToday: boolean }[]`,
  `dot: 'green' | 'orange' | 'red' | 'purple' | 'gray'; isToday: boolean; isFuture: boolean; isWeekend: boolean }[]`
);

// Update dotColor mapping in render (remove blue_light and purple_light)
const oldDotColor = c.match(/const dotColor =\s*[\s\S]*?'#d1d5db';/)?.[0];
if (oldDotColor) {
  const newDotColor = `const dotColor =
                d.dot === 'green'  ? '#10b981' :
                d.dot === 'orange' ? '#f59e0b' :
                d.dot === 'red'    ? '#ef4444' :
                d.dot === 'purple' ? '#8b5cf6' :
                '#d1d5db';`;
  c = c.replace(oldDotColor, newDotColor);
  console.log('\u2705 Updated dotColor mapping');
}

// Update legend - remove blue_light and purple_light entries
const oldLegend = c.match(/\{\s*color: '#8b5cf6'[^}]*\}[^}]*\}\s*,\s*\{\s*color: '#a78bfa'[^}]*\}/s)?.[0];
if (oldLegend) {
  c = c.replace(oldLegend, `{ color: '#8b5cf6', label: 'Ph\u00e9p' }`);
  console.log('\u2705 Simplified legend');
}

// Update legend - remove Chưa đến ca entry
const blueLightLegend = c.match(/\{\s*color: '#93c5fd'[^}]*\}\s*,\s*/s)?.[0];
if (blueLightLegend) {
  c = c.replace(blueLightLegend, '');
  console.log('\u2705 Removed blue_light from legend');
}

// Fix dot render: add opacity for future/weekend days
const oldDotRender = `                  <View style={[weekStyle.dot, { backgroundColor: dotColor }]} />`;
const newDotRender = `                  <View style={[weekStyle.dot, { backgroundColor: dotColor, opacity: (d.isFuture || d.isWeekend) ? 0 : 1 }]} />`;
if (c.includes(oldDotRender)) {
  c = c.replace(oldDotRender, newDotRender);
  console.log('\u2705 Hide dot for future/weekend');
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
