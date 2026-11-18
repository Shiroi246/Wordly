# Practice: kiểm tra và đề xuất thử nghiệm

## Đã kiểm tra và sửa

- Reading: `bench:safety:strict`, `bench:target:strict`, `test:questions`, `test:provenance` qua trong working tree hiện tại. Ghi chú audit cũ về strict còn đỏ không phản ánh kết quả chạy này. Không suy từ đó rằng mọi câu đều được phân nghĩa đúng; giải thích AI vẫn chưa tích hợp.
- Day 0 và hình thái từ: `test:practice-day0`, `test:practice-surface` qua.
- Trình duyệt preview 3001: Dictionary → lưu một nghĩa `affordable` → My Words → Practice → tự giải thích → tự đối chiếu → điền `affordable` → hoàn thành. Không có ngưỡng số lượng từ. Đây là main Practice, không phải Day 0 của Reading.
- Sửa nhãn truy cập textarea Explain bằng `aria-labelledby`. Không đổi cách chấm hay lịch học. Preview dùng cho kiểm tra luồng là bản trước sửa nhãn; nhãn mới đã kiểm tra mã/type/lint, chưa kiểm tra lại trên build mới.
- Thêm `node scripts/practice-session-check.mjs`: 20 kịch bản hoàn tất với 1/2/5/6/13 nghĩa, có/không ví dụ, trả lời đúng hoặc luôn xem đáp án; kiểm tra đủ các sense cùng headword, giới hạn lặp sai, không sửa item đầu vào, ID trùng và không ghi kết quả khi chỉ mở câu hỏi. Đây không phải kiểm thử UI thao tác thoát.
- TypeScript, eslint cho hai file thay đổi và diff whitespace đều qua.

## Bằng chứng bên ngoài

[Nakata & Elgort, contextual vocabulary learning](https://journals.sagepub.com/doi/full/10.1177/0267658320927764): trong thí nghiệm học từ qua câu, giãn cách hỗ trợ nhớ nghĩa và ghép nghĩa–hình thức, nhưng không cho lợi thế tương ứng ở phép đo semantic priming. Cần kiểm tra nhớ lại sau khoảng nghỉ, không coi trả lời đúng ngay là đã hiểu sâu. Nghiên cứu không xác định lịch tối ưu riêng cho Wordly.

[AERO, spacing and retrieval practice](https://www.edresearch.edu.au/guides-resources/practice-guides/spacing-and-retrieval-practice-guide-full-publication): hướng dẫn dùng nhớ lại và giãn cách, kèm phản hồi. Đề xuất áp dụng: cho thử trả lời trước, sau đó giải thích ngắn đúng nghĩa; quay lại sau một thời gian. Không cần tăng số lần lặp ngay trong cùng buổi chỉ để tạo cảm giác học nhiều.

[Duolingo, Improving the streak](https://blog.duolingo.com/improving-the-streak/): báo cáo A/B test giảm yêu cầu duy trì streak, với retention ngày 14 tăng 3,3% tương đối; đồng thời ít người đạt mục tiêu hằng ngày hơn. Đây là số liệu tự công bố của sản phẩm khác, không bảo đảm Wordly có hiệu quả tương tự. Bài học để thử là giảm rào cản hoàn thành buổi học, chưa phải căn cứ sao chép streak/điểm/bảng xếp hạng.

## Đề xuất để người dùng xét — chưa triển khai

| Ưu tiên | Thử thay đổi gì | Liên hệ hiện trạng | Cách đánh giá |
| --- | --- | --- | --- |
| 1 | Buổi ngắn 3–5 nghĩa, vẫn học được với 1 nghĩa; kết thúc có lựa chọn học tiếp | Main Practice chia nhóm 5 nhưng vẫn đi qua toàn bộ kho; nhóm 5 không phải giới hạn buổi | Hoàn thành, thời gian, chỗ bỏ dở, tự nguyện học tiếp |
| 2 | Quay lại kiểm tra cùng nghĩa sau khoảng nghỉ bằng luồng review hiện có; phản hồi ngắn với ví dụ | Phù hợp retrieval/spacing; chưa cần scheduler nâng cao | Nhớ lại sau 2 ngày, lỗi lặp; tách mở app khỏi học đúng |
| 3 | Thử thủ công ngữ cảnh mới cho vài exact sense có nội dung đã kiểm chứng | Giúp dùng từ ngoài câu cũ | Hiểu cùng nghĩa trong câu mới, câu hỏi công bằng, muốn học tiếp |

3–5 nghĩa và hai ngày là giả thuyết/khả năng sẵn có, không phải thông số tối ưu đã được chứng minh. Không tự bật New Context Completion hay Sentence Use đại trà, không đổi Day 0/Day 2 trong đợt sửa này.

Thử nhỏ trước: người học dùng luồng hiện tại và buổi ngắn theo thứ tự hoán đổi, với nội dung tương đương; ghi chỗ bỏ dở và hỏi lý do. Lần quay lại kiểm tra đúng nghĩa trong câu mới đã rà soát. Đo riêng trải nghiệm, quay lại và hiểu từ; mẫu nhỏ giúp phát hiện vấn đề, chưa chứng minh retention tăng. Chưa thêm analytics hay thu thập dữ liệu người dùng.

Ưu tiên đề xuất 1, có thể kiểm chứng thủ công trước khi sửa hàng đợi. Đa dạng bài chỉ hữu ích khi câu hỏi vẫn công bằng và giữ đúng nghĩa đã lưu.
