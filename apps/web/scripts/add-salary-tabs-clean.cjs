const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'pages', 'salary', 'SalaryPage.tsx');
let c = fs.readFileSync(filePath, 'utf8');

// 1. Rename title
c = c.replace("'Lương tài xế'", "'Bảng lương'");

// 2. Add tab state after other states
const afterSearch = "const [search, setSearch]   = useState('');";
const withTab = `const [search, setSearch]   = useState('');
  const [tab, setTab]         = useState<'driver' | 'employee'>('driver');
  const [employees, setEmployees] = useState<any[]>([]);`;
c = c.replace(afterSearch, withTab);

// 3. Add loadEmployees and update useEffect
const afterLoadDrivers = `  }, [month, year]);

  useEffect(() => { loadDrivers(); }, [loadDrivers]);`;

const withLoadEmployees = `  }, [month, year]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users/salary/list', { params: { month, year } });
      setEmployees(res.data.data?.employees ?? []);
    } catch {
      toast.error('Không tải được lương nhân viên');
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    if (tab === 'driver') loadDrivers();
    else loadEmployees();
  }, [tab, loadDrivers, loadEmployees]);`;

c = c.replace(afterLoadDrivers, withLoadEmployees);

// 4. Add tab buttons after subtitle
const afterSubtitle = `          <p className="text-sm text-gray-500 mt-0.5">
            Lương cơ bản + phụ cấp + tiền tăng ca (mỗi ngày &gt; 4 chuyến tính tăng ca)
          </p>
        </div>`;

const withTabs = `          <p className="text-sm text-gray-500 mt-0.5">
            Lương cơ bản + phụ cấp + tiền tăng ca (mỗi ngày &gt; 4 chuyến tính tăng ca)
          </p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => setTab('driver')}
              className={\`px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors \${
                tab === 'driver' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }\`}
            >
              Tài xế
            </button>
            <button
              onClick={() => setTab('employee')}
              className={\`px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors \${
                tab === 'employee' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }\`}
            >
              Nhân viên
            </button>
          </div>
        </div>`;

c = c.replace(afterSubtitle, withTabs);

// 5. Wrap summary cards and table in conditional
const summaryStart = "      {/* Summary cards */}";
c = c.replace(summaryStart, `      {tab === 'driver' ? (\n        <>\n      {/* Summary cards */}`);

// 6. Find end of driver content (before modals) and add employee tab
const beforeModals = "      {/* ── Modal: Danh sách lần ứng tiền ── */}";
const employeeTab = `        </>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Lương nhân viên văn phòng</h2>
            <button
              className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90"
              onClick={() => alert('Cấu hình tăng ca - sẽ làm sau')}
            >
              ⚙️ Cấu hình tăng ca
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Nhân viên</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Chức vụ</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Lương CB</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Ngày công</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Thực nhận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Đang tải...</td></tr>
                ) : employees.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Không có dữ liệu</td></tr>
                ) : (
                  employees.filter(e => e.name?.toLowerCase().includes(search.toLowerCase())).map(emp => (
                    <tr key={emp._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {emp.avatar ? (
                            <img src={getImageUrl(emp.avatar)} alt="" className="w-8 h-8 rounded-full object-cover" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                              {emp.name?.charAt(0)}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{emp.name}</p>
                            <p className="text-xs text-gray-500">{emp.employee_id || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{emp.position || '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmtVND(emp.base_salary)}đ</td>
                      <td className="px-4 py-3 text-center text-gray-700">{emp.work_days}/{emp.days_in_month}</td>
                      <td className="px-4 py-3 text-right text-primary font-bold text-base">{fmtVND(emp.final_salary)}đ</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modal: Danh sách lần ứng tiền ── */}`;

c = c.replace(beforeModals, employeeTab);

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
