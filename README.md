# Birdie Rally

Cầu lông 3D nhìn từ sau lưng vận động viên, chạy trong trình duyệt: chuột và bàn phím trên máy tính, hai ngón cái trên điện thoại. Cách chơi: [HUONG_DAN.md](HUONG_DAN.md). Chơi với máy (1v1, hoặc 2v2 cùng một đồng đội máy), hoặc hai người chơi với nhau qua mạng bằng một đường link.

![Xem trước](xem_truoc.jpg)

## Chạy trên máy
Cần Node.js 20 trở lên.

```bash
npm install
npm run dev      # mở http://localhost:5173
npm run build    # tạo bản tĩnh trong dist/
```

## Đưa lên Vercel
Trên vercel.com chọn **Add New → Project**, chọn kho GitHub này rồi bấm **Deploy**. Mọi thiết lập đã nằm trong `vercel.json`. Từ đó mỗi lần đẩy lên nhánh `main`, Vercel tự dựng lại.

## Chơi hai người qua mạng
Hai trình duyệt tìm nhau qua một dịch vụ nhỏ trên Cloudflare (`line/`: mỗi phòng một Durable Object), rồi nối thẳng với nhau bằng WebRTC. Mạng nào chặn nối thẳng thì đi vòng qua TURN của Cloudflare. Các máy chủ tin nhắn công cộng (MQTT) đứng dự phòng. Nội dung đi qua các máy chủ này được mã hóa bằng khóa sinh ra từ mã phòng. Mã ở `src/net.js` (đường nối), `src/room.js` (phòng), `src/pvp.js` (trận đấu).

## Trong kho có gì
| Thư mục | Nội dung |
|---|---|
| `src/` | Mã trò chơi: điều khiển, cú vung, va chạm, đường cầu, đối thủ, âm thanh, sân |
| `assets/` | Mô hình, động tác, ảnh bề mặt |
| `work/` | Công cụ đo và dựng trên máy của người làm (có đường dẫn riêng, không cần để chạy game) |
| `build.mjs` | Dựng bản tĩnh |

Đồ họa dùng [three.js](https://threejs.org) (giấy phép MIT). Ảnh bề mặt nhà thi đấu lấy từ Poly Haven (CC0). Âm thanh được tổng hợp bằng mã trong `src/audio.js` và `src/cheer.js`. Người trong nhà thi đấu: hai vận động viên dựng trên thân người của [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, xem `assets/LICENSE_rocketbox.md`), quần áo, tóc và tất do dự án tự dựng; khán giả nữ dùng thân người trong bộ Universal Base Characters của Quaternius (CC0). Chữ trên áo: Be Vietnam Pro (SIL OFL). Chữ trên màn hình: Archivo (SIL OFL, `assets/fonts/`). Dáng người của bốn cầu thủ được nắn theo mẫu cơ thể của [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0).

Động tác lấy từ người thật và từ mô hình sinh chuyển động:
- Các cú phông, trái tay, bước dài xuống cầu thấp, thế chờ và bước nhỏ: bộ dữ liệu [MultiSenseBadminton](https://doi.org/10.6084/m9.figshare.c.6725706) (CC0).
- Chạy, trượt ngang, dừng, đi lại giữa hai loạt cầu, cử chỉ, và phần chân của một số cú đánh ngang, chặn: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- Hai bộ dữ liệu trên không có đủ mọi cú, nên có phần được dựng thêm trên nền tư thế ghi thật: tay vợt của các cú thuận tay ngang người và cú thấp gần lưới, bước đổi chân khi đánh trên đầu, và pha bật nhảy đập.
- Nhiều cú đánh, bước chạy và các pha bay người cứu cầu: chuyển động cơ thể đo từ video bằng NVIDIA GEM-X. Kho này không chứa hình, tiếng hay tên nào từ các video đó.
- Hai kiểu giao cầu, vài cử chỉ và cách đứng dậy sau khi bay người: NVIDIA Kimodo.
