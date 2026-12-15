import type {ExploreDetails} from "../lib/exploreDetails";
export const INITIAL_ECOSYSTEM = [
  { id: 'ec1', category: 'Dịch vụ Mộc Châu', featured: true, name: 'Thuê xe du lịch 4–16 chỗ đi các điểm Mộc Châu', priceText: 'Từ 600.000đ/buổi', description: 'Tài xế bản địa đưa đón tham quan Hang Táu, Đỉnh Mu Náu, Thác Nàng Tiên, Đồi chè Trái Tim, Cầu kính Bạch Long.' },
  { id: 'ec2', category: 'Dịch vụ Mộc Châu', featured: true, name: 'Thuê xe máy giao tận Homestay (Xe ga & Xe số)', priceText: '120.000đ – 150.000đ/ngày', description: 'Giao nhận tận cổng homestay trung tâm Mộc Châu, kèm 2 mũ bảo hiểm & áo mưa.' },
  { id: 'ec3', category: 'Dịch vụ Mộc Châu', featured: false, name: 'Thuê trang phục dân tộc, đồ chụp ảnh & set cắm trại', priceText: 'Từ 80.000đ/bộ', description: 'Váy Mông, phụ kiện chụp ảnh đồi chè – vườn mận và lều trại, bếp BBQ ngoài trời.' },
  { id: 'ec4', category: 'Homestay & Khách sạn', featured: true, name: 'Homestay Nhà Ta / Mộc Châu Hobbiton / Mama’s House', priceText: 'Từ 550.000đ/đêm', description: 'Hỗ trợ đặt phòng giá gốc tại các homestay trung tâm, xe QT Limousine đưa đón tận cổng miễn phí.' },
  { id: 'ec5', category: 'Homestay & Khách sạn', featured: false, name: 'Thảo Nguyên Resort & Mường Thanh Holiday Mộc Châu', priceText: 'Từ 1.150.000đ/đêm', description: 'Tiêu chuẩn 4 sao kèm ăn sáng buffet, phù hợp gia đình có trẻ nhỏ và đoàn công ty.' },
  { id: 'ec6', category: 'Combo trọn gói', featured: true, name: 'Combo 2N1Đ QT Limousine Khứ Hồi + Homestay Trung Tâm', priceText: 'Từ 950.000đ/người', description: 'Trọn gói vé xe Limousine 2 chiều + 1 đêm homestay trung tâm + tư vấn lịch trình & thuê xe máy.' },
  { id: 'ec7', category: 'Combo trọn gói', featured: false, name: 'Combo 3N2Đ Mộc Châu Chill + 1 bữa BBQ ngoài trời', priceText: 'Từ 1.550.000đ/người', description: 'Vé xe 2 chiều + 2 đêm homestay view đồi + set nướng BBQ tối se lạnh.' },
  { id: 'ec8', category: 'Nhà hàng đặc sản', featured: true, name: 'Đặt bàn Bê chao, Cá hồi Chiềng Đi & Mẹt lợn bản', priceText: 'Từ 180.000đ/người', description: 'Kết nối nhà hàng uy tín, niêm yết giá rõ ràng cho cặp đôi và đoàn đông.' },
  { id: 'ec9', category: 'Điểm check-in', featured: true, name: 'Vé Cầu Kính Bạch Long – Mộc Châu Island & Thác Dải Yếm', priceText: 'Hỗ trợ giữ vé nhanh', description: 'Tư vấn khung giờ đẹp ít nắng, ghép tuyến Rừng thông Bản Áng – Thác Dải Yếm – Cầu kính thuận đường.' },
];
export type ExploreItem=(typeof INITIAL_ECOSYSTEM)[number]&{imageUrl?:string;isDeleted?:boolean;isPublished?:boolean}&ExploreDetails;
