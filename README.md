# Điểm chạm

Cầu lông 3D nhìn từ sau lưng vận động viên, chạy trong trình duyệt bằng chuột và bàn phím. Cách chơi: [HUONG_DAN.md](HUONG_DAN.md).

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

## Trong kho có gì
| Thư mục | Nội dung |
|---|---|
| `src/` | Mã trò chơi: điều khiển, cú vung, va chạm, đường cầu, đối thủ, âm thanh, sân |
| `assets/` | Mô hình, động tác, ảnh bề mặt |
| `work/` | Công cụ đo và dựng trên máy của người làm (có đường dẫn riêng, không cần để chạy game) |
| `build.mjs` | Dựng bản tĩnh |

Đồ họa dùng [three.js](https://threejs.org) (giấy phép MIT). Ảnh bề mặt nhà thi đấu lấy từ Poly Haven (CC0). Âm thanh được tổng hợp bằng mã trong `src/audio.js`.
