
"use client";

import {
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";

import { X } from "lucide-react";

// ============================================================
// TYPES
// ============================================================

// [GIỮ] Giữ nguyên props để tương thích dashboard.tsx.
type Props = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

// ============================================================
// MAIN COMPONENT
// ============================================================

export function AttemptDetailModal({
  open,
  onClose,
  children,
}: Props) {
  // [GIỮ] Sử dụng native HTML dialog.
  const dialogRef = useRef<HTMLDialogElement>(null);

  // [MỚI] Giữ callback mới nhất để tránh effect
  // phải đóng/mở lại dialog khi onClose thay đổi.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // ========================================================
  // SYNC OPEN STATE
  // ========================================================

  // [SỬA] Đồng bộ prop open với trạng thái dialog.
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // ========================================================
  // HANDLE NATIVE CLOSE
  // ========================================================

  // [MỚI] Đồng bộ khi dialog đóng bằng Escape
  // hoặc bằng cơ chế đóng của trình duyệt.
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    function handleClose() {
      onCloseRef.current();
    }

    dialog.addEventListener("close", handleClose);

    return () => {
      dialog.removeEventListener(
        "close",
        handleClose
      );
    };
  }, []);

  // ========================================================
  // CLOSE ACTIONS
  // ========================================================

  // [GIỮ] Nút X yêu cầu Dashboard đóng modal.
  function handleCloseButton() {
    onClose();
  }

  // [SỬA] Chỉ đóng khi nhấp đúng vùng backdrop.
  // Không đóng khi nhấp vào phần nội dung bên trong.
  function handleBackdropClick(
    event: MouseEvent<HTMLDialogElement>
  ) {
    const dialog = dialogRef.current;

    if (!dialog) return;

    // Khi click nằm ngoài khung nội dung của dialog,
    // target thường chính là phần tử dialog.
    if (event.target !== dialog) return;

    const rect = dialog.getBoundingClientRect();

    const clickedOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedOutside) {
      onClose();
    }
  }

  // ========================================================
  // RENDER
  // ========================================================

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="attempt-detail-modal-title"
      onClick={handleBackdropClick}
      className="
                fixed
                inset-0
                m-auto
                w-[calc(100%-1.5rem)]
                max-w-5xl
                max-h-[90dvh]
                overflow-hidden
                rounded-2xl
                border
                border-slate-200
                bg-white
                p-0
                text-slate-900
                shadow-2xl
                backdrop:bg-slate-950/60
                backdrop:backdrop-blur-[2px]
            "
    >
      {/* ================================================= */}
      {/* MODAL LAYOUT */}
      {/* ================================================= */}

      <div className="flex max-h-[90dvh] min-h-0 flex-col">
        {/* ============================================= */}
        {/* MODAL HEADER */}
        {/* ============================================= */}

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="attempt-detail-modal-title"
              className="text-base font-bold text-slate-900 sm:text-lg"
            >
              Attempt Details
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Information on tasks, events, errors,
              support, and SUS results.
            </p>
          </div>

          {/* [GIỮ] Nút đóng modal */}
          <button
            type="button"
            onClick={handleCloseButton}
            aria-label="Đóng chi tiết lượt thực hiện"
            title="Đóng"
            className="
                            inline-flex
                            h-9
                            w-9
                            shrink-0
                            items-center
                            justify-center
                            rounded-xl
                            border
                            border-slate-200
                            bg-white
                            text-slate-500
                            transition
                            hover:border-slate-300
                            hover:bg-slate-100
                            hover:text-slate-900
                            focus-visible:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-slate-400
                        "
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* ============================================= */}
        {/* MODAL BODY */}
        {/* ============================================= */}

        {/* [SỬA] Sửa lỗi class Tailwind:
                    overflow-y-autobg-slate-50
                    thành overflow-y-auto bg-slate-50.
                */}

        <div
          className="
                        min-h-0
                        flex-1
                        overflow-x-hidden
                        overflow-y-auto
                        bg-slate-50
                        px-3
                        py-4
                        sm:px-6
                        sm:py-5
                    "
        >
          {children}
        </div>

        {/* ============================================= */}
        {/* MODAL FOOTER */}
        {/* ============================================= */}

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <p className="text-xs text-slate-500">
            Press Esc to close
          </p>

          <button
            type="button"
            onClick={handleCloseButton}
            className="
                            inline-flex
                            h-9
                            items-center
                            justify-center
                            rounded-xl
                            border
                            border-slate-300
                            bg-white
                            px-4
                            text-sm
                            font-semibold
                            text-slate-700
                            transition
                            hover:bg-slate-50
                            focus-visible:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-slate-400
                        "
          >
            Close
          </button>
        </footer>
      </div>
    </dialog>
  );
}
