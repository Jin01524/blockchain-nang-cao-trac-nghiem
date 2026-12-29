# Hệ thống chia cửa sổ ôn luyện trắc nghiệm: Blockchain & Quản lý dự án

Ứng dụng web ôn luyện trắc nghiệm hai môn học với giao diện chia 2 cửa sổ độc lập:

- **Cửa sổ 1 — Blockchain nâng cao**: 80 câu hỏi gốc, mặc định chọn ngẫu nhiên 50 câu/lượt.
- **Cửa sổ 2 — Quản lý dự án (`PRM301`)**: 100 câu hỏi biên soạn từ bộ slide Phần I (PMBOK, WBS, PERT/CPM, EVM, Rủi ro, Chất lượng, Hợp đồng) & Phần II (Agile/Scrum), mặc định chọn ngẫu nhiên 50 câu/lượt.
- **Truy cập trực tuyến (GitHub Pages):** https://jin01524.github.io/blockchain-nang-cao-trac-nghiem/

## Tính năng chính

- **Chia cửa sổ song song** giữa hai môn học (có thể mở rộng từng cửa sổ hoặc chuyển đổi nhanh giữa hai bài làm dở trên thanh tiêu đề mà không mất tiến trình).
- Yêu cầu nhập **Họ và tên** (dùng chung cho cả hai cửa sổ).
- Mỗi lượt mặc định chọn **ngẫu nhiên 50 câu** từ ngân hàng đề (hỗ trợ thêm chế độ ôn toàn bộ 80/100 câu hoặc ôn các câu từng làm sai theo từng môn).
- **Không giới hạn thời gian** (đồng hồ đếm thời gian phục vụ thống kê).
- Cho phép **làm lại nhiều lần**, tự động lưu lịch sử làm bài theo từng môn học, bộ lọc môn/tên, phân tích theo nhóm kiến thức và lời giải chi tiết trên trình duyệt (`localStorage`), kèm xuất/nhập JSON sao lưu.
- Hỗ trợ giao diện Sáng/Tối và hiển thị đáp ứng trên cả máy tính lẫn điện thoại.

## Chạy cục bộ & Kiểm thử

```bash
npm start
```

Sau đó mở `http://localhost:8080`. Kiểm thử bằng:

```bash
npm test
```
