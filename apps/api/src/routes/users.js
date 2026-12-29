const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const { body } = require('express-validator');
const { User, SystemConfig } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

/**
 * GET /users/me
 * Lấy thông tin profile của chính mình
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password').lean();
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

/**
 * PUT /users/me
 * Cập nhật thông tin profile của chính mình (tên, email, avatar)
 */
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const { name, email, avatar } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    if (name)   user.name   = name.trim();
    if (email !== undefined) user.email = email ? email.toLowerCase().trim() : null;
    if (avatar !== undefined) user.avatar = avatar;
    await user.save();
    const { password: _, ...userObj } = user.toObject();
    res.json({ success: true, message: 'Cập nhật thành công', data: userObj });
  } catch (err) { next(err); }
});

/**
 * GET /users
 * Danh sách nhân viên văn phòng (không phải driver)
 */
router.get('/', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search = '', status } = req.query;
    const filter = {
      role:       { $in: ['coordinator', 'accountant', 'manager', 'employee'] },
      is_deleted: { $ne: true },
    };
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { name:  { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(filter).select('-password').sort('name').skip(skip).limit(parseInt(limit)).lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) { next(err); }
});

/**
 * POST /users
 * Tạo tài khoản nhân viên mới
 */
router.post(
  '/',
  authenticate,
  authorize('coordinator', 'manager'),
  [
    body('name').trim().notEmpty().withMessage('Tên là bắt buộc'),
    body('phone').trim().notEmpty().withMessage('Số điện thoại là bắt buộc'),
    body('password').isLength({ min: 6 }).withMessage('Mật khẩu tối thiểu 6 ký tự'),
    body('role').isIn(['coordinator', 'accountant', 'manager', 'employee']).withMessage('Vai trò không hợp lệ'),
    validate,
  ],
  async (req, res, next) => {
    try {
      const { name, phone, password, role, email, status = 'active' } = req.body;

      // Coordinator không thể tạo tài khoản manager
      if (req.user.role === 'coordinator' && role === 'manager') {
        return res.status(403).json({ success: false, message: 'Điều phối không thể tạo tài khoản Quản lý' });
      }

      const existing = await User.findOne({ phone, is_deleted: { $ne: true } });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Số điện thoại đã tồn tại' });
      }

      const salt   = await bcrypt.genSalt(12);
      const hashed = await bcrypt.hash(password, salt);

      // Auto-generate employee_id nếu không truyền vào: NT001, NT002, ...
      let finalEmployeeId = req.body.employee_id?.trim() || null;
      if (!finalEmployeeId) {
        const count = await User.countDocuments({ is_deleted: { $ne: true }, role: { $ne: 'driver' } });
        finalEmployeeId = `NT${String(count + 1).padStart(3, '0')}`;
        // Đảm bảo unique
        while (await User.findOne({ employee_id: finalEmployeeId, is_deleted: { $ne: true } })) {
          finalEmployeeId = `NT${String(Math.floor(Math.random() * 900) + 100)}`;
        }
      } else {
        // Kiểm tra unique nếu user tự nhập
        const dupId = await User.findOne({ employee_id: finalEmployeeId, is_deleted: { $ne: true } });
        if (dupId) {
          return res.status(400).json({ success: false, message: 'Mã nhân viên đã tồn tại' });
        }
      }

      const user = await User.create({
        name, phone, password: hashed, role, status,
        email:       email       ? email.toLowerCase().trim() : null,
        employee_id: finalEmployeeId,
        branch:      req.body.branch      || null,
        department:  req.body.department  || null,
        position:    req.body.position    || null,
        join_date:   req.body.join_date   ? new Date(req.body.join_date) : null,
      });

      const { password: _, ...userObj } = user.toObject();
      res.status(201).json({ success: true, message: 'Tạo tài khoản thành công', data: userObj });
    } catch (err) { next(err); }
  }
);

/**
 * GET /users/holidays?month=M&year=Y
 * Lấy danh sách ngày lễ của tháng
 */
router.get('/holidays', authenticate, async (req, res, next) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) return res.status(400).json({ success: false, message: 'Thiếu month/year' });
    const key = `holidays_${year}_${String(month).padStart(2, '0')}`;
    const cfg = await SystemConfig.findOne({ key }).lean();
    res.json({ success: true, data: { holidays: cfg?.value ?? [] } });
  } catch (err) { next(err); }
});

/**
 * PUT /users/holidays
 * Lưu danh sách ngày lễ của tháng
 * body: { month, year, holidays: ['2025-04-30', '2025-05-01', ...] }
 */
router.put('/holidays', authenticate, authorize('accountant', 'manager'), async (req, res, next) => {
  try {
    const { month, year, holidays } = req.body;
    if (!month || !year) return res.status(400).json({ success: false, message: 'Thiếu month/year' });
    const key = `holidays_${year}_${String(month).padStart(2, '0')}`;
    await SystemConfig.findOneAndUpdate(
      { key },
      { key, value: holidays ?? [], data_type: 'array', category: 'salary', description: `Ngày lễ tháng ${month}/${year}` },
      { upsert: true, new: true }
    );
    res.json({ success: true, message: 'Lưu ngày lễ thành công' });
  } catch (err) { next(err); }
});

/**
 * PUT /users/:id
 * Cập nhật thông tin nhân viên
 */
router.put('/:id', authenticate, authorize('coordinator', 'manager'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.is_deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản' });
    }
    if (user.role === 'driver') {
      return res.status(403).json({ success: false, message: 'Dùng trang Tài xế để quản lý tài xế' });
    }

    // Không cho tự đổi role của chính mình
    if (user._id.toString() === req.user._id.toString() && req.body.role && req.body.role !== user.role) {
      return res.status(403).json({ success: false, message: 'Không thể tự thay đổi vai trò của chính mình' });
    }

    // Coordinator không thể cấp quyền manager cho bất kỳ ai
    if (req.user.role === 'coordinator' && req.body.role === 'manager') {
      return res.status(403).json({ success: false, message: 'Điều phối không thể cấp quyền Quản lý' });
    }

    const { name, phone, password, role, email, status, employee_id, branch, department, position, join_date } = req.body;
    if (name)   user.name   = name;
    if (phone)  user.phone  = phone;
    if (role)   user.role   = role;
    if (status) user.status = status;
    if (email !== undefined)       user.email       = email ? email.toLowerCase().trim() : null;
    if (employee_id !== undefined) user.employee_id = employee_id || null;
    if (branch !== undefined)      user.branch      = branch      || null;
    if (department !== undefined)  user.department  = department  || null;
    if (position !== undefined)    user.position    = position    || null;
    if (join_date !== undefined)   user.join_date   = join_date   ? new Date(join_date) : null;
    if (password && password.length >= 6) {
      const salt = await bcrypt.genSalt(12);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();
    const userObj = user.toObject();
    delete userObj.password;
    res.json({ success: true, message: 'Cập nhật thành công', data: userObj });
  } catch (err) { next(err); }
});

/**
 * DELETE /users/:id
 * Xóa mềm tài khoản
 */
router.delete('/:id', authenticate, authorize('coordinator', 'manager'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.is_deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Không thể xóa tài khoản của chính mình' });
    }
    if (user.role === 'driver') {
      return res.status(403).json({ success: false, message: 'Dùng trang Tài xế để xóa tài xế' });
    }
    // Hard delete — xóa hẳn khỏi DB để tránh trùng SĐT khi tạo lại
    await user.deleteOne();
    res.json({ success: true, message: 'Đã xóa tài khoản' });
  } catch (err) { next(err); }
});


/**
 * GET /users/debug/holidays?month=M&year=Y  — TẠM THỜI DEBUG
 */
router.get('/debug/holidays', authenticate, async (req, res, next) => {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year  = parseInt(req.query.year)  || new Date().getFullYear();
    const holidayKey = `holidays_${year}_${String(month).padStart(2, '0')}`;
    const allConfigs = await SystemConfig.find({}).lean();
    const holidayKeys = allConfigs.filter(c => String(c.key).includes('holiday'));
    const cfg = await SystemConfig.findOne({ key: holidayKey }).lean();
    res.json({ holidayKey, cfg, allHolidayKeys: holidayKeys.map(c => ({ key: c.key, value: c.value })) });
  } catch (err) { next(err); }
});

/**
 * GET /users/salary/me?month=M&year=Y
 * Nhân viên xem lương của chính mình
 */
router.get('/salary/me', authenticate, async (req, res, next) => {
  try {
    const { Attendance, Request, SystemConfig } = require('../models');
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year  = parseInt(req.query.year)  || new Date().getFullYear();
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const userId = req.user._id;

    const emp = await User.findById(userId).select('name employee_id department position status base_salary avatar').lean();
    if (!emp) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản' });

    const daysInMonth = new Date(year, month, 0).getDate();

    // Ngày công chuẩn = 26 - ngày lễ
    const holidayKey = `holidays_${year}_${String(month).padStart(2, '0')}`;
    const holidayCfg = await SystemConfig.findOne({ key: holidayKey }).lean();
    const holidays = Array.isArray(holidayCfg?.value) ? holidayCfg.value : [];
    const holidayCount = holidays.filter(h => {
      const dateStr = typeof h === 'string' ? h : (h.date ?? '');
      const hd = new Date(dateStr);
      return hd.getUTCFullYear() === year && hd.getUTCMonth() + 1 === month;
    }).length;
    const standardDays = 26 - holidayCount;

    // Chấm công
    const attList = await Attendance.find({ user_id: userId, date: { $regex: `^${monthStr}` } }).lean();
    const workDays = attList.filter(a => a.check_in_time && a.check_out_time).length;

    // Tiền ứng
    const advanceList = await Request.find({
      created_by: userId, type: 'salary_advance', status: 'approved',
      created_at: { $gte: new Date(year, month - 1, 1), $lt: new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1) },
    }).lean();
    const advance = advanceList.reduce((s, r) => s + (r.payload?.amount ?? 0), 0);

    // Tăng ca
    const overtimeList = await Request.find({
      created_by: userId, type: 'overtime', status: 'approved',
      created_at: { $gte: new Date(year, month - 1, 1), $lt: new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1) },
    }).lean();

    let overtimeHours = 0;
    let overtimePay = 0;
    overtimeList.forEach(r => {
      const hours = r.payload?.approved_hours ?? 0;
      const pay   = r.payload?.approved_pay   ?? 0;
      overtimeHours += hours;
      if (pay > 0) {
        overtimePay += pay;
      } else if (hours > 0) {
        overtimePay += Math.round((emp.base_salary / (standardDays || 26) / 8) * 1.5 * hours);
      }
    });

    const baseSalary  = emp.base_salary || 0;
    const dailySalary = baseSalary / (standardDays || 1);
    const workSalary  = Math.round(dailySalary * workDays);
    const finalSalary = workSalary + Math.round(overtimePay) - advance;

    res.json({
      success: true,
      data: {
        ...emp,
        work_days:      workDays,
        standard_days:  standardDays,
        days_in_month:  daysInMonth,
        work_salary:    workSalary,
        overtime_count: overtimeList.length,
        overtime_hours: Math.round(overtimeHours * 10) / 10,
        overtime_pay:   Math.round(overtimePay),
        advance_month:  advance,
        advance_list:   advanceList,
        overtime_list:  overtimeList,
        final_salary:   finalSalary,
      },
    });
  } catch (err) { next(err); }
});

/**
 * GET /users/salary/list?month=M&year=Y
 * Danh sách lương nhân viên văn phòng
 */
router.get('/salary/list', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    const { Attendance, Request, SystemConfig } = require('../models');
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year  = parseInt(req.query.year)  || new Date().getFullYear();
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;

    const employees = await User.find({
      is_deleted: { $ne: true },
      role: { $in: ['employee', 'coordinator', 'accountant', 'manager'] },
    }).select('name employee_id department position status base_salary overtime_rate avatar').lean();

    const userIds = employees.map(e => e._id);

    // Chấm công
    const attList = await Attendance.find({
      user_id: { $in: userIds },
      date: { $regex: `^${monthStr}` },
    }).lean();

    const attByUser = {};
    attList.forEach(a => {
      const uid = String(a.user_id);
      if (!attByUser[uid]) attByUser[uid] = [];
      attByUser[uid].push(a);
    });

    // Tạm ứng lương đã duyệt
    const advanceList = await Request.find({
      created_by: { $in: userIds },
      type: 'salary_advance',
      status: 'approved',
      created_at: {
        $gte: new Date(year, month - 1, 1),
        $lt:  new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1),
      },
    }).lean();

    const advanceByUser = {};
    advanceList.forEach(r => {
      const uid = String(r.created_by);
      advanceByUser[uid] = (advanceByUser[uid] || 0) + (r.payload?.amount || r.amount || 0);
    });

    // Yêu cầu tăng ca đã duyệt trong tháng
    const overtimeList = await Request.find({
      created_by: { $in: userIds },
      type: 'overtime',
      status: 'approved',
      created_at: {
        $gte: new Date(year, month - 1, 1),
        $lt:  new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1),
      },
    }).lean();

    // Map userId → { count, totalHours, totalPay }
    const overtimeByUser = {};
    overtimeList.forEach(r => {
      const uid = String(r.created_by);
      if (!overtimeByUser[uid]) overtimeByUser[uid] = { count: 0, total_hours: 0, total_pay: 0 };
      overtimeByUser[uid].count += 1;
      // Dùng approved_pay nếu đã có (tính lúc duyệt), không thì tính lại
      if (r.payload?.approved_pay) {
        overtimeByUser[uid].total_pay   += r.payload.approved_pay;
        overtimeByUser[uid].total_hours += r.payload.approved_hours ?? 0;
      } else {
        const { start_time, end_time } = r.payload || {};
        if (start_time && end_time) {
          const [sh, sm] = start_time.split(':').map(Number);
          const [eh, em] = end_time.split(':').map(Number);
          const hours = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
          if (hours > 0) {
            overtimeByUser[uid].total_hours += hours;
          }
        }
      }
    });

    const daysInMonth = new Date(year, month, 0).getDate();

    // Ngày công chuẩn = 26 cố định, trừ ngày lễ trong tháng
    const holidayKey = `holidays_${year}_${String(month).padStart(2, '0')}`;
    const holidayCfg = await SystemConfig.findOne({ key: holidayKey }).lean();
    const holidays = Array.isArray(holidayCfg?.value) ? holidayCfg.value : [];
    const holidayCount = holidays.filter(h => {
      const dateStr = typeof h === 'string' ? h : (h.date ?? '');
      const hd = new Date(dateStr);
      return hd.getUTCFullYear() === year && hd.getUTCMonth() + 1 === month;
    }).length;
    const standardDays = 26 - holidayCount;

    const result = employees.map(emp => {
      const uid = String(emp._id);
      const attRecords = attByUser[uid] || [];
      const workDays   = attRecords.filter(a => a.check_in_time && a.check_out_time).length;
      const advance    = advanceByUser[uid] || 0;
      const baseSalary = emp.base_salary || 0;

      // Lương làm việc theo ngày công
      const dailySalary = baseSalary / (standardDays || 1);
      const workSalary  = dailySalary * workDays;

      // Tiền tăng ca: ưu tiên approved_pay đã tính lúc duyệt
      // Fallback: (Lương CB ÷ Ngày công chuẩn ÷ 8) × 1.5 × số giờ
      const otData      = overtimeByUser[uid] || { count: 0, total_hours: 0, total_pay: 0 };
      // Luôn tính lại realtime theo standardDays hiện tại (bao gồm ngày lễ)
      const hourlyRate  = baseSalary / (standardDays || 26) / 8;
      const overtimePay = Math.round(hourlyRate * 1.5 * otData.total_hours);

      const finalSalary = Math.round(workSalary) + overtimePay - advance;

      return {
        ...emp,
        work_days:      workDays,
        days_in_month:  daysInMonth,
        standard_days:  standardDays,
        advance_month:  advance,
        work_salary:    Math.round(workSalary),
        overtime_count: otData.count,
        overtime_hours: Math.round(otData.total_hours * 10) / 10,
        overtime_pay:   overtimePay,
        final_salary:   finalSalary,
      };
    });

    res.json({ success: true, data: { employees: result, month, year } });
  } catch (err) { next(err); }
});

router.put('/:id/salary', authenticate, authorize('accountant', 'manager'), async (req, res, next) => {
  try {
    const { base_salary, overtime_rate, note } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Không tìm thấy nhân viên' });
    if (base_salary !== undefined) user.base_salary = base_salary;
    if (overtime_rate !== undefined) user.overtime_rate = overtime_rate;
    if (note !== undefined) user.salary_note = note;
    await user.save();
    res.json({ success: true, message: 'Cập nhật lương thành công', data: user });
  } catch (err) { next(err); }
});

module.exports = router;
