# Quy trình làm game "Điểm chạm"

Viết ngày 25/12/2026, sau khi chủ game nói chưa hài lòng với nhân vật và động tác.

## Trước giờ làm thế nào

1. Bạn báo lỗi, hoặc tôi tự thấy lỗi.
2. Tôi sửa thẳng vào mã động tác, mỗi lần một miếng vá. Đến nay đã hơn 500 miếng.
3. Tôi xem vài dải ảnh và vài con số tự chọn cho lần sửa đó.
4. Đưa lên web.
5. Bạn chơi, thấy lỗi khác, rồi quay lại bước 1.

## Vì sao lỗi cứ lọt ra

| Chỗ hỏng | Bằng chứng |
|---|---|
| Không có cổng chặn. Có hơn 800 script kiểm tra và vẽ hình rời rạc, nhưng không cái nào được quyền nói "chưa được lên web". | Bản lên web lúc 24/12 có 11 trên 13 cú bay người đánh hụt. |
| Không ai đo khớp xương. | Cổ tay cầm vợt gập quá mức người thật trong 129 trên 187 cú đánh, ngay từ dữ liệu gốc. Tôi chỉ phát hiện đêm 25/12. |
| Dữ liệu động tác không phải của trận đấu thật. | Phần ghi từ người thật là người đứng tập một chỗ (phông, trái tay, bước thấp). Còn lại do máy sinh ra hoặc ghép tay. |
| Cơ thể bị bẻ theo quả cầu. | Lúc chạm cầu, vợt bị xoay lệch 19 đến 29 độ so với cú đánh gốc (có lúc hơn 50 độ), dù cầu chỉ lệch 10 đến 16 cm. Sau khi đánh, cả cánh tay cầm vợt cũng không còn theo cú gốc. |
| Người chơi giả không chơi giống bạn. | Họ bấm đúng lúc và chạy gọn, nên không gặp các lỗi bạn gặp trong phút đầu. |
| Bản đưa lên web không giống bản đang sửa. | Lúc nén nhân vật cho web, công cụ nén dời gốc của cây vợt đi 26 cm. Trên web, vợt đi lệch cầu khoảng 15 cm, còn trên máy tôi thì không, nên tôi không thấy. Tìm ra tối 25/12. |
| Mã chồng mã. | Phần đặt chân là một khối mã mà mỗi dòng dài tới 2.000 ký tự. Sửa chỗ này dễ hỏng chỗ khác. |

## Từ nay: năm cửa, không qua thì không lên web

1. **Định nghĩa "xong" trước khi làm.** Mỗi tính năng có 3 đến 5 điều đo được, viết thành bài kiểm trước khi viết mã. Ví dụ bay người: ít nhất 90 % chạm cầu; không bay khi chỉ cần một bước; thân không xoắn quá 50 độ; đứng dậy trong 1,2 giây.
2. **Cửa dữ liệu.** Mỗi đoạn động tác phải qua bài đo khớp xương, bàn chân và tốc độ trước khi được vào game. Đoạn nào hỏng thì sửa hoặc bỏ.
3. **Cửa trận đấu.** Máy tự đánh nhiều phút với bốn kiểu người chơi: người quen tay, người vội tay, người luôn bấm trễ, và máy đấu máy. Mọi khớp của cả hai nhân vật và mọi luật chơi được kiểm ở từng khung hình. Bản mới không được kém bản đang chạy ở bất kỳ mục nào.
4. **Cửa mắt nhìn.** Máy tự vẽ to những khoảnh khắc tệ nhất, cùng một bộ ảnh cố định đặt cạnh người thật. Người chấm không phải người vừa sửa.
5. **Cửa sau khi lên web.** Chạy lại bài kiểm trên trang thật.

Hai luật đi kèm:

- **Lỗi bạn báo thì phải có bài kiểm bắt được nó trước, rồi mới sửa.** Như vậy lỗi đó không quay lại được nữa.
- **Giữ nguyên người thật.** Cú đánh ghi từ người thật được giữ nguyên, tay chỉ với thêm đúng phần còn thiếu và cả cánh tay cùng chia nhau phần đó, không khớp nào vượt giới hạn. Cầu bay đúng đường thật.
- **Quy tắc làm mượt không đè lên bản ghi.** Bản ghi vốn đã mượt; phần lớn cú giật là do chính các quy tắc đó gây ra.

## Chạy cổng

```
cd gate
bash gate.sh work/main.html --pages 2
```

Mất khoảng hai phút, không cần card đồ hoạ. Cổng đo 168 mục, so với giới hạn của người thật và so với bản đang chạy trên web. Kết quả có ba loại:

| Kết quả | Nghĩa là | Được lên web không |
|---|---|---|
| ĐẠT (`GO`) | Mọi mục đều trong giới hạn. | Được, sau khi chủ game đồng ý. |
| ĐẠT, CÒN NỢ (`GO WITH DEBTS`) | Không mục nào kém bản đang chạy. Những mục còn vượt giới hạn đều đã vượt từ trước, và được liệt kê ra. | Được, sau khi chủ game đồng ý. |
| KHÔNG ĐẠT (`NO GO`) | Có mục kém đi, hoặc có lỗi mới. | Không. |

**Cổng luôn chạy hai lần:** một lần trên bản đang sửa (`work/main.html`), một lần trên đúng bản sẽ lên web (`dist/index.html`). Mục nào hai bên lệch nhau nhiều là lỗi của khâu đóng gói, phải tìm ra trước khi lên web. Cổng cũng đo xem cây vợt trong bản nén có nằm đúng chỗ trong tay không.

Mỗi lần lên web, mốc so sánh được đo lại trên bản mới. Vì vậy nợ chỉ có thể giảm, không thể tăng.

## Động tác lấy từ đâu

Từ 25/12/2026, động tác được đo từ các clip trận đấu có sẵn trong `reference/clips`: máy đọc tư thế người trong clip, vạch sân cho biết máy quay ở đâu, rồi đoạn đó đi qua cửa dữ liệu. Chỉ chuyển động cơ thể được đưa vào game. Hình, tiếng, tên và khuôn mặt trong clip thì không bao giờ.
