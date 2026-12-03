const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'screens', 'dashboard', 'DashboardScreen.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// The bad section (line 836-838 area):
// After the legend's closing </View>, there are duplicate:
//               ))}
//           </View>
// that need to be removed.

// Find the specific bad pattern - after legendRow's closing </View>
// then there's a duplicate ))} </View>
const lines = c.split('\n');
const result = [];
let skipNext = 0;

for (let i = 0; i < lines.length; i++) {
  if (skipNext > 0) {
    skipNext--;
    continue;
  }
  
  // Detect the duplicate: legendRow </View> followed by ))} and </View>
  // Pattern: line i = "          </View>" (closing legendRow)
  //          line i+1 = "            ))}  "  ← duplicate
  //          line i+2 = "          </View>" ← duplicate
  const trimmed = lines[i].trim();
  const next1 = lines[i+1] ? lines[i+1].trim() : '';
  const next2 = lines[i+2] ? lines[i+2].trim() : '';
  
  if (trimmed === '</View>' && next1 === '))}' && next2 === '</View>') {
    // Check if this is INSIDE the legendRow block by looking backward
    // The legendRow block ends here, next ))} and </View> are duplicates
    const isLegendEnd = result.slice(-5).some(l => 
      l.includes('legendLabel') || l.includes('legendDot') || l.includes('legendItem')
    );
    
    if (isLegendEnd) {
      result.push(lines[i]); // keep this </View> (closing legendRow)
      skipNext = 2;          // skip the duplicate ))} and </View>
      console.log(`Removed duplicate at line ${i+1}`);
      continue;
    }
  }
  
  result.push(lines[i]);
}

const fixed = result.join('\n');
fs.writeFileSync(filePath, fixed, 'utf8');
console.log('Done. Lines:', lines.length, '->', result.length);
