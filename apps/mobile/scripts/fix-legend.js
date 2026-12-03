const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// Find the legendRow block by searching for the garbled text pattern
// The garbled Vietnamese "Chú thích" appears as "Ch├║ th├¡ch" etc
// We'll find the entire block from "Chú thích" comment to end of legendRow View

// Search for legendRow start
const startMarker = '<View style={weekStyle.legendRow}>';
const endMarker = '</View>\n          </View>\n      )}';

const startIdx = c.indexOf(startMarker);
if (startIdx === -1) {
  console.log('ERROR: startMarker not found');
  process.exit(1);
}

// Find the matching closing View (after legendRow)
// The structure is: <View style={legendRow}> ... </View>  followed by </View> (closing weekDots card) </View>
const afterStart = c.indexOf('</View>', startIdx);
const legendEndIdx = afterStart + '</View>'.length;

console.log('Found legendRow at:', startIdx);
console.log('Found end at:', legendEndIdx);

const before = c.slice(0, startIdx);
const after = c.slice(legendEndIdx);

const newLegendBlock = `<View style={weekStyle.legendRow}>
            {[
              { color: '#d1d5db', label: 'Kh\u00f4ng ch\u1ea5m c\u00f4ng' },
              { color: '#93c5fd', label: 'Ch\u01b0a \u0111\u1ebfn ca' },
              { color: '#10b981', label: 'Ch\u1ea5m c\u00f4ng \u0111\u00fang gi\u1edd' },
              { color: '#f59e0b', label: 'V\u00e0o tr\u1ec5, ra s\u1edbm' },
              { color: '#ef4444', label: 'Ch\u01b0a v\u00e0o/ra ca' },
              { color: '#8b5cf6', label: 'Ngh\u1ec9 ph\u00e9p c\u00f3 l\u01b0\u01a1ng' },
              { color: '#a78bfa', label: 'Ngh\u1ec9 ph\u00e9p kh\u00f4ng l\u01b0\u01a1ng' },
            ].map(l => (
              <View key={l.label} style={weekStyle.legendItem}>
                <View style={[weekStyle.legendDot, { backgroundColor: l.color }]} />
                <Text style={weekStyle.legendLabel}>{l.label}</Text>
              </View>
            ))}
          </View>`;

const result = before + newLegendBlock + after;
fs.writeFileSync(filePath, result, 'utf8');
console.log('Done - written', result.length, 'chars');
