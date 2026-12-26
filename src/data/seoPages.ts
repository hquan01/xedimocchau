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
  "slug": "xe-limousine-moc-chau-ha-noi",
  "name": "Xe Limousine Mộc Châu – Hà Nội",
  "title": "Xe Limousine Mộc Châu đi Hà Nội | Lịch xe & giá vé QT Limousine",
  "description": "Tra cứu xe Limousine từ Mộc Châu về Hà Nội theo ngày đi. Kiểm tra giá vé, giờ khởi hành, địa chỉ đón và điểm trả trước khi đặt chỗ.",
  "serviceType": "Vận chuyển hành khách từ Mộc Châu đến Hà Nội",
  "areaServed": [
    "Mộc Châu, Sơn La",
    "Hà Nội"
  ],
  "intro": "Kết thúc chuyến du lịch Mộc Châu, bạn có thể chọn chuyến Limousine về Hà Nội theo ngày và khung giờ phù hợp. Đặt chiều về riêng hoặc đặt khứ hồi cùng chiều đi.",
  "sections": [
    {
      "heading": "Chọn giờ về sau khi trả phòng",
      "paragraphs": [
        "Hãy tính thời gian trả phòng, ăn trưa và di chuyển từ homestay đến điểm đón. Nếu còn tham quan buổi sáng, chừa thời gian dự phòng và không chọn chuyến quá sát giờ rời điểm cuối.",
        "Bảng tra cứu bên dưới lấy giá cơ bản và khung giờ từ hệ thống đặt vé theo ngày bạn chọn. Giờ thực tế và phụ thu cần kiểm tra trong bước đặt vé."
      ]
    },
    {
      "heading": "Đón tại Mộc Châu, trả tại Hà Nội",
      "paragraphs": [
        "Cung cấp tên nơi lưu trú và địa chỉ hoặc ghim vị trí chính xác. Một số điểm ngoài tuyến có thể phải trung chuyển hoặc phát sinh phụ thu; nhà xe cần xác nhận trước chuyến.",
        "Tại Hà Nội, chọn điểm trả phù hợp với nơi ở, ga tàu hoặc hành trình tiếp theo. Nếu nối chuyến, nên dành thêm thời gian cho giao thông trên đường."
      ]
    },
    {
      "heading": "Đặt chiều về và kiểm tra vé",
      "paragraphs": [
        "Chọn Mộc Châu → Hà Nội, ngày đi và số chỗ. Kiểm tra số điện thoại, tổng tiền, khoản cọc, giờ đón và mã vé trước khi khởi hành.",
        "Nếu cần đổi giờ hoặc địa chỉ đón, liên hệ hotline 0971 050 324 kèm mã vé để nhà xe kiểm tra khả năng điều chỉnh."
      ]
    }
  ],
  "faqs": [
    {
      "question": "Có thể đặt riêng chiều Mộc Châu về Hà Nội không?",
      "answer": "Có, chọn chiều Mộc Châu – Hà Nội trong trang đặt vé."
    },
    {
      "question": "Giờ đón tại homestay có giống giờ khởi hành không?",
      "answer": "Không nhất thiết. Hãy xác nhận giờ đón và vị trí cụ thể với nhà xe trước chuyến."
    }
  ]
},
  {
    slug: "xe-limousine-ha-noi-moc-chau",
    name: "Xe Limousine Hà Nội – Mộc Châu",
    title: "Xe Limousine Hà Nội đi Mộc Châu | Giá vé, giờ chạy QT Limousine",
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
      { question: "Giá vé xe Limousine Hà Nội – Mộc Châu là bao nhiêu?", answer: "Chọn ngày đi trong bảng tra cứu giá vé và giờ chạy trên trang này để xem giá cơ bản theo dữ liệu đặt xe. Kiểm tra phụ thu, khuyến mại và tổng tiền trước khi xác nhận." },
      { question: "Nhà xe Limousine Mộc Châu đón và trả khách ở đâu?", answer: "Nhập điểm đón trả mong muốn trong form đặt vé. Nhà xe xác nhận khả năng phục vụ và phụ thu nếu có; không mặc định mọi địa chỉ đều được đón trả miễn phí." },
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

export const SEO_EXTRA_PAGES = [
{
  "path": "/moc-chau-hom-nay",
  "name": "Mộc Châu hôm nay",
  "title": "Mộc Châu hôm nay | Thời tiết, săn mây và chuẩn bị chuyến đi",
  "description": "Tra cứu dự báo Mộc Châu, Pa Phách, Mu Náu theo giờ Việt Nam; kiểm tra tình trạng mùa hoa và lựa chọn phương án tham quan trước khi đi.",
  "sections": [
    {
      "heading": "Thời tiết và điều kiện săn mây",
      "paragraphs": [
        "Dự báo là thông tin mô hình tại điểm tham chiếu, không phải ảnh quan sát tại chỗ. Xem thời điểm cập nhật, mốc dự báo, mây thấp, sương mù, mưa và gió trong phần thời tiết chi tiết trước khi lên núi."
      ]
    },
    {
      "heading": "Hôm nay hoa mận, hoa cải và mai anh đào thế nào?",
      "paragraphs": [
        "Chưa có báo cáo quan sát tại chỗ được xác minh trên trang này. Hỏi địa điểm về ảnh hoặc video có ngày chụp, thời điểm mở cửa và đường vào trước khi quyết định. Không dùng ảnh mùa trước để khẳng định hoa đang nở."
      ]
    },
    {
      "heading": "Chọn phương án đi phù hợp",
      "paragraphs": [
        "Nếu thời tiết xấu, ưu tiên những điểm dễ tiếp cận và hoạt động gần nơi nghỉ. Kiểm tra lịch xe, thời gian đón trả và điều kiện đường đi trước khi khởi hành."
      ]
    }
  ],
  "links": [
    "/cam-nang",
    "/dia-diem-du-lich",
    "/lap-lich-trinh-moc-chau",
    "/dich-vu/xe-limousine-ha-noi-moc-chau"
  ]
},
  {
    "path": "/gioi-thieu",
    "name": "Giới thiệu Xe Đi Mộc Châu – QT Limousine",
    "title": "Giới thiệu nhà xe QT Limousine | Xe Đi Mộc Châu",
    "description": "Thông tin về Xe Đi Mộc Châu, dịch vụ Hà Nội – Mộc Châu, hotline và cách liên hệ nhà xe.",
    "sections": [
      {
        "heading": "Dịch vụ nhà xe",
        "paragraphs": [
          "Xe Đi Mộc Châu cung cấp công cụ tra cứu và đặt xe Limousine, xe ghép, tiếp nhận yêu cầu báo giá bao xe riêng tuyến Hà Nội – Mộc Châu. Website còn có bản đồ và cẩm nang hỗ trợ khách lên lịch trình."
        ]
      },
      {
        "heading": "Liên hệ và kiểm tra thông tin",
        "paragraphs": [
          "Hotline/Zalo: 0971 050 324. Website chính thức: xedimocchau.com. Khách nên sử dụng mã vé để đối chiếu chuyến, giá, số tiền đã cọc và khoản còn lại; xác nhận điều kiện dịch vụ trước khi chuyển tiền."
        ]
      }
    ],
    "links": [
      "/dich-vu",
      "/huong-dan-dat-ve",
      "/ban-do-du-lich/"
    ]
  },
  {
    "path": "/huong-dan-dat-ve",
    "name": "Hướng dẫn đặt vé, đổi vé và thanh toán",
    "title": "Hướng dẫn đặt vé xe Mộc Châu | Đổi vé, tiền cọc & tra cứu",
    "description": "Hướng dẫn đặt chỗ, đối chiếu tiền cọc, tra cứu vé và gửi yêu cầu đổi vé QT Limousine.",
    "sections": [
      {
        "heading": "Đặt và kiểm tra vé",
        "paragraphs": [
          "Chọn dịch vụ, chiều tuyến, ngày đi, giờ khởi hành và số chỗ. Nhập điểm đón trả, số điện thoại và thông tin hành khách. Đọc lại tổng giá và phụ thu trước khi xác nhận."
        ]
      },
      {
        "heading": "Thanh toán và tiền cọc",
        "paragraphs": [
          "Chỉ chuyển tiền theo thông tin thanh toán được hệ thống hoặc nhà xe xác nhận. Giữ mã vé và chứng từ để đối chiếu; yêu cầu bao xe riêng cần được báo giá và xác nhận trước khi phát hành vé."
        ]
      },
      {
        "heading": "Đổi hoặc hủy vé",
        "paragraphs": [
          "Liên hệ hotline kèm mã vé, ngày giờ đã đặt và yêu cầu thay đổi. Điều kiện đổi, hủy, hoàn cọc và phí phát sinh tùy từng đơn và phải được nhà xe xác nhận. Trang này không tự đặt ra một mức hoàn cọc hoặc chính sách mới."
        ]
      }
    ],
    "links": [
      "/gioi-thieu",
      "/dich-vu/xe-limousine-ha-noi-moc-chau",
      "/dich-vu/bao-xe-rieng-ha-noi-moc-chau"
    ]
  },
  {
    "path": "/dia-diem-du-lich",
    "name": "Địa điểm du lịch Mộc Châu",
    "title": "Địa điểm du lịch Mộc Châu | Đồi chè, Nà Ka, Bản Áng, Bạch Long",
    "description": "Khám phá các điểm tham quan Mộc Châu, cách nhóm địa điểm và chuẩn bị lịch trình bằng bản đồ.",
    "sections": [
      {
        "heading": "Chọn địa điểm theo trải nghiệm",
        "paragraphs": [
          "Đồi chè phù hợp chụp ảnh ngoài trời; Nà Ka gắn với trải nghiệm vườn mận theo mùa; Bản Áng có không gian rừng thông và hồ; Bạch Long là điểm trải nghiệm cầu kính. Hãy kiểm tra thời tiết, giờ mở cửa và đường vào trước khi đi."
        ]
      },
      {
        "heading": "Sắp xếp lịch trình",
        "paragraphs": [
          "Ghim nơi lưu trú và các điểm muốn đến trên bản đồ, nhóm các điểm cùng hướng, chừa thời gian ăn uống và di chuyển. Không nên cố ghé quá nhiều điểm nếu đi cùng trẻ nhỏ."
        ]
      }
    ],
    "links": [
      "/dia-diem-du-lich/doi-che-trai-tim",
      "/dia-diem-du-lich/rung-thong-ban-ang",
      "/dia-diem-du-lich/thung-lung-man-na-ka",
      "/dia-diem-du-lich/cau-kinh-bach-long",
      "/ban-do-du-lich/"
    ],
    "source": "https://data.sonla.gov.vn/iframe/detail_data/du-lieu-khu-du-lich-diem-du-lich"
  },
  {
    "path": "/dia-diem-du-lich/doi-che-trai-tim",
    "name": "Đồi chè Trái Tim Mộc Châu",
    "title": "Đồi chè Trái Tim Mộc Châu | Kinh nghiệm tham quan",
    "description": "Gợi ý tham quan đồi chè Trái Tim, chuẩn bị chụp ảnh, kiểm tra đường vào và kết hợp lịch trình Mộc Châu.",
    "sections": [
      {
        "heading": "Tham quan và chụp ảnh",
        "paragraphs": [
          "Đồi chè Trái Tim là điểm cảnh quan gắn với vùng trồng chè Mộc Châu. Nên chọn lúc ánh sáng dịu và kiểm tra thời tiết, tránh giẫm lên luống chè hoặc đi vào khu sản xuất không được phép."
        ]
      },
      {
        "heading": "Chuẩn bị chuyến đi",
        "paragraphs": [
          "Xem vị trí trên bản đồ, xác nhận đường vào và nơi đỗ xe. Nếu muốn thuê trang phục hoặc sử dụng dịch vụ tại điểm đến, hỏi giá trực tiếp trước khi sử dụng."
        ]
      }
    ],
    "links": [
      "/dia-diem-du-lich",
      "/cam-nang/dia-diem-check-in-moc-chau",
      "/dich-vu/taxi-du-lich-moc-chau"
    ],
    "source": "https://thongtindoingoai.sonla.gov.vn/content-1057-sac-xanh-bat-tan-tren-cao-nguyen-moc-chau.html"
  },
  {
    "path": "/dia-diem-du-lich/rung-thong-ban-ang",
    "name": "Rừng thông Bản Áng Mộc Châu",
    "title": "Rừng thông Bản Áng Mộc Châu | Tham quan và lưu ý",
    "description": "Tìm hiểu rừng thông Bản Áng, cách lên kế hoạch tham quan hồ và rừng, lưu ý khi đi cùng gia đình.",
    "sections": [
      {
        "heading": "Không gian rừng thông và hồ",
        "paragraphs": [
          "Bản Áng là điểm du lịch tại phường Mộc Sơn với rừng thông bao quanh hồ. Du khách có thể dành thời gian đi bộ, ngắm cảnh và tìm hiểu các hoạt động do khu du lịch cung cấp."
        ]
      },
      {
        "heading": "Đi cùng gia đình",
        "paragraphs": [
          "Mang giày dễ đi, trông trẻ khi gần mặt nước và kiểm tra dịch vụ đang hoạt động trước khi đến. Hỏi đơn vị quản lý về vé, giờ mở cửa và quy định dã ngoại; không mặc định các hoạt động đều có sẵn."
        ]
      }
    ],
    "links": [
      "/dia-diem-du-lich",
      "/luu-tru",
      "/ban-do-du-lich/"
    ],
    "source": "https://data.sonla.gov.vn/iframe/detail_data/du-lieu-khu-du-lich-diem-du-lich"
  },
  {
    "path": "/dia-diem-du-lich/thung-lung-man-na-ka",
    "name": "Thung lũng mận Nà Ka Mộc Châu",
    "title": "Thung lũng mận Nà Ka | Mùa hoa, hái mận và đường đi",
    "description": "Kinh nghiệm đi Nà Ka Mộc Châu: kiểm tra mùa hoa, mùa quả, đường vào vườn và dịch vụ trước chuyến.",
    "sections": [
      {
        "heading": "Trải nghiệm vườn mận theo mùa",
        "paragraphs": [
          "Nà Ka là điểm du lịch nông nghiệp và trải nghiệm hái quả. Thời điểm hoa nở, quả chín thay đổi theo thời tiết từng năm; cần hỏi chủ vườn về tình trạng thực tế, vé và quy định hái quả."
        ]
      },
      {
        "heading": "Kiểm tra đường vào vườn",
        "paragraphs": [
          "Đường vào các vườn có thể hẹp hoặc trơn sau mưa. Kiểm tra vị trí, khả năng tiếp cận của xe và nơi đỗ trước khi khởi hành. Chọn giày có độ bám và không tự ý vào vườn."
        ]
      }
    ],
    "links": [
      "/dia-diem-du-lich",
      "/cam-nang/mua-hoa-man-moc-chau",
      "/dich-vu/taxi-du-lich-moc-chau"
    ],
    "source": "https://data.sonla.gov.vn/detail_data/du-lieu-khu-du-lich-diem-du-lich?page=4&page=5"
  },
  {
    "path": "/dia-diem-du-lich/cau-kinh-bach-long",
    "name": "Cầu kính Bạch Long Mộc Châu",
    "title": "Cầu kính Bạch Long Mộc Châu Island | Lưu ý tham quan",
    "description": "Thông tin tham quan cầu kính Bạch Long, chuẩn bị trước chuyến và kiểm tra giá vé, giờ mở cửa tại Mộc Châu Island.",
    "sections": [
      {
        "heading": "Trải nghiệm cầu kính",
        "paragraphs": [
          "Cầu kính Bạch Long thuộc khu du lịch Mộc Châu Island. Cổng dữ liệu Sơn La ghi nhận tổng chiều dài 632 m. Người sợ độ cao nên cân nhắc trước khi chọn trải nghiệm."
        ]
      },
      {
        "heading": "Kiểm tra trước khi mua vé",
        "paragraphs": [
          "Hỏi đơn vị quản lý về giá vé, khung giờ, quy định an toàn và tình trạng hoạt động theo thời tiết. Tuân thủ hướng dẫn tại chỗ, không vượt khu vực hạn chế."
        ]
      }
    ],
    "links": [
      "/dia-diem-du-lich",
      "/ban-do-du-lich/",
      "/dich-vu/bao-xe-rieng-ha-noi-moc-chau"
    ],
    "source": "https://data.sonla.gov.vn/detail_data/du-lieu-khu-du-lich-diem-du-lich?page=4&page=5"
  },
  {
    "path": "/luu-tru",
    "name": "Lưu trú tại Mộc Châu",
    "title": "Homestay và khách sạn Mộc Châu | Cách chọn nơi lưu trú",
    "description": "Cách chọn homestay, khách sạn Mộc Châu theo vị trí, lịch trình, ngân sách và điều kiện đặt phòng.",
    "sections": [
      {
        "heading": "Chọn khu vực theo lịch trình",
        "paragraphs": [
          "Đánh dấu các điểm muốn tham quan trên bản đồ và chọn nơi nghỉ phù hợp với cung đường. Kiểm tra đường vào, chỗ đỗ xe, tiện nghi, số người và khoảng cách tới điểm đón trả."
        ]
      },
      {
        "heading": "Kiểm tra trước khi đặt cọc",
        "paragraphs": [
          "Liên hệ trực tiếp nơi lưu trú để xác nhận còn phòng, giá, hình ảnh phòng thực tế, điều kiện đổi hủy và thông tin thanh toán. Website không xác nhận tồn phòng hay giá thay cho cơ sở lưu trú."
        ]
      }
    ],
    "links": [
      "/cam-nang/chon-homestay-moc-chau-theo-vi-tri",
      "/dia-diem-du-lich",
      "/ban-do-du-lich/"
    ]
  },
  {
    "path": "/an-uong",
    "name": "Ăn uống tại Mộc Châu",
    "title": "Ăn gì ở Mộc Châu? | Đặc sản và kinh nghiệm chọn quán",
    "description": "Gợi ý chọn món đặc sản Mộc Châu, kiểm tra thực đơn, giá và vị trí quán ăn phù hợp với lịch trình.",
    "sections": [
      {
        "heading": "Món ăn địa phương",
        "paragraphs": [
          "Có thể tìm hiểu bê chao, cá suối, các món từ rau địa phương và sản phẩm sữa. Chọn món phù hợp khẩu vị, dị ứng và nhu cầu của trẻ nhỏ hoặc người lớn tuổi."
        ]
      },
      {
        "heading": "Sắp xếp bữa ăn theo cung đường",
        "paragraphs": [
          "Xem vị trí quán trên bản đồ và gọi xác nhận giờ mở cửa, giá món, chỗ ngồi nếu đi đông người. Không mặc định giá, khuyến mại hay khả năng đặt bàn; hỏi trực tiếp cơ sở."
        ]
      }
    ],
    "links": [
      "/cam-nang/an-gi-o-moc-chau-dac-san",
      "/cam-nang/an-uong-o-moc-chau-cho-gia-dinh",
      "/ban-do-du-lich/"
    ]
  },
{
  "path": "/lap-lich-trinh-moc-chau",
  "name": "Lập lịch trình du lịch Mộc Châu – Travel Plan",
  "title": "Lập lịch trình du lịch Mộc Châu | Travel Plan QT Limousine",
  "description": "Tự lập lịch trình Mộc Châu, chọn điểm tham quan, chuẩn bị hành lý và kết nối bản đồ, dịch vụ xe với Travel Plan.",
  "sections": [
    {
      "heading": "Lên kế hoạch theo ngày",
      "paragraphs": [
        "Mở Travel Plan để sắp xếp các điểm muốn ghé theo từng ngày. Chọn thời gian đi và về, nơi lưu trú, điểm đón trả và thời gian dự phòng. Dùng bản đồ để kiểm tra vị trí trước khi chốt thứ tự."
      ]
    },
    {
      "heading": "Bốn khu vực hỗ trợ chuyến đi",
      "paragraphs": [
        "Hôm nay giúp theo dõi kế hoạch trong ngày; Lịch trình để sắp xếp chuyến đi; Nội dung để lưu thông tin cần thiết; Chuẩn bị để theo dõi các việc cần làm. Kế hoạch được lưu trên thiết bị; nên xuất bản sao nếu cần chuyển thiết bị."
      ]
    },
    {
      "heading": "Chọn phương tiện và lịch phù hợp",
      "paragraphs": [
        "Nếu đi từ Hà Nội, kiểm tra lịch xe theo ngày và điểm đón trả trước khi đặt. Gia đình hoặc nhóm đông có thể yêu cầu báo giá xe riêng. Các gợi ý lịch trình bên dưới không phải tour đã đặt hay lịch xe được xác nhận."
      ]
    }
  ],
  "links": [
    "/lich-trinh-moc-chau-2-ngay-1-dem",
    "/lich-trinh-moc-chau-3-ngay-2-dem",
    "/ban-do-du-lich/",
    "/dich-vu/xe-limousine-ha-noi-moc-chau",
    "/dich-vu/bao-xe-rieng-ha-noi-moc-chau"
  ]
},
{
  "path": "/lich-trinh-moc-chau-2-ngay-1-dem",
  "name": "Lịch trình Mộc Châu 2 ngày 1 đêm",
  "title": "Lịch trình Mộc Châu 2 ngày 1 đêm tự túc | Gợi ý di chuyển",
  "description": "Gợi ý lịch trình Mộc Châu 2 ngày 1 đêm từ Hà Nội, chọn điểm tham quan, lưu trú và kiểm tra chuyến xe.",
  "sections": [
    {
      "heading": "Ngày 1: Di chuyển và khám phá nhẹ nhàng",
      "paragraphs": [
        "Chọn chuyến đi phù hợp và xác nhận điểm đón. Sau khi tới Mộc Châu, gửi hành lý hoặc nhận phòng theo quy định nơi lưu trú. Chọn một cụm điểm gần nhau, chẳng hạn khu vực đồi chè hoặc rừng thông Bản Áng, tùy thời gian đến và thời tiết. Buổi tối dành thời gian ăn uống và nghỉ ngơi."
      ]
    },
    {
      "heading": "Ngày 2: Tham quan và trở về",
      "paragraphs": [
        "Chọn một điểm chính phù hợp sở thích, chẳng hạn thung lũng mận Nà Ka nếu điều kiện mùa vụ phù hợp. Kiểm tra đường vào, giờ hoạt động và thời gian quay lại điểm đón. Chừa thời gian ăn trưa, trả phòng và di chuyển trước chuyến về."
      ]
    },
    {
      "heading": "Chuẩn bị chi phí và phương tiện",
      "paragraphs": [
        "Dự trù vé xe hai chiều, phương tiện tại điểm đến, phòng nghỉ, ăn uống, vé tham quan và khoản dự phòng. Kiểm tra giá thực tế theo ngày; không mặc định tất cả điểm đều mở hoặc có hoa trái."
      ]
    }
  ],
  "links": [
    "/lap-lich-trinh-moc-chau",
    "/lich-trinh-moc-chau-3-ngay-2-dem",
    "/ban-do-du-lich/",
    "/dich-vu/xe-limousine-ha-noi-moc-chau",
    "/luu-tru",
    "/dia-diem-du-lich"
  ]
},
{
  "path": "/lich-trinh-moc-chau-3-ngay-2-dem",
  "name": "Lịch trình Mộc Châu 3 ngày 2 đêm",
  "title": "Lịch trình Mộc Châu 3 ngày 2 đêm | Du lịch tự túc",
  "description": "Gợi ý du lịch Mộc Châu 3 ngày 2 đêm với thời gian linh hoạt, bản đồ, điểm tham quan và lựa chọn xe.",
  "sections": [
    {
      "heading": "Ngày 1: Đến Mộc Châu và nghỉ ngơi",
      "paragraphs": [
        "Tra cứu chuyến xe, xác nhận giờ và điểm đón. Sau khi tới nơi, sắp xếp hành lý và chọn một điểm tham quan gần chỗ nghỉ. Dành buổi tối để ăn uống và chuẩn bị cho ngày tiếp theo."
      ]
    },
    {
      "heading": "Ngày 2: Dành trọn ngày khám phá",
      "paragraphs": [
        "Chọn một hoặc hai cụm địa điểm theo bản đồ, ví dụ đồi chè, thung lũng mận hoặc khu vực Mộc Châu Island. Không cố ghé tất cả nếu đường xa hoặc trời mưa. Kiểm tra vé, giờ mở cửa và điều kiện tiếp cận từng điểm."
      ]
    },
    {
      "heading": "Ngày 3: Mua đặc sản và về Hà Nội",
      "paragraphs": [
        "Sắp xếp hoạt động nhẹ gần nơi nghỉ, trả phòng đúng giờ, kiểm tra hành lý và dành đủ thời gian đến điểm đón. Nếu đi cùng trẻ nhỏ hoặc người cao tuổi, ưu tiên thời gian nghỉ và giảm số điểm ghé."
      ]
    },
    {
      "heading": "Tùy chỉnh lịch theo nhu cầu",
      "paragraphs": [
        "Dùng Travel Plan để ghi chú các lựa chọn thay thế khi thời tiết thay đổi. Tách chi phí xe, lưu trú, ăn uống và vé tham quan; xác nhận giá và khả năng phục vụ trực tiếp trước khi thanh toán."
      ]
    }
  ],
  "links": [
    "/lap-lich-trinh-moc-chau",
    "/lich-trinh-moc-chau-2-ngay-1-dem",
    "/ban-do-du-lich/",
    "/dich-vu/xe-limousine-ha-noi-moc-chau",
    "/dich-vu/bao-xe-rieng-ha-noi-moc-chau",
    "/an-uong"
  ]
}
];
