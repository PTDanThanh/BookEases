
"use client";

import StandardBooks from "@/components/v1/standard-books";
import OriginalWarehouse from "@/components/v1/original-warehouse";
import { useStudyVersion } from "@/lib/research/client-version";

export default function WarehousePage() {
  // [GIỮ] Lấy phiên bản giao diện từ hệ thống nghiên cứu
  const version = useStudyVersion();

  // [SỬA] Khi chưa được phân nhóm, mặc định hiển thị V2
  // Không tạo hoặc thay đổi assignment nghiên cứu.
  const effectiveVersion = version ?? "V2";

  // [GIỮ] Người tham gia được phân nhóm V1 sử dụng giao diện V1
  if (effectiveVersion === "V1") {
    return <StandardBooks />;
  }

  // [GIỮ] Người tham gia V2 hoặc người dùng thông thường sử dụng V2
  return <OriginalWarehouse />;
}
