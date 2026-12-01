const {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, Table, TableRow, TableCell, WidthType,
  BorderStyle, ShadingType, Header, Footer, PageNumber,
  NumberFormat, convertInchesToTwip, LevelFormat,
  UnderlineType,
} = require('docx');
const fs = require('fs');
const path = require('path');

/* ── Helpers ── */
const h1 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_1,
  spacing: { before: 400, after: 200 },
  thematicBreak: false,
  style: 'Heading1',
});

const h2 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_2,
  spacing: { before: 300, after: 150 },
});

const h3 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_3,
  spacing: { before: 200, after: 100 },
});

const p = (text, opts = {}) => new Paragraph({
  children: [new TextRun({ text, size: 24, font: 'Times New Roman', ...opts })],
  spacing: { after: 120 },
  indent: opts.indent ? { left: convertInchesToTwip(0.3) } : undefined,
});

const bold = (text) => new TextRun({ text, bold: true, size: 24, font: 'Times New Roman' });
const normal = (text) => new TextRun({ text, size: 24, font: 'Times New Roman' });

const bullet = (text, level = 0) => new Paragraph({
  children: [new TextRun({ text, size: 24, font: 'Times New Roman' })],
  bullet: { level },
  spacing: { after: 80 },
  indent: { left: convertInchesToTwip(0.3 * (level + 1)) },
});

const note = (text) => new Paragraph({
  children: [
    new TextRun({ text: '💡 Lưu ý: ', bold: true, size: 22, font: 'Times New Roman', color: '163797' }),
    new TextRun({ text, size: 22, font: 'Times New Roman', italics: true }),
  ],
  spacing: { after: 120 },
  indent: { left: convertInchesToTwip(0.3) },
});

const divider = () => new Paragraph({
  thematicBreak: true,
  spacing: { before: 200, after: 200 },
});

const step = (num, text) => new Paragraph({
  children: [
    new TextRun({ text: `Bước ${num}: `, bold: true, size: 24, font: 'Times New Roman', color: '163797' }),
    new TextRun({ text, size: 24, font: 'Times New Roman' }),
  ],
  spacing: { after: 100 },
  indent: { left: convertInchesToTwip(0.3) },
});

/* ── Document ── */
const doc = new Document({
  styles: {
    paragraphStyles: [
      {
        id: 'Heading1',
        name: 'Heading 1',
        basedOn: 'Normal',
        next: 'Normal',
        run: { size: 32, bold: true, color: '163797', font: 'Times New Roman' },
        paragraph: { spacing: { before: 400, after: 200 } },
      },
    ],
  },
  sections: [{
    properties: {
      page: {
        margin: {
          top: convertInchesToTwip(1),
          right: convertInchesToTwip(1),
          bottom: convertInchesToTwip(1),
          left: convertInchesToTwip(1.2),
        },
      },
    },
    children: [

      /* ══════════════════════════════════════════
         TRANG BÌA
      ══════════════════════════════════════════ */
      new Paragraph({
        children: [new TextRun({ text: '', break: 4 })],
      }),
      new Paragraph({
        children: [new TextRun({
          text: 'CÔNG TY TNHH VẬN TẢI NAM THÀNH',
          bold: true, size: 36, font: 'Times New Roman', color: '163797',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({ text: '─────────────────────────────', size: 28, color: 'f8b30e' })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: 'HƯỚNG DẪN SỬ DỤNG',
          bold: true, size: 48, font: 'Times New Roman', color: '163797',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: 'HỆ THỐNG QUẢN LÝ VẬN CHUYỂN ĐÁ',
          bold: true, size: 36, font: 'Times New Roman', color: '333333',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 600 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: 'Dành cho: Tài xế, Nhân viên, Quản lý, Kế toán, Điều phối',
          size: 26, font: 'Times New Roman', italics: true, color: '666666',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: `Phiên bản: 1.0  |  Ngày cập nhật: ${new Date().toLocaleDateString('vi-VN')}`,
          size: 24, font: 'Times New Roman', color: '888888',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 800 },
      }),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         MỤC LỤC
      ══════════════════════════════════════════ */
      h1('MỤC LỤC'),
      p('1. TỔNG QUAN HỆ THỐNG'),
      p('2. ĐĂNG NHẬP VÀ QUÊN MẬT KHẨU'),
      p('3. ỨNG DỤNG MOBILE – DÀNH CHO TÀI XẾ / NHÂN VIÊN'),
      p('   3.1. Màn hình trang chủ', { indent: true }),
      p('   3.2. Nhật trình xe (Ghi chuyến xe)', { indent: true }),
      p('   3.3. Quỹ cá nhân', { indent: true }),
      p('   3.4. Chấm công (Nhân viên)', { indent: true }),
      p('   3.5. Các loại yêu cầu', { indent: true }),
      p('   3.6. Hồ sơ cá nhân', { indent: true }),
      p('4. WEB ADMIN – DÀNH CHO QUẢN LÝ / KẾ TOÁN / ĐIỀU PHỐI'),
      p('   4.1. Dashboard tổng quan', { indent: true }),
      p('   4.2. Quản lý nhân sự', { indent: true }),
      p('   4.3. Chấm công', { indent: true }),
      p('   4.4. Chuyến xe', { indent: true }),
      p('   4.5. Yêu cầu', { indent: true }),
      p('   4.6. Quỹ tài xế', { indent: true }),
      p('   4.7. Lương tài xế', { indent: true }),
      p('   4.8. Thông báo', { indent: true }),
      p('   4.9. Xe', { indent: true }),
      p('   4.10. Cài đặt hệ thống', { indent: true }),
      p('5. ỨNG DỤNG MOBILE – ADMIN'),
      p('6. CÂU HỎI THƯỜNG GẶP'),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 1: TỔNG QUAN
      ══════════════════════════════════════════ */
      h1('1. TỔNG QUAN HỆ THỐNG'),
      p('Hệ thống Quản lý Vận chuyển Đá Nam Thành là phần mềm nội bộ giúp công ty theo dõi và quản lý toàn bộ hoạt động vận chuyển, bao gồm:'),
      bullet('Ghi nhật trình chuyến xe của tài xế'),
      bullet('Quản lý quỹ tiền ứng và chi phí của từng tài xế'),
      bullet('Chấm công nhân viên văn phòng'),
      bullet('Duyệt các loại yêu cầu: nghỉ phép, tạm ứng, chi phí, mua hàng...'),
      bullet('Báo cáo lương, chuyến xe, và tài chính hàng tháng'),
      bullet('Gửi thông báo nội bộ đến toàn bộ nhân viên'),
      new Paragraph({ spacing: { after: 200 } }),
      h2('Các thành phần của hệ thống'),
      new Paragraph({
        children: [
          bold('• Web Admin: '),
          normal('Truy cập tại https://app-taixe-web.vercel.app — dành cho Quản lý, Kế toán, Điều phối'),
        ],
        spacing: { after: 100 },
      }),
      new Paragraph({
        children: [
          bold('• App Mobile (Android): '),
          normal('Cài file APK lên điện thoại Android — dành cho Tài xế và Nhân viên văn phòng'),
        ],
        spacing: { after: 100 },
      }),
      h2('Phân quyền người dùng'),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              new TableCell({ children: [new Paragraph({ children: [bold('Vai trò')], alignment: AlignmentType.CENTER })], shading: { type: ShadingType.SOLID, color: '163797' } }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Tên hiển thị', bold: true, color: 'FFFFFF', font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })], shading: { type: ShadingType.SOLID, color: '163797' } }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Phạm vi sử dụng', bold: true, color: 'FFFFFF', font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })], shading: { type: ShadingType.SOLID, color: '163797' } }),
            ],
          }),
          ...[ 
            ['driver', 'Tài xế', 'App Mobile – ghi chuyến, xem quỹ, gửi yêu cầu'],
            ['employee', 'Nhân viên', 'App Mobile – chấm công, gửi yêu cầu'],
            ['coordinator', 'Điều phối', 'Web Admin + App Admin – duyệt vận hành'],
            ['accountant', 'Kế toán', 'Web Admin + App Admin – duyệt tài chính'],
            ['manager', 'Quản lý', 'Web Admin + App Admin – toàn quyền'],
          ].map(([role, name, scope]) => new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: role, font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })] }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: name, bold: true, font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })] }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: scope, font: 'Times New Roman', size: 22 })] })] }),
            ],
          })),
        ],
      }),
      new Paragraph({ spacing: { after: 300 } }),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 2: ĐĂNG NHẬP
      ══════════════════════════════════════════ */
      h1('2. ĐĂNG NHẬP VÀ QUÊN MẬT KHẨU'),
      h2('2.1. Đăng nhập'),
      p('Hệ thống sử dụng số điện thoại và mật khẩu để đăng nhập (không dùng email).'),
      step(1, 'Mở ứng dụng Mobile hoặc truy cập Web Admin.'),
      step(2, 'Nhập số điện thoại (VD: 0901234567).'),
      step(3, 'Nhập mật khẩu.'),
      step(4, 'Nhấn nút "Đăng nhập".'),
      note('Nếu nhập sai mật khẩu nhiều lần, hãy dùng chức năng Quên mật khẩu.'),
      h2('2.2. Quên mật khẩu'),
      p('Chức năng này yêu cầu bạn đã có email được admin cài vào tài khoản.'),
      step(1, 'Nhấn "Quên mật khẩu" trên màn hình đăng nhập.'),
      step(2, 'Nhập địa chỉ email đã đăng ký với admin.'),
      step(3, 'Hệ thống gửi mã OTP 6 chữ số đến email — có hiệu lực 5 phút.'),
      step(4, 'Nhập mã OTP vào ứng dụng.'),
      step(5, 'Đặt mật khẩu mới (tối thiểu 6 ký tự).'),
      note('Nếu không nhận được email, kiểm tra thư mục Spam hoặc liên hệ admin để cập nhật email.'),
      divider(),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 3: APP MOBILE - TÀI XẾ
      ══════════════════════════════════════════ */
      h1('3. ỨNG DỤNG MOBILE – TÀI XẾ / NHÂN VIÊN'),
      p('Ứng dụng Mobile được cài trực tiếp lên điện thoại Android qua file APK, hoặc chạy trên iPhone qua Expo Go.'),

      h2('3.1. Màn hình trang chủ (Dashboard)'),
      p('Sau khi đăng nhập, màn hình trang chủ hiển thị tổng quan hoạt động trong ngày:'),
      bullet('Số chuyến hôm nay và tổng chuyến tháng'),
      bullet('Quỹ tiền còn lại (nếu âm sẽ hiển thị màu đỏ và cảnh báo "Âm quỹ")'),
      bullet('Biểu đồ cột số chuyến 7 ngày qua'),
      bullet('Các nút chức năng chính: Nhật trình xe, Quỹ, Tạm ứng, Khen thưởng, Kỷ luật, Đổi giờ, Nghỉ phép, Lịch sử, Hồ sơ'),
      note('Nhân viên văn phòng thấy thêm nút chấm công ngay trên trang chủ.'),

      h2('3.2. Nhật trình xe (Ghi chuyến xe)'),
      p('Tài xế ghi nhận từng chuyến xe trong ngày.'),
      h3('Thêm chuyến mới:'),
      step(1, 'Nhấn "Nhật trình xe" → nhấn nút "+" hoặc "Thêm chuyến".'),
      step(2, 'Chọn vật liệu (đá 1x2, đá 4x6, cát...).'),
      step(3, 'Nhập nơi lấy hàng và nơi đổ hàng.'),
      step(4, 'Nhập số tiền thu (nếu có) và số tiền chi phí phát sinh.'),
      step(5, 'Chụp ảnh biên nhận (tùy chọn).'),
      step(6, 'Nhấn "Lưu chuyến".'),
      p('Hệ thống tự động tính tăng ca nếu trong ngày có hơn 4 chuyến — từ chuyến thứ 5 trở đi được tính thêm phụ cấp tăng ca.'),
      note('Không thể thêm chuyến cho ngày trong tương lai.'),
      h3('Xem lịch sử chuyến:'),
      bullet('Nhấn "Nhật trình xe" để xem danh sách tất cả chuyến đã ghi.'),
      bullet('Lọc theo ngày, tháng để tìm chuyến cụ thể.'),
      bullet('Nhấn vào từng chuyến để xem chi tiết.'),

      h2('3.3. Quỹ cá nhân'),
      p('Tài xế theo dõi số tiền ứng được cấp và số tiền đã chi trong tháng.'),
      bullet('Tổng tiền ứng: số tiền admin đã nạp vào quỹ cho bạn.'),
      bullet('Đã chi: tổng chi phí đã được duyệt trong tháng.'),
      bullet('Còn lại: số tiền quỹ hiện tại (= Tổng ứng - Đã chi).'),
      note('Nếu quỹ âm, cần liên hệ admin để nạp thêm tiền trước khi gửi yêu cầu chi phí.'),

      h2('3.4. Chấm công (Nhân viên văn phòng)'),
      p('Nhân viên văn phòng chấm công vào/ra ca bằng cách chụp ảnh có watermark tự động.'),
      h3('Chấm vào ca:'),
      step(1, 'Nhấn nút "Chấm vào" trên trang chủ.'),
      step(2, 'Hệ thống yêu cầu quyền Camera và Vị trí.'),
      step(3, 'Chụp ảnh — ảnh tự động có watermark gồm: giờ, ngày, địa chỉ GPS, logo công ty.'),
      step(4, 'Xác nhận → hệ thống ghi nhận thời gian vào ca.'),
      h3('Chấm ra ca:'),
      bullet('Tương tự, nhấn "Chấm ra" và chụp ảnh.'),
      note('Hỗ trợ vào/ra nhiều lần trong ngày (ví dụ: ra ngoài giải quyết việc rồi quay lại).'),

      h2('3.5. Các loại yêu cầu'),
      p('Tài xế và nhân viên có thể gửi các loại yêu cầu sau để chờ admin duyệt:'),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Loại yêu cầu', bold: true, color: 'FFFFFF', font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })], shading: { type: ShadingType.SOLID, color: '163797' } }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Mô tả', bold: true, color: 'FFFFFF', font: 'Times New Roman', size: 22 })], alignment: AlignmentType.CENTER })], shading: { type: ShadingType.SOLID, color: '163797' } }),
            ],
          }),
          ...[
            ['Tạm ứng lương', 'Xin ứng trước một phần lương trong tháng'],
            ['Nghỉ phép', 'Đăng ký nghỉ phép có lương, nghỉ ốm, nghỉ việc riêng...'],
            ['Chi phí', 'Báo cáo chi phí phát sinh (xăng, sửa xe, ăn uống...)'],
            ['Mua hàng', 'Yêu cầu mua vật tư, thiết bị cho công việc'],
            ['Thêm chuyến', 'Yêu cầu ghi nhận thêm chuyến ngoài hệ thống'],
            ['Đổi giờ công', 'Điều chỉnh giờ vào/ra khi bị quên chấm công'],
          ].map(([type, desc]) => new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: type, bold: true, font: 'Times New Roman', size: 22 })] })] }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: desc, font: 'Times New Roman', size: 22 })] })] }),
            ],
          })),
        ],
      }),
      new Paragraph({ spacing: { after: 200 } }),
      h3('Cách gửi yêu cầu:'),
      step(1, 'Chọn loại yêu cầu trên trang chủ.'),
      step(2, 'Điền đầy đủ thông tin: ngày, số tiền, lý do, đính kèm ảnh (nếu có).'),
      step(3, 'Nhấn "Gửi yêu cầu".'),
      step(4, 'Chờ admin duyệt — bạn sẽ nhận thông báo khi được duyệt hoặc từ chối.'),
      h3('Xem lịch sử yêu cầu:'),
      bullet('Nhấn "Lịch sử" trên trang chủ để xem tất cả yêu cầu đã gửi.'),
      bullet('Trạng thái: Chờ duyệt (vàng) / Đã duyệt (xanh) / Từ chối (đỏ).'),
      bullet('Nhấn vào từng yêu cầu để xem chi tiết và lý do từ chối (nếu có).'),

      h2('3.6. Hồ sơ cá nhân'),
      bullet('Xem và cập nhật thông tin cá nhân: họ tên, email, ảnh đại diện.'),
      bullet('Đổi mật khẩu.'),
      bullet('Xem thông tin xe được gán.'),
      bullet('Xem bảng lương tháng (Payslip).'),
      bullet('Quản lý ngày phép: xem số ngày phép còn lại và lịch sử nghỉ phép.'),
      note('Số ngày phép tích lũy 1 ngày/tháng nếu không có nghỉ phép trong tháng đó.'),
      divider(),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 4: WEB ADMIN
      ══════════════════════════════════════════ */
      h1('4. WEB ADMIN – QUẢN LÝ / KẾ TOÁN / ĐIỀU PHỐI'),
      p('Truy cập tại: https://app-taixe-web.vercel.app'),
      p('Đăng nhập bằng tài khoản được cấp (Quản lý / Kế toán / Điều phối).'),

      h2('4.1. Dashboard tổng quan'),
      p('Trang chủ hiển thị các chỉ số hoạt động quan trọng:'),
      bullet('Chuyến hôm nay: tổng số chuyến xe trong ngày — nhấn để xem danh sách chi tiết.'),
      bullet('Tổng chuyến tháng: so sánh với tháng trước.'),
      bullet('Tài xế hoạt động: số tài xế đang làm việc.'),
      bullet('Chờ duyệt: số yêu cầu đang chờ duyệt — nhấn để vào trang Yêu cầu.'),
      bullet('Quỹ đã cấp tháng: tổng tiền ứng đã nạp cho tài xế — nhấn để xem chi tiết.'),
      bullet('Tài xế đã chi tháng: tổng chi phí tài xế báo cáo.'),
      p('Biểu đồ số chuyến và quỹ tài xế theo Tuần / Tháng / Năm — dùng nút điều hướng để xem các kỳ khác nhau.'),

      h2('4.2. Quản lý nhân sự'),
      h3('Tab "Nhân viên":'),
      bullet('Xem danh sách tất cả tài khoản nhân viên (không bao gồm tài xế).'),
      bullet('Thêm tài khoản mới: nhấn "+ Thêm tài khoản" → điền họ tên, SĐT, mật khẩu, vai trò, email.'),
      bullet('Sửa thông tin: nhấn biểu tượng bút chì.'),
      bullet('Vô hiệu hóa/Xóa tài khoản: nhấn biểu tượng thùng rác.'),
      h3('Tab "Tài xế":'),
      bullet('Xem danh sách tài xế với thông tin biển số xe, số chuyến tháng, tình trạng.'),
      bullet('Nhấn vào tài xế để xem chi tiết: CMND, bằng lái, tài khoản ngân hàng, lương cơ bản.'),
      note('Mã nhân viên (NT001, NT002...) được tự động sinh khi tạo tài khoản.'),

      h2('4.3. Chấm công'),
      p('Bảng chấm công nhân viên văn phòng theo tuần:'),
      bullet('Xem giờ vào/ra của từng nhân viên theo từng ngày.'),
      bullet('Điều hướng qua lại giữa các tuần bằng nút mũi tên.'),
      bullet('Nhấn vào ô chấm công để xem ảnh chấm công (kèm watermark giờ, địa chỉ).'),
      bullet('Ảnh chấm công được lưu trữ trên Cloudinary — không bị mất dù hệ thống restart.'),

      h2('4.4. Chuyến xe'),
      p('Quản lý toàn bộ nhật trình xe của các tài xế:'),
      bullet('Lọc theo Ngày / Tháng / Năm / Tài xế.'),
      bullet('STT đếm theo từng ngày: chuyến đầu tiên trong ngày = số 1, qua ngày mới reset.'),
      bullet('Nhấn biểu tượng mắt để xem chi tiết chuyến (tuyến đường, vật liệu, ảnh biên nhận).'),
      bullet('Xuất Excel: nhấn "Xuất Excel" để tải bảng chuyến xe về máy.'),
      note('Chuyến có tăng ca sẽ được đánh dấu màu cam với icon 🔥.'),

      h2('4.5. Yêu cầu'),
      p('Xem và duyệt tất cả yêu cầu từ tài xế và nhân viên:'),
      bullet('Lọc theo trạng thái: Chờ duyệt / Đã duyệt / Từ chối / Tất cả.'),
      bullet('Lọc theo loại yêu cầu.'),
      h3('Duyệt yêu cầu:'),
      step(1, 'Nhấn vào yêu cầu cần duyệt.'),
      step(2, 'Xem thông tin chi tiết.'),
      step(3, 'Nhấn "Duyệt" để chấp thuận hoặc "Từ chối" để từ chối (cần nhập lý do).'),
      p('Phân quyền duyệt:'),
      bullet('Điều phối: duyệt yêu cầu vận hành (nghỉ phép, đổi giờ, thêm chuyến).'),
      bullet('Kế toán: duyệt yêu cầu tài chính (tạm ứng, chi phí, mua hàng).'),
      bullet('Quản lý: duyệt tất cả loại yêu cầu.'),
      note('Khi duyệt yêu cầu Chi phí mà quỹ tài xế không đủ, hệ thống sẽ hiện cảnh báo và nút "Nạp tiền ngay" để chuyển thẳng sang trang quỹ.'),

      h2('4.6. Quỹ tài xế'),
      p('Quản lý tiền ứng và chi phí của từng tài xế theo tháng:'),
      h3('Nạp tiền vào quỹ:'),
      step(1, 'Chọn tài xế trong danh sách bên trái.'),
      step(2, 'Nhấn "+ Nạp quỹ".'),
      step(3, 'Chọn ngày, nhập số tiền và ghi chú.'),
      step(4, 'Nhấn "Nạp quỹ".'),
      h3('Xem chi tiết chi phí:'),
      bullet('Bảng bên phải hiển thị từng yêu cầu chi phí của tài xế đã được duyệt.'),
      bullet('Có thể Sửa số tiền hoặc Xóa yêu cầu chi phí (kể cả đã duyệt).'),
      bullet('Khi xóa yêu cầu đã duyệt, số dư quỹ tự động được cập nhật lại.'),
      bullet('Xuất Excel báo cáo quỹ theo tháng: nhấn "Xuất Excel".'),

      h2('4.7. Lương tài xế'),
      p('Xem bảng lương tổng hợp của tất cả tài xế theo tháng:'),
      bullet('Lương cơ bản, phụ cấp, tiền tăng ca, tổng lương.'),
      bullet('Nhấn vào từng tài xế để xem chi tiết nhật trình và lương theo ngày.'),
      bullet('Gửi thông báo lương tự động đến tài xế qua chức năng trong trang Thông báo.'),
      bullet('Xuất Excel bảng lương toàn bộ.'),

      h2('4.8. Thông báo'),
      p('Gửi thông báo nội bộ đến tài xế và nhân viên:'),
      h3('Soạn và gửi thông báo:'),
      step(1, 'Chọn người nhận: Tất cả mọi người / nhóm cụ thể / từng người.'),
      step(2, 'Chọn loại thông báo: Thông báo chung, Sinh nhật, Kỷ luật, Thông báo lương...'),
      step(3, 'Nhập tiêu đề.'),
      step(4, 'Soạn nội dung bằng trình soạn thảo văn bản phong phú: hỗ trợ in đậm, in nghiêng, tiêu đề, danh sách, chèn ảnh, link...'),
      step(5, 'Đính kèm file (PDF, Word, Excel, ảnh — tối đa 20MB) nếu cần.'),
      step(6, 'Nhấn "Gửi thông báo".'),
      p('Thông báo sẽ xuất hiện ngay trong ứng dụng mobile của người nhận kèm push notification.'),
      h3('Lịch sử gửi:'),
      bullet('Xem toàn bộ thông báo đã gửi ở cột bên phải.'),
      bullet('Có thể Gửi lại (sử dụng nội dung cũ), Sửa, hoặc Thu hồi thông báo.'),

      h2('4.9. Xe'),
      p('Quản lý danh sách xe của công ty:'),
      bullet('Thêm xe mới: biển số, hãng xe, năm sản xuất, tải trọng, trạng thái.'),
      bullet('Gán tài xế cho xe.'),
      bullet('Theo dõi ngày bảo hiểm và bảo dưỡng.'),
      note('Biển số xe hỗ trợ định dạng: 51C-12345, 50H-12345, 51LD-12345...'),

      h2('4.10. Cài đặt hệ thống'),
      h3('Thông tin công ty:'),
      bullet('Cập nhật tên công ty hiển thị trên ứng dụng.'),
      bullet('Upload logo công ty (sẽ hiển thị trên ứng dụng mobile và watermark ảnh chấm công).'),
      h3('Lương & Tăng ca:'),
      bullet('Cài đặt ngưỡng tăng ca: mặc định 4 chuyến/ngày — từ chuyến thứ 5 trở đi tính tăng ca.'),
      bullet('Cài đặt mức phụ cấp tăng ca: mặc định 100.000đ/chuyến.'),
      divider(),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 5: APP MOBILE ADMIN
      ══════════════════════════════════════════ */
      h1('5. ỨNG DỤNG MOBILE – ADMIN (Kế toán / Quản lý)'),
      p('Tài khoản Kế toán và Quản lý khi đăng nhập trên app Mobile sẽ vào giao diện Admin Mobile riêng biệt.'),
      bullet('Dashboard: xem tổng quan số liệu, điều hướng nhanh đến các chức năng.'),
      bullet('Tài xế: xem danh sách và thông tin từng tài xế.'),
      bullet('Yêu cầu: duyệt/từ chối yêu cầu với lý do chi tiết.'),
      bullet('Quỹ: nạp tiền quỹ cho tài xế, xem lịch sử chi phí.'),
      bullet('Thông báo: gửi thông báo nhanh đến nhân viên.'),
      note('Giao diện Admin Mobile được tối ưu cho việc duyệt nhanh khi không có máy tính.'),
      divider(),
      new Paragraph({ pageBreakBefore: true }),

      /* ══════════════════════════════════════════
         CHƯƠNG 6: CÂU HỎI THƯỜNG GẶP
      ══════════════════════════════════════════ */
      h1('6. CÂU HỎI THƯỜNG GẶP (FAQ)'),

      new Paragraph({ children: [bold('Q: Tôi quên mật khẩu, phải làm sao?')], spacing: { after: 80 } }),
      p('A: Nhấn "Quên mật khẩu" trên màn hình đăng nhập. Cần có email được admin cài vào tài khoản. Nếu chưa có email, liên hệ admin để được cập nhật.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: Tại sao quỹ của tôi bị âm?')], spacing: { after: 80 } }),
      p('A: Quỹ âm xảy ra khi tổng chi phí đã duyệt lớn hơn tổng tiền ứng được cấp. Liên hệ kế toán/điều phối để được nạp thêm tiền vào quỹ.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: Tôi ghi nhầm chuyến, sửa được không?')], spacing: { after: 80 } }),
      p('A: Liên hệ admin (Điều phối hoặc Quản lý) để được sửa hoặc xóa chuyến. Tài xế không tự sửa được chuyến đã lưu.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: Yêu cầu của tôi bị từ chối, tôi có thể gửi lại không?')], spacing: { after: 80 } }),
      p('A: Có thể gửi lại yêu cầu mới với thông tin được bổ sung/sửa chữa theo lý do từ chối.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: App không vào được, hiện "Có lỗi xảy ra"?')], spacing: { after: 80 } }),
      p('A: Thường do token đăng nhập hết hạn. Đăng xuất và đăng nhập lại là được.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: Ảnh chấm công/biên nhận bị mất sau khi restart?')], spacing: { after: 80 } }),
      p('A: Hệ thống đã được nâng cấp lưu ảnh trên Cloudinary — ảnh không bao giờ bị mất dù hệ thống restart hay cập nhật.'),
      new Paragraph({ spacing: { after: 160 } }),

      new Paragraph({ children: [bold('Q: Tôi cần hỗ trợ kỹ thuật, liên hệ ai?')], spacing: { after: 80 } }),
      p('A: Liên hệ bộ phận quản lý công ty. Hệ thống vận hành 24/7, các lỗi kỹ thuật sẽ được xử lý trong vòng 24 giờ làm việc.'),
      new Paragraph({ spacing: { after: 400 } }),

      divider(),
      new Paragraph({
        children: [new TextRun({
          text: '© 2026 Công ty TNHH Vận tải Nam Thành — Tài liệu nội bộ',
          size: 20, font: 'Times New Roman', italics: true, color: '888888',
        })],
        alignment: AlignmentType.CENTER,
        spacing: { before: 200 },
      }),
    ],
  }],
});

/* ── Export ── */
const outPath = path.join(__dirname, '..', 'Huong_Dan_Su_Dung_NamThanh.docx');
Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(outPath, buffer);
  console.log('✅ Đã tạo file:', outPath);
}).catch(err => {
  console.error('❌ Lỗi:', err.message);
});
