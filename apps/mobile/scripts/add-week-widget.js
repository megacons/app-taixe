/**
 * Script thêm widget "Lịch làm việc tuần" vào EmployeeKPICard
 * Dùng thay thế cho str_replace để tránh encoding issue
 */
const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');

let c = fs.readFileSync(filePath, 'utf8');
if (!c.includes('function EmployeeKPICard')) {
  console.error('ERROR: EmployeeKPICard not found');
  process.exit(1);
}

// ── 1. Thêm weekDots state + loadWeekDots sau dòng "const watermarkRef = useRef<View>(null);" ──
const afterWatermarkRef = `  const watermarkRef = useRef<View>(null);`;
const weekDotsCode = `  const watermarkRef = useRef<View>(null);

  // ── Lịch làm việc tuần ──
  const [weekDots, setWeekDots] = useState<
    { day: string; date: string; dateStr: string; dot: 'green' | 'orange' | 'purple' | 'purple_light' | 'red' | 'blue_light' | 'gray'; isToday: boolean }[]
  >([]);
  const [shiftConfig, setShiftConfig] = useState<{ shift_start: string; late_threshold: number }>({
    shift_start: '08:00', late_threshold: 5,
  });

  const loadWeekDots = useCallback(async () => {
    try {
      const cfgRes = await api.get('/attendance/config').catch(() => ({ data: { data: null } }));
      const cfg = cfgRes.data.data ?? { shift_start: '08:00', late_threshold: 5 };
      setShiftConfig(cfg);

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

      const from = dateStrs[0];
      const [attRes, leaveRes] = await Promise.all([
        api.get('/attendance/list', { params: { month: from.slice(0, 7) } }).catch(() => ({ data: { data: { list: [] } } })),
        api.get('/requests', { params: { type: 'leave', status: 'approved', from, to: dateStrs[6], limit: 50 } }).catch(() => ({ data: { data: { requests: [] } } })),
      ]);

      const attMap: Record<string, any> = {};
      (attRes.data.data?.list ?? []).forEach((a: any) => { attMap[a.date] = a; });

      const leaveDays = new Set<string>();
      (leaveRes.data.data?.requests ?? []).forEach((r: any) => {
        if (r.start_date && r.end_date) {
          const s = new Date(r.start_date);
          const e = new Date(r.end_date);
          for (const d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
            leaveDays.add(d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }));
          }
        }
      });

      const [sh, sm] = cfg.shift_start.split(':').map(Number);
      const lateMins = cfg.late_threshold ?? 5;

      const dots = dateStrs.map((dateStr, i) => {
        const isToday  = dateStr === todayStr;
        const isFuture = dateStr > todayStr;
        const rec      = attMap[dateStr];
        const dow2     = new Date(dateStr + 'T12:00:00').getDay();
        const isWeekend = dow2 === 0 || dow2 === 6;

        let dot: 'green' | 'orange' | 'purple' | 'purple_light' | 'red' | 'blue_light' | 'gray' = 'gray';

        if (isFuture && !isWeekend) {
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
        }

        return {
          day: DAY_LABELS[i],
          date: String(new Date(dateStr + 'T12:00:00').getDate()),
          dateStr,
          dot,
          isToday,
        };
      });

      setWeekDots(dots);
    } catch (_) {}
  }, []);

  useEffect(() => { loadWeekDots(); }, [loadWeekDots]);`;

c = c.replace(afterWatermarkRef, weekDotsCode);

// ── 2. Thêm widget render trước <View style={[empKpiStyles.card ──
const beforeCard = `      <View style={[empKpiStyles.card, { borderColor: checkedIn ? Colors.error : Colors.success }]}>`;
const widgetAndCard = `      {weekDots.length > 0 && (
        <View style={weekStyle.card}>
          <Text style={weekStyle.title}>Lich lam viec tuan nay</Text>
          <View style={weekStyle.row}>
            {weekDots.map((d) => {
              const dotColor =
                d.dot === 'green'        ? '#10b981' :
                d.dot === 'orange'       ? '#f59e0b' :
                d.dot === 'purple'       ? '#8b5cf6' :
                d.dot === 'purple_light' ? '#a78bfa' :
                d.dot === 'red'          ? '#ef4444' :
                d.dot === 'blue_light'   ? '#93c5fd' : '#d1d5db';
              return (
                <View key={d.dateStr} style={[weekStyle.cell, d.isToday && weekStyle.cellToday]}>
                  <Text style={[weekStyle.dayLabel, d.isToday && weekStyle.dayLabelToday]}>{d.day}</Text>
                  <Text style={[weekStyle.dateNum, d.isToday && weekStyle.dateNumToday]}>{d.date}</Text>
                  <View style={[weekStyle.dot, { backgroundColor: dotColor }]} />
                </View>
              );
            })}
          </View>
          <View style={weekStyle.legendRow}>
            {([
              { color: '#d1d5db', label: 'Khong cham' },
              { color: '#93c5fd', label: 'Chua den ca' },
              { color: '#10b981', label: 'Dung gio' },
              { color: '#f59e0b', label: 'Vao tre/ra som' },
              { color: '#ef4444', label: 'Chua vao/ra' },
              { color: '#8b5cf6', label: 'Phep co luong' },
              { color: '#a78bfa', label: 'Phep khong luong' },
            ] as const).map(l => (
              <View key={l.label} style={weekStyle.legendItem}>
                <View style={[weekStyle.legendDot, { backgroundColor: l.color }]} />
                <Text style={weekStyle.legendLabel}>{l.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={[empKpiStyles.card, { borderColor: checkedIn ? Colors.error : Colors.success }]}>`;

c = c.replace(beforeCard, widgetAndCard);

// ── 3. Thêm weekStyle trước "const styles = StyleSheet.create" ──
const beforeStyles = `const styles = StyleSheet.create({`;
const weekStyleCode = `const weekStyle = StyleSheet.create({
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  title:        { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 10 },
  row:          { flexDirection: 'row', justifyContent: 'space-between' },
  cell:         { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 8 },
  cellToday:    { backgroundColor: 'rgba(22,55,151,0.08)' },
  dayLabel:     { fontSize: 10, fontWeight: '600', color: '#6b7280', marginBottom: 3 },
  dayLabelToday:{ color: '#163797' },
  dateNum:      { fontSize: 14, fontWeight: '700', color: '#1f2937', marginBottom: 4 },
  dateNumToday: { color: '#163797' },
  dot:          { width: 7, height: 7, borderRadius: 4 },
  legendRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  legendItem:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot:    { width: 7, height: 7, borderRadius: 4 },
  legendLabel:  { fontSize: 10, color: '#9ca3af' },
});

const styles = StyleSheet.create({`;

c = c.replace(beforeStyles, weekStyleCode);

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');

// Verify
const checks = ['weekDots', 'weekStyle', 'loadWeekDots', 'blue_light', 'purple_light'];
checks.forEach(s => console.log(`  ${c.includes(s) ? 'OK' : 'MISSING'}: ${s}`));
