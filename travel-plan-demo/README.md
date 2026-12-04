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
Kế hoạch được lưu trong localStorage của origin demo. Tệp JSON sao lưu/khôi phục nằm trên thiết bị do người dùng tải lên/tải xuống. Không đồng bộ qua tài khoản và không ghi vào kho dữ liệu website chính.
