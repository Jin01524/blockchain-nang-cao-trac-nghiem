# Ôn luyện trắc nghiệm: Blockchain nâng cao & Quản lý dự án

Ứng dụng web ôn luyện trắc nghiệm cho 2 môn học, cho phép chọn từng môn để ôn độc lập trên cùng một giao diện gọn nhẹ:

- **Blockchain nâng cao:** 80 câu hỏi gốc, mặc định chọn ngẫu nhiên 50 câu/lượt.
- **Quản lý dự án (`PRM301`):** 100 câu hỏi biên soạn từ bộ slide Phần I (PMBOK, WBS, PERT/CPM, EVM, Rủi ro, Chất lượng, Hợp đồng) & Phần II (Agile/Scrum), mặc định chọn ngẫu nhiên 50 câu/lượt.
- **Truy cập trực tuyến (GitHub Pages):** https://jin01524.github.io/blockchain-nang-cao-trac-nghiem/

## Tính năng chính

- Chọn nhanh **1 trong 2 môn** (**Blockchain nâng cao** hoặc **Quản lý dự án**) qua thanh chọn môn hoặc trên tiêu đề; mỗi môn lưu riêng bản nháp bài làm dở và thống kê điểm.
- Yêu cầu nhập **Họ và tên** trước khi làm bài.
- Mỗi lượt mặc định chọn **ngẫu nhiên 50 câu** từ ngân hàng đề (hỗ trợ thêm chế độ ôn toàn bộ 80/100 câu hoặc ôn các câu từng làm sai theo từng môn).
- **Không giới hạn thời gian** (đồng hồ đếm thời gian phục vụ thống kê).
- Cho phép **làm lại nhiều lần**, tự động lưu lịch sử làm bài theo môn học, bộ lọc môn/tên, phân tích theo nhóm kiến thức và lời giải chi tiết trên trình duyệt (`localStorage`), kèm xuất/nhập JSON sao lưu.
- Hỗ trợ giao diện Sáng/Tối và hiển thị tốt trên cả máy tính lẫn điện thoại.

## Chạy cục bộ & Kiểm thử

```bash
npm start
```

Sau đó mở `http://localhost:8080`. Kiểm thử bằng:

```bash
npm test
```
