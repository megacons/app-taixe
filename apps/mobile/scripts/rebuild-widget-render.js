const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// 1. Add weekOffset state
const afterWeekDots = `  const [shiftConfig, setShiftConfig] = useState<{ shift_start: string; late_threshold: number }>({
    shift_start: '08:00', late_threshold: 5,
  });`;

const withWeekOffset = `  const [weekOffsetEmp, setWeekOffsetEmp] = useState(0);
  const [shiftConfig, setShiftConfig] = useState<{ shift_start: string; late_threshold: number }>({
    shift_start: '08:00', late_threshold: 5,
  });`;

if (c.includes(afterWeekDots) && !c.includes('weekOffsetEmp')) {
  c = c.replace(afterWeekDots, withWeekOffset);
  console.log('OK: Added weekOffsetEmp state');
}

// 2. Update loadWeekDots signature
c = c.replace(
  'const loadWeekDots = useCallback(async () => {',
  'const loadWeekDots = useCallback(async (offset = 0) => {'
);

// 3. Update monday calculation
const oldMonday = 'monday.setDate(today.getDate() - daysSinceMonday);';
const newMonday = 'monday.setDate(today.getDate() - daysSinceMonday + offset * 7);';
if (c.includes(oldMonday)) {
  c = c.replace(oldMonday, newMonday);
  console.log('OK: Updated monday with offset');
}

// 4. Update effects
c = c.replace(
  'useEffect(() => { loadWeekDots(); }, [loadWeekDots]);',
  'useEffect(() => { loadWeekDots(weekOffsetEmp); }, [loadWeekDots, weekOffsetEmp]);'
);
c = c.replace(
  'useEffect(() => { loadWeekDots(); }, [status]);',
  'useEffect(() => { loadWeekDots(weekOffsetEmp); }, [status]);'
);

// 5. Replace the title text (ASCII → has diacritics via unicode escapes)
c = c.replace(
  "'Lich lam viec tuan nay'",
  "'\u1ee8ch l\u00e0m vi\u1ec7c tu\u1ea7n n\u00e0y'"
);
// Try another form
c = c.replace(
  '"Lich lam viec tuan nay"',
  '"\u1ee8ch l\u00e0m vi\u1ec7c tu\u1ea7n n\u00e0y"'
);
console.log('OK: Fixed title text');

// 6. Find the widget card block and add header with nav buttons
// Find: <View style={weekStyle.card}>
//       <Text style={weekStyle.title}>...
const oldTitleBlock = '<Text style={weekStyle.title}>L\u1ee8ch l\u00e0m vi\u1ec7c tu\u1ea7n n\u00e0y</Text>';
// If already unicode
const titleIdx = c.indexOf("style={weekStyle.title}>");
if (titleIdx !== -1) {
  // Find the opening <View style={weekStyle.card}>
  const cardIdx = c.lastIndexOf('<View style={weekStyle.card}>', titleIdx);
  if (cardIdx !== -1) {
    // Extract everything from card open to end of title text
    const afterCard = c.slice(cardIdx);
    const titleEnd = afterCard.indexOf('</Text>') + '</Text>'.length;
    const oldBlock = afterCard.slice(0, titleEnd);
    
    const newBlock = '<View style={weekStyle.card}>\n' +
      '          <View style={weekStyle.header}>\n' +
      '            <TouchableOpacity onPress={() => setWeekOffsetEmp(w => w - 1)} style={weekStyle.navBtn}>\n' +
      '              <Text style={weekStyle.navArrow}>\u2039</Text>\n' +
      '            </TouchableOpacity>\n' +
      '            <Text style={weekStyle.title}>\n' +
      '              {weekOffsetEmp === 0 ? \'\u1ee8ch l\u00e0m vi\u1ec7c tu\u1ea7n n\u00e0y\' : weekOffsetEmp === -1 ? \'Tu\u1ea7n tr\u01b0\u1edbc\' : (Math.abs(weekOffsetEmp) + \' tu\u1ea7n tr\u01b0\u1edbc\')}\n' +
      '            </Text>\n' +
      '            <TouchableOpacity\n' +
      '              onPress={() => setWeekOffsetEmp(w => Math.min(0, w + 1))}\n' +
      '              style={[weekStyle.navBtn, weekOffsetEmp >= 0 && { opacity: 0.3 }]}\n' +
      '              disabled={weekOffsetEmp >= 0}\n' +
      '            >\n' +
      '              <Text style={weekStyle.navArrow}>\u203a</Text>\n' +
      '            </TouchableOpacity>\n' +
      '          </View>';
    
    c = c.slice(0, cardIdx) + newBlock + c.slice(cardIdx + oldBlock.length);
    console.log('OK: Added navigation header');
  }
}

// 7. Update weekStyle to add header/nav styles
const oldCardStyle = "  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb' },\n  title:        { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 10 },";
const newCardStyle = "  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb' },\n  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },\n  title:        { fontSize: 13, fontWeight: '700', color: '#374151', flex: 1, textAlign: 'center' },\n  navBtn:       { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },\n  navArrow:     { fontSize: 22, fontWeight: '700', color: '#163797' },";

if (c.includes(oldCardStyle)) {
  c = c.replace(oldCardStyle, newCardStyle);
  console.log('OK: Updated weekStyle');
} else {
  // Try without marginBottom
  const alt = "  title:        { fontSize: 13, fontWeight: '700', color: '#374151', flex: 1, textAlign: 'center' },";
  if (!c.includes(alt)) {
    c = c.replace(
      "  title:        { fontSize: 13, fontWeight: '700', color: '#374151' },",
      "  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },\n  title:        { fontSize: 13, fontWeight: '700', color: '#374151', flex: 1, textAlign: 'center' },\n  navBtn:       { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },\n  navArrow:     { fontSize: 22, fontWeight: '700', color: '#163797' },"
    );
    console.log('OK: Added nav styles (alt)');
  }
}

// 8. Fix dot display: use opacity 0 for future/weekend instead of conditional
const oldDotOpacity = "{ backgroundColor: dotColor, opacity: (d.isFuture || d.isWeekend) ? 0 : 1 }";
const newDotDisplay = "{ backgroundColor: (d.isFuture || d.isWeekend) ? 'transparent' : dotColor }";
if (c.includes(oldDotOpacity)) {
  c = c.replace(oldDotOpacity, newDotDisplay);
  console.log('OK: Fixed dot display');
}

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
