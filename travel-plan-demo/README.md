# Travel Plan Mộc Châu — Demo V2 Premium + chức năng mới nhất

Bản demo độc lập để kiểm thử mobile trước khi tích hợp vào `xedimocchau.com`.

## Nguyên tắc
- Giao diện kế thừa Demo V2 Premium: Pastel Travel Diary + Modern iOS, khung điện thoại, thanh điều hướng dưới, bottom sheet và safe-area.
- Chỉ có 4 tab khách sử dụng: **Hôm nay · Lịch trình · Nội dung · Chuẩn bị**. Không có tab Giao tiếp.
- Không tạo bản đồ hoặc dữ liệu điểm đến mới. Đọc dữ liệu công khai từ API bản đồ đang dùng trên website chính.
- Không ghi vào dữ liệu vé xe, hội viên, thanh toán, bản đồ quản trị hoặc CMS production.
- Không tự bịa giá vé, giờ mở cửa, mùa hoa, tình trạng điểm đến hay lịch sự kiện. Trường nào website chưa công bố sẽ hiển thị là chưa có dữ liệu.

## Chạy local
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Nguồn dữ liệu website
- Điểm đến: `https://xedimocchau.com/api/map/places`
- Cẩm nang: `https://xedimocchau.com/api/map/content?kind=articles`
- Trang bản đồ: `https://xedimocchau.com/#map`
- API demo chỉ đọc, lọc đúng quy tắc công khai `active`, `partner`, `start`, `end` như phần quản trị bản đồ hiện tại.
- Các thay đổi do quản trị viên cập nhật trên website chính sẽ được demo đọc lại qua API; demo không có API ghi ngược.

## Thời tiết
- Lấy dự báo từ Open-Meteo qua API proxy của demo.
- Tọa độ các vùng Trung tâm Mộc Châu, Nông trường Mộc Châu và Vân Hồ dùng theo cấu hình thời tiết của website.
- Hiển thị rõ đây là dự báo mô hình, không phải số đo tại trạm và không bảo đảm chính xác tuyệt đối.
- Nếu không lấy được dữ liệu, app báo không có dữ liệu thay vì điền số liệu giả.

## Lưu trữ
- **IndexedDB là nơi lưu chính**, chờ khôi phục xong mới mở giao diện.
- `localStorage` là bản dự phòng tương thích khóa `xedimocchau_travel_plan_demo_v1`.
- Tự động lưu sau các thay đổi; có trạng thái lưu trữ trong tab Chuẩn bị.
- Có xuất JSON, khôi phục bản sao lưu có xem trước/xác nhận/hoàn tác, và nạp riêng lịch trình JSON có xem trước/thay toàn bộ/thêm vào/hoàn tác.
- Điểm bản đồ và bài viết đã tải được cache trong IndexedDB để có thể xem bản gần nhất khi mất mạng.
- Dữ liệu kế hoạch cá nhân trong demo vẫn nằm trên trình duyệt/thiết bị hiện tại; chưa đồng bộ tài khoản hoặc nhiều thiết bị. Khi tích hợp chính thức, cần kho máy chủ riêng cho Travel Plan, tách biệt dữ liệu vé xe/hội viên/quản trị.

## PWA
- Có `manifest.json`, icon, Service Worker cache giao diện cơ bản.
- API thời tiết, bản đồ và bài viết cần kết nối mạng; nếu offline, app dùng dữ liệu map/cẩm nang đã cache trong IndexedDB nếu đã từng tải.

## Giới hạn của bản demo
- Chưa kết nối đăng nhập hội viên hoặc đồng bộ máy chủ.
- Chưa thay đổi website production.
- Khoảng cách/thời gian lái xe không được tự ước lượng. Nút Chỉ đường mở Google Maps để xem tuyến và thời gian theo điều kiện thực tế.