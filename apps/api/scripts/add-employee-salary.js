const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'src', 'routes', 'users.js');
let c = fs.readFileSync(filePath, 'utf8');

const newEndpoints = `
/**
 * GET /users/salary/list?month=M&year=Y
 * Danh sách lương nhân viên văn phòng
 */
router.get('/salary/list', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    const { Attendance, Request } = require('../models');
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year  = parseInt(req.query.year)  || new Date().getFullYear();
    const monthStr = \`\${year}-\${String(month).padStart(2, '0')}\`;

    const employees = await User.find({
      is_deleted: { $ne: true },
      role: { $in: ['employee', 'coordinator', 'accountant', 'manager'] },
    }).select('name employee_id department position status base_salary avatar').lean();

    const userIds = employees.map(e => e._id);
    const attList = await Attendance.find({
      user_id: { $in: userIds },
      date: { $regex: \`^\${monthStr}\` },
    }).lean();

    const attByUser = {};
    attList.forEach(a => {
      const uid = String(a.user_id);
      if (!attByUser[uid]) attByUser[uid] = [];
      attByUser[uid].push(a);
    });

    const advanceList = await Request.find({
      user_id: { $in: userIds },
      type: 'salary_advance',
      status: 'approved',
      created_at: {
        $gte: new Date(year, month - 1, 1),
        $lt: new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1),
      },
    }).lean();

    const advanceByUser = {};
    advanceList.forEach(r => {
      const uid = String(r.user_id);
      advanceByUser[uid] = (advanceByUser[uid] || 0) + (r.amount || 0);
    });

    const daysInMonth = new Date(year, month, 0).getDate();
    const result = employees.map(emp => {
      const uid = String(emp._id);
      const attRecords = attByUser[uid] || [];
      const workDays = attRecords.filter(a => a.check_in_time && a.check_out_time).length();
      const advance = advanceByUser[uid] || 0;
      const baseSalary = emp.base_salary || 0;
      const dailySalary = baseSalary / daysInMonth;
      const workSalary = dailySalary * workDays;
      const finalSalary = workSalary - advance;

      return {
        ...emp,
        work_days: workDays,
        days_in_month: daysInMonth,
        advance_month: advance,
        work_salary: Math.round(workSalary),
        final_salary: Math.round(finalSalary),
      };
    });

    res.json({ success: true, data: { employees: result, month, year } });
  } catch (err) { next(err); }
});

router.put('/:id/salary', authenticate, authorize('accountant', 'manager'), async (req, res, next) => {
  try {
    const { base_salary } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy nhân viên' });
    if (base_salary !== undefined) user.base_salary = base_salary;
    await user.save();
    res.json({ success: true, message: 'Cập nhật lương thành công', data: user });
  } catch (err) { next(err); }
});

module.exports = router;
`;

const idx = c.lastIndexOf('module.exports');
if (idx === -1) {
  console.log('ERROR: module.exports not found');
  process.exit(1);
}

const before = c.slice(0, idx).trimEnd();
c = before + '\n\n' + newEndpoints;

fs.writeFileSync(filePath, c, 'utf8');
console.log('Done');
