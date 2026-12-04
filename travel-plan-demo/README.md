# Travel Plan Mộc Châu — Demo độc lập

Ứng dụng demo độc lập, không dùng đăng nhập website chính và không ghi vào dữ liệu đặt xe/hội viên/quản trị.

## Chạy local
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Nguồn dữ liệu bản đồ
API serverless `/api/map/places` chỉ đọc dữ liệu công khai từ:
`https://xedimocchau.com/api/map/places`

Không có API ghi dữ liệu bản đồ trong demo. Liên kết mở bản đồ dùng website chính.

## Lưu trữ
Kế hoạch được tự động lưu ưu tiên trong IndexedDB, đồng thời có bản dự phòng localStorage trên origin demo. Khi IndexedDB không khả dụng, app dùng localStorage và hiển thị trạng thái đó. Có sao lưu/khôi phục JSON, xem trước trước khi nhập và hoàn tác lần nhập gần nhất. Dữ liệu vẫn nằm trên trình duyệt/thiết bị hiện tại, chưa đồng bộ qua tài khoản hoặc thiết bị khác. Demo không kết nối backend ghi dữ liệu và không ghi vào kho dữ liệu website chính.
