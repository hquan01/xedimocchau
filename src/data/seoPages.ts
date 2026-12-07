export interface SeoPageSection {
  heading: string;
  paragraphs: string[];
}
export interface SeoPageFaq {
  question: string;
  answer: string;
}
export interface SeoServicePage {
  slug: string;
  name: string;
  title: string;
  description: string;
  serviceType: string;
  areaServed: string[];
  intro: string;
  sections: SeoPageSection[];
  faqs: SeoPageFaq[];
}

/**
 * Canonical public landing pages for services that are actually offered or
 * can be requested through the website. Do not add city/keyword doorway pages.
 */
export const SEO_SERVICE_PAGES: SeoServicePage[] = [
  {
    slug: "xe-limousine-ha-noi-moc-chau",
    name: "Xe Limousine Hà Nội – Mộc Châu",
    title: "Xe Limousine Hà Nội – Mộc Châu | QT Limousine",
    description: "Tra cứu chuyến Limousine Hà Nội – Mộc Châu, chọn ngày đi, giờ khởi hành và điểm đón trả. Đặt vé trực tuyến, kiểm tra thông tin trước khi xác nhận.",
    serviceType: "Vận chuyển hành khách bằng xe Limousine",
    areaServed: ["Hà Nội", "Mộc Châu, Sơn La"],
    intro: "Tìm chuyến Limousine từ Hà Nội đi Mộc Châu và chiều ngược lại trên Xe Đi Mộc Châu. Khách có thể tra cứu lịch theo ngày, kiểm tra giờ khởi hành, nhập thông tin hành khách và xem lại điểm đón trả trước khi xác nhận đặt vé.",
    sections: [
      {
        heading: "Tra cứu chuyến Limousine theo ngày đi",
        paragraphs: [
          "Lịch xe và chỗ còn nhận khách có thể thay đổi theo ngày. Hãy chọn đúng chiều Hà Nội – Mộc Châu hoặc Mộc Châu – Hà Nội, ngày khởi hành và giờ phù hợp rồi kiểm tra thông tin chuyến đang hiển thị.",
          "Nếu chuyến đi có nhiều người, hãy nhập đúng số chỗ cần đặt. Vé điện tử thể hiện số chỗ Limousine đã đặt để khách dễ đối chiếu, không cần tự suy đoán mã ghế."
        ]
      },
      {
        heading: "Kiểm tra điểm đón, điểm trả và thông tin hành khách",
        paragraphs: [
          "Điểm đón và điểm trả ảnh hưởng trực tiếp đến kế hoạch di chuyển. Trước khi gửi đặt vé, hãy kiểm tra tên địa điểm, số điện thoại liên hệ và ghi chú đón trả nếu có.",
          "Với điểm đón hoặc trả ngoài khu vực thông thường, hãy xem khoản phụ thu được thông báo (nếu có) hoặc liên hệ nhà xe để xác nhận trước khi thanh toán."
        ]
      },
      {
        heading: "Đối chiếu tiền vé, tiền cọc và vé điện tử",
        paragraphs: [
          "Sau khi đặt, hãy đối chiếu ngày đi, giờ chạy, số chỗ, tổng tiền, tiền đã cọc và số tiền còn lại trên phiếu vé. Chỉ sử dụng thông tin thanh toán được hiển thị trong quy trình đặt vé hoặc được nhà xe xác nhận.",
          "Nếu cần thay đổi thông tin, hãy liên hệ QT Limousine sớm và giữ lại mã vé để nhân viên tra cứu đúng đơn."
        ]
      }
    ],
    faqs: [
      { question: "Làm thế nào để xem giờ xe Hà Nội – Mộc Châu?", answer: "Chọn chiều tuyến và ngày khởi hành trên trang đặt vé. Các chuyến và khung giờ có thể đặt sẽ hiển thị theo dữ liệu hiện có của ngày đó." },
      { question: "Có thể đặt nhiều chỗ Limousine trong một đơn không?", answer: "Có. Hãy nhập đúng số chỗ cần đặt và kiểm tra số chỗ được ghi trên vé điện tử trước khi thanh toán." },
      { question: "Nếu cần đổi điểm đón hoặc giờ đi thì làm thế nào?", answer: "Dùng mã vé để liên hệ QT Limousine, cung cấp thông tin cần thay đổi và chờ nhà xe xác nhận khả năng điều chỉnh." }
    ]
  },
  {
    slug: "xe-ghep-ha-noi-moc-chau",
    name: "Xe ghép Hà Nội – Mộc Châu",
    title: "Xe Ghép Hà Nội – Mộc Châu | Tra Cứu Chuyến & Đặt Chỗ",
    description: "Tìm chuyến xe ghép Hà Nội – Mộc Châu theo ngày đi, giờ khởi hành và điểm đón trả. Kiểm tra số chỗ, chi phí và thông tin trước khi đặt.",
    serviceType: "Vận chuyển hành khách theo hình thức xe ghép",
    areaServed: ["Hà Nội", "Mộc Châu, Sơn La"],
    intro: "Xe ghép Hà Nội – Mộc Châu phù hợp với khách đi một mình, cặp đôi hoặc nhóm nhỏ muốn đặt số chỗ theo nhu cầu. Lịch chạy và khả năng nhận khách cần được kiểm tra theo ngày đi thực tế.",
    sections: [
      {
        heading: "Khi nào nên chọn xe ghép?",
        paragraphs: [
          "Xe ghép là phương án đáng cân nhắc khi số người ít và bạn linh hoạt về giờ đi, điểm đón trả. Nếu đi cùng trẻ nhỏ, người cao tuổi hoặc mang nhiều hành lý, hãy trao đổi trước để nhà xe kiểm tra khả năng sắp xếp.",
          "Hãy so sánh tổng chi phí và thời gian di chuyển đến điểm đón, điểm trả; không chỉ so sánh giá vé cơ bản."
        ]
      },
      {
        heading: "Cách tìm và gửi yêu cầu đặt chỗ",
        paragraphs: [
          "Chọn chiều đi, ngày khởi hành, giờ mong muốn và số chỗ cần đặt. Nhập chính xác họ tên, số điện thoại cùng điểm đón trả để nhà xe có thể liên hệ khi cần làm rõ thông tin.",
          "Chỉ xem đơn là hoàn tất khi website hiển thị trạng thái xác nhận hoặc nhà xe đã xác nhận với bạn. Nếu chưa thấy chuyến phù hợp, hãy liên hệ để hỏi thêm lựa chọn."
        ]
      },
      {
        heading: "Thông tin cần xác nhận trước chuyến đi",
        paragraphs: [
          "Trước khi khởi hành, hãy xác nhận lại giờ đón, vị trí đón chính xác, hành lý, số chỗ và số điện thoại tài xế hoặc điều hành được nhà xe cung cấp.",
          "Nếu lịch trình thay đổi, hãy báo sớm và dùng mã vé hoặc số điện thoại đặt chỗ để nhân viên tra cứu."
        ]
      }
    ],
    faqs: [
      { question: "Xe ghép có lịch chạy cố định mỗi ngày không?", answer: "Lịch và số chỗ nhận khách có thể thay đổi. Hãy tra cứu theo ngày đi trên website hoặc liên hệ để kiểm tra chuyến cụ thể." },
      { question: "Tôi có thể yêu cầu điểm đón trả riêng không?", answer: "Bạn có thể nhập điểm đón trả mong muốn. Nhà xe sẽ kiểm tra tuyến thực tế và thông báo khả năng phục vụ hoặc phụ phí nếu có." }
    ]
  },
  {
    slug: "bao-xe-rieng-ha-noi-moc-chau",
    name: "Bao xe riêng Hà Nội – Mộc Châu",
    title: "Bao Xe Riêng Hà Nội – Mộc Châu | Báo Giá Theo Lịch Trình",
    description: "Yêu cầu bao xe riêng Hà Nội – Mộc Châu theo điểm đón trả và lịch trình của bạn. Nhận báo giá, xác nhận phương án trước khi phát hành vé.",
    serviceType: "Thuê xe riêng có lái theo lịch trình yêu cầu",
    areaServed: ["Hà Nội", "Mộc Châu, Sơn La"],
    intro: "Dịch vụ bao xe riêng phù hợp với gia đình, nhóm bạn hoặc đoàn muốn chủ động điểm đón, điểm trả và lịch trình. Khách gửi yêu cầu trên website; QT Limousine kiểm tra thông tin và phản hồi báo giá trước khi khách quyết định.",
    sections: [
      {
        heading: "Chủ động điểm đón, điểm trả và lộ trình",
        paragraphs: [
          "Khi gửi yêu cầu, hãy ghi rõ địa chỉ đón, địa chỉ trả, ngày đi, giờ dự kiến, số hành khách, hành lý và các điểm muốn dừng trên đường. Thông tin càng cụ thể thì việc kiểm tra phương án xe và báo giá càng chính xác.",
          "Nếu cần đi nhiều điểm hoặc có lịch trình riêng tại Mộc Châu, hãy mô tả thứ tự các điểm, thời gian dự kiến chờ và thời điểm kết thúc chuyến."
        ]
      },
      {
        heading: "Quy trình báo giá và xác nhận",
        paragraphs: [
          "Sau khi nhận yêu cầu, nhà xe xem xét lịch trình và gửi mức giá phù hợp. Khách kiểm tra nội dung báo giá rồi chọn đồng ý hoặc từ chối; không nên coi yêu cầu đã gửi là một chuyến xe được xác nhận.",
          "Khi khách đồng ý, nhà xe thực hiện bước xác nhận và phát hành vé theo quy trình. Hãy kiểm tra lại mã vé, lịch trình, loại xe, tổng tiền và khoản cọc được ghi nhận."
        ]
      },
      {
        heading: "Những khoản cần làm rõ trước khi chốt xe",
        paragraphs: [
          "Hãy hỏi rõ giá đã bao gồm thời gian chờ, phí cầu đường, bến bãi, phụ phí đón trả ngoài tuyến hoặc chi phí phát sinh theo lịch trình hay chưa.",
          "Nếu có thay đổi số khách, điểm dừng hoặc thời gian sử dụng xe sau khi nhận báo giá, hãy yêu cầu nhà xe xác nhận lại chi phí bằng tin nhắn hoặc trên đơn đặt."
        ]
      }
    ],
    faqs: [
      { question: "Bao xe riêng có giá cố định trên website không?", answer: "Giá được báo theo thông tin hành trình, điểm đón trả và yêu cầu cụ thể; hãy chờ nhà xe gửi báo giá cho đơn của bạn." },
      { question: "Gửi yêu cầu bao xe xong đã có xe chưa?", answer: "Chưa. Yêu cầu cần được nhà xe báo giá, khách đồng ý và nhà xe xác nhận phát hành vé." },
      { question: "Có thể yêu cầu lịch trình nhiều điểm tại Mộc Châu không?", answer: "Bạn có thể gửi lộ trình mong muốn. Nhà xe sẽ kiểm tra khả năng phục vụ và báo giá theo hành trình." }
    ]
  },
  {
    slug: "thue-xe-may-moc-chau",
    name: "Thuê xe máy tại Mộc Châu",
    title: "Thuê Xe Máy Mộc Châu | Gửi Yêu Cầu Nhận Xe",
    description: "Gửi yêu cầu thuê xe máy tại Mộc Châu, chọn loại xe, số lượng, thời gian và điểm nhận xe. Chờ xác nhận tình trạng xe và điều kiện thuê.",
    serviceType: "Tiếp nhận yêu cầu thuê xe máy du lịch",
    areaServed: ["Mộc Châu, Sơn La"],
    intro: "Thuê xe máy giúp bạn chủ động khám phá các điểm đến quanh Mộc Châu. Xe Đi Mộc Châu tiếp nhận yêu cầu theo loại xe, số lượng, thời gian thuê và điểm giao nhận; tình trạng xe cần được xác nhận trước khi chốt.",
    sections: [
      {
        heading: "Chọn loại xe và thời gian thuê",
        paragraphs: [
          "Khi gửi yêu cầu, hãy chọn loại xe phù hợp với kinh nghiệm lái và địa hình dự kiến, nhập số lượng xe cùng thời gian bắt đầu và kết thúc thuê.",
          "Nếu đi theo nhóm, hãy thống nhất số người, số xe và hành lý trước để tránh thiếu phương tiện khi đến nơi."
        ]
      },
      {
        heading: "Điểm nhận xe và kiểm tra trước khi đi",
        paragraphs: [
          "Ghi rõ nơi muốn nhận hoặc giao xe. Trước khi nhận, kiểm tra phanh, lốp, đèn, còi, gương, giấy tờ xe và mũ bảo hiểm; chụp lại tình trạng xe nếu phát hiện vết xước hoặc hư hỏng.",
          "Hỏi rõ giá thuê, tiền cọc, nhiên liệu, thời gian trả xe, giấy tờ cần chuẩn bị và cách liên hệ khi xe gặp sự cố."
        ]
      },
      {
        heading: "Lưu ý khi tự lái ở vùng đồi núi",
        paragraphs: [
          "Chọn cung đường phù hợp với kỹ năng lái, kiểm tra dự báo thời tiết và tránh di chuyển khi sương mù dày, mưa lớn hoặc tầm nhìn hạn chế.",
          "Đội mũ bảo hiểm đúng cách, không chở quá số người quy định và không lái xe sau khi sử dụng rượu bia."
        ]
      }
    ],
    faqs: [
      { question: "Gửi yêu cầu thuê xe máy có đồng nghĩa đã giữ được xe không?", answer: "Không. Hãy chờ nhân viên xác nhận loại xe, số lượng, thời gian và điều kiện thuê." },
      { question: "Tôi có thể yêu cầu giao xe đến nơi lưu trú không?", answer: "Bạn có thể ghi điểm giao nhận mong muốn trong yêu cầu; khả năng phục vụ cần được nhân viên xác nhận." }
    ]
  },
  {
    slug: "taxi-du-lich-moc-chau",
    name: "Taxi và xe du lịch tại Mộc Châu",
    title: "Taxi & Xe Du Lịch Mộc Châu | Yêu Cầu Xe Có Lái",
    description: "Gửi yêu cầu taxi hoặc xe du lịch có lái tại Mộc Châu cho gia đình và nhóm khách. Nêu số người, điểm đón trả và lịch trình để được tư vấn.",
    serviceType: "Tiếp nhận yêu cầu xe du lịch có lái",
    areaServed: ["Mộc Châu, Sơn La"],
    intro: "Nếu đi cùng gia đình, nhóm bạn hoặc muốn tham quan nhiều điểm trong ngày, xe du lịch có lái giúp bạn giảm việc tự tìm đường và sắp xếp phương tiện. Hãy gửi lịch trình cụ thể để nhà xe kiểm tra phương án phù hợp.",
    sections: [
      {
        heading: "Chuẩn bị thông tin trước khi yêu cầu xe",
        paragraphs: [
          "Ghi rõ ngày sử dụng xe, giờ bắt đầu, số hành khách, hành lý, điểm đón, điểm trả và danh sách địa điểm muốn ghé. Nếu có trẻ nhỏ hoặc người cần hỗ trợ lên xuống xe, hãy ghi chú từ đầu.",
          "Với lịch trình nhiều điểm, hãy sắp xếp thứ tự các điểm theo khu vực và dự kiến thời gian ở mỗi nơi để nhà xe dễ kiểm tra."
        ]
      },
      {
        heading: "Xác nhận loại xe và chi phí",
        paragraphs: [
          "Hãy yêu cầu làm rõ loại xe, số chỗ, thời gian sử dụng, quãng đường, thời gian chờ và những khoản đã bao gồm trong báo giá.",
          "Không nên tự mặc định giá cho cả ngày hoặc cho nhiều điểm dừng. Chỉ chốt lịch khi hai bên đã thống nhất tổng chi phí và điều kiện phục vụ."
        ]
      },
      {
        heading: "Lên lịch trình phù hợp với điều kiện thực tế",
        paragraphs: [
          "Đường vào một số điểm tham quan có thể hẹp, dốc hoặc thay đổi theo thời tiết. Hãy kiểm tra khả năng tiếp cận của phương tiện và chừa thời gian dự phòng giữa các điểm.",
          "Nếu kế hoạch thay đổi trong ngày, hãy trao đổi với tài xế hoặc điều hành trước khi chuyển sang điểm tiếp theo."
        ]
      }
    ],
    faqs: [
      { question: "Tôi có thể thuê xe đi nhiều điểm trong một ngày không?", answer: "Bạn có thể gửi danh sách điểm muốn đến và thời gian dự kiến; nhà xe sẽ kiểm tra lịch trình và báo giá phù hợp." },
      { question: "Giá xe du lịch được tính như thế nào?", answer: "Chi phí phụ thuộc vào loại xe, thời gian sử dụng, quãng đường và lịch trình cụ thể. Hãy yêu cầu báo giá trước khi xác nhận." }
    ]
  }
];
