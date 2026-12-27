# Hệ thống quản lý phân bổ tài nguyên (Reallocation)

## 1. Mục tiêu
Quản lý phân bổ và **phân bổ lại** tài nguyên (nhân sự, ngân sách, kho, thiết bị) theo ưu tiên, tránh thiếu hụt và cho phép ưu tiên cao hơn lấy tài nguyên từ ưu tiên thấp hơn khi cần.

## 2. Thực thể chính
- **Resource**: `id, type, quantity, status (available/allocated/in-use/released), preemptible, owner, version`.
- **Request**: `id, requester, type, quantity, priority (critical/high/normal/low), status, createdAt`.
- **Allocation**: `id, requestId, resourceId, quantity, priority, allocatedAt, releasedAt`.
- **Pool**: `type -> availableQuantity`.

## 3. Trạng thái (State Machine)
- Request: `pending -> approved -> allocated -> in_use -> released` hoặc `rejected/cancelled`.
- Resource: `available -> allocated -> in_use -> released -> available`.

## 4. Luồng chính
1. **Intake**: tạo Resource/Request; validate số lượng > 0.
2. **Match**: duyệt Request pending theo priority desc, createdAt asc; phân bổ từ Pool nếu đủ.
3. **Reallocation**: nếu thiếu, thu hồi từ Allocation có priority thấp hơn (preemptible = true) cho đến đủ hoặc hết.
4. **Release**: khi hoàn thành, trả tài nguyên về Pool và kích hoạt lại Match cho hàng đợi.
5. **Audit**: ghi log mọi thay đổi (ai, khi nào, bao nhiêu).

## 5. Thuật toán phân bổ lại
```
allocate(request R):
  available = pool[R.type]
  if available >= R.qty:
      create Allocation(R, available part); pool -= R.qty; return allocated
  deficit = R.qty - available
  candidates = allocations of type R.type with priority < R.priority and preemptible=true
            sorted by priority asc, then allocatedAt asc (cũ nhất trước)
  for c in candidates:
      take = min(c.remaining, deficit)
      release(c, take); deficit -= take
      if deficit == 0: break
  if deficit > 0:
      partial = R.qty - deficit
      if partial > 0: allocate partial; R.status = pending (phần còn lại)
      else: R.status = pending (xếp hàng)
  else: allocate full
```

## 6. Quy tắc
- Không cho phép tồn kho âm (transaction atomic).
- Preemption chỉ khi priority cao hơn và `preemptible = true`.
- Mỗi Allocation lưu priority để so sánh.
- Reallocation không làm mất dữ liệu: giải phóng từng phần, giữ Allocation gốc.

## 7. Đồng thời (Concurrency)
- Khóa lạc quan (optimistic lock) trên `Resource.version`.
- Transaction bao bọc: Match + Reallocation + Release.
- Hàng đợi pending được xử lý lại sau mỗi Release.

## 8. API gợi ý
- `POST /resources`, `POST /requests`
- `POST /requests/{id}/approve`
- `POST /allocations/{id}/release`
- `GET /pool/{type}`
- `GET /requests?status=pending`

## 9. Trường hợp biên
- Request trùng loại, cùng priority: FIFO theo createdAt.
- Tài nguyên không preemptible: không bị thu hồi, chỉ chờ.
- Partial allocation: Request chuyển `partially_allocated`, phần còn lại pending.
- Hủy Request: giải phóng Allocation liên quan.

## 10. Kiểm thử
- Phân bổ đủ từ pool.
- Reallocation thành công khi priority cao hơn.
- Không preempt tài nguyên non-preemptible.
- Không tồn kho âm khi concurrent.
- Release kích hoạt lại hàng đợi.
