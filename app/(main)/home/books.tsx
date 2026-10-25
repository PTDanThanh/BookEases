"use client";

import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

const excerpts = [
  {
    id: 1,
    content:
      "Bất cứ ai một khi đã gây nhân ắt sẽ có quả nhưng khi nào nhân trổ quả thì còn tùy thuộc vào lực chiêu cảm, hành vi tiếp theo và công đức của mỗi người. Chính vì vậy, số phận con người không bao giờ cố định mà luôn luôn thay đổi tùy theo tâm thức và sự thức tỉnh của người đó.",
    bookTitle: "Muôn kiếp nhân sinh",
    author: "Nguyên Phong",
    bookSlug: "/books/muon-kiep-nhan-sinh",
  },
  {
    id: 2,
    content:
      "Không phải cứ mặc sức làm điều độc ác, hại người, lợi mình, rồi sau đó vì sợ trừng phạt của luật nhân quả nên vội vàng bỏ tiền bỏ của ra làm những việc công đức nặng tính hình thức là có thể xóa đi nghiệp ác hay báo ứng được. Nếu không có sự xuất phát từ suy nghĩ, hành động thiện tâm thì không một ai trên đời có thể thay đổi được nghiệp quả.",
    bookTitle: "Muôn kiếp nhân sinh",
    author: "Nguyên Phong",
    bookSlug: "/books/muon-kiep-nhan-sinh",
  },
  {
    id: 3,
    content:
      "Nếu chúng ta muốn có những người bạn thực sự thì hãy nghĩ làm việc gì đó cho họ, dành cho họ thời gian, sức lực và sự quan tâm không vụ lợi.",
    bookTitle: "Đắc nhân tâm",
    author: "Dale Carnegie",
    bookSlug: "/books/duc-nhan-tam",
  },
  {
    id: 4,
    content:
      "Trong các cuộc tranh biện không ai thắng hết. Vì nếu bạn thua, thì là thua rồi. Còn nếu bạn thắng, bạn cũng thua nữa. Tại sao ư? Kẻ nào bắt buộc nghe ai, luôn luôn vẫn giữ ý sai của mình.",
    bookTitle: "Đắc nhân tâm",
    author: "Dale Carnegie",
    bookSlug: "/books/duc-nhan-tam",
  },
  {
    id: 5,
    content:
      "Để xua tan một nỗi buồn, cách tốt nhất là hãy mỉm cười.",
    bookTitle: "Đắc nhân tâm",
    author: "Dale Carnegie",
    bookSlug: "/books/duc-nhan-tam",
  },
  {
    id: 6,
    content:
      "Những ngày hoa phượng là những ngày đẹp nhất của đời tôi. Tôi và Việt An từng ngồi bên nhau, kể những câu chuyện vu vơ, từng chạy qua những con đường đầy lá me bay. Tôi biết, dù sau này có đi đâu, tiệm sách cũ ấy, cô gái ấy, và những ngày ấy sẽ mãi là một phần của tôi.",
    bookTitle: "Cô gái đến từ hôm qua",
    author: "Nguyên Phong",
    bookSlug: "/books/co-gai-den-tu-hom-qua",
  },
  {
    id: 7,
    content:
      "Tôi từng nghĩ yêu là phải nói ra, phải làm gì đó thật to lớn. Nhưng khi nhìn Việt An đứng lặng lẽ bên giá sách, tôi chợt hiểu rằng, yêu đôi khi chỉ là đứng từ xa, lặng lẽ ngắm nhìn, và mỉm cười khi thấy người mình yêu hạnh phúc. Tình yêu tuổi trẻ, hóa ra, là những điều giản dị đến lạ.",
    bookTitle: "Cô gái đến từ hôm qua",
    author: "Nguyên Phong",
    bookSlug: "/books/co-gai-den-tu-hom-qua",
  },
  {
    id: 8,
    content:
      "Không có thiên đường nào chỉ toàn là hạnh phúc bởi ý niệm hạnh phúc. Bởi ý niệm hạnh phúc chỉ có khi con người biết cảm nhận khổ đau.",
    bookTitle: "Hiểu về trái tim",
    author: "Nguyên Phong",
    bookSlug: "/books/hieu-ve-trai-tim",
  },
  {
    id: 9,
    content:
      "Tình thương là món quà quý nhất mà ai cũng cần. Dù ta hiến tặng bất cứ món quà nào thì tấm lòng chân thật mới thật sự quyết định nên giá trị đích thực của sự hiến tặng.",
    bookTitle: "Hiểu về trái tim",
    author: "Nguyên Phong",
    bookSlug: "/books/hieu-ve-trai-tim",
  },
  {
    id: 10,
    content:
      "Những ngày tuổi trẻ tưởng dài rộng mênh mông nhưng kỳ thực lại rất hữu hạn ngắn ngủi. Nên nếu bạn còn trẻ, hãy học cách để biến tuổi trẻ của bạn thành vô giá.",
    bookTitle: "Tuổi trẻ đáng giá bao nhiêu?",
    author: "Rosie Nguyễn",
    bookSlug: "/books/tuoi-tre-dang-gia-bao-nhieu",
  },
  {
    id: 11,
    content:
      "Tôi vẫn thường ngẫm nghĩ lý do những người có tài như thế lại thất bại. Có lẽ tài năng là chưa đủ. Đam mê là chưa đủ. Yêu thích là chưa đủ. Trên con đường đó vẫn nhiều cạm bẫy, vẫn nhiều ngã rẽ, vẫn nhiều thử thách chông gai. Biết được đam mê, vẫn không hết lòng, kiên trì, nhiệt tình theo đuổi nó. Vẫn không có tính kỷ luật, ép mình vào khuôn khổ. Để cuộc sống trôi đi với những thứ nhỏ nhặt vụn vặt. Thì tương lai vẫn mờ mịt như cũ.",
    bookTitle: "Tuổi trẻ đáng giá bao nhiêu?",
    author: "Rosie Nguyễn",
    bookSlug: "/books/tuoi-tre-dang-gia-bao-nhieu",
  },
  {
    id: 12,
    content:
      "Chỉ khi đã ở những năm gần cuối của lứa tuổi đôi mươi, tôi mới nhận ra rằng cách tốt nhất để trải qua tuổi trẻ của mình là học thật nhiều, làm thật nhiều, đi thật nhiều, gặp gỡ thật nhiều người và chứng kiến nhiều điều. Phấn đấu dấn thân xông pha trải nghiệm là cách rất tốt để xây dựng nền tảng tiền đề cho tương lai",
    bookTitle: "Tuổi trẻ đáng giá bao nhiêu?",
    author: "Rosie Nguyễn",
    bookSlug: "/books/tuoi-tre-dang-gia-bao-nhieu",
  },
  {
    id: 13,
    content:
      "Nếu bạn có thể thẳng thắn đối diện với bản thân và từ bỏ những thứ đang giam cầm bạn, bạn sẽ trở thành con người có chính kiến, biết quý trọng hơn và đặt những cảm xúc của bản thân lên trên mọi ánh nhìn của người khác.",
    bookTitle: "Mặc kệ thiên hạ",
    author: "Mari Tamagawa",
    bookSlug: "/books/mac-ke-thien-ha",
  },
  {
    id: 14,
    content:
      "Khi mùa đông lạnh lẽo qua đi, mùa xuân ấm áp sẽ đến. Giây phút bạn chấp nhận từ bỏ và gạt đi định kiến của người khác, sống bằng chính định kiến của bản thân sẽ là thời điểm bạn thấy tâm hồn mình thanh thản.",
    bookTitle: "Mặc kệ thiên hạ",
    author: "Mari Tamagawa",
    bookSlug: "/books/mac-ke-thien-ha",
  },
];
export default function Books() {
  const [activeIndex, setActiveIndex] = useState(0);
  const total = excerpts.length;

  function previous() {
    setActiveIndex((current) => (current - 1 + total) % total);
  }

  function next() {
    setActiveIndex((current) => (current + 1) % total);
  }

  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const ignoreClick = useRef(false);

  const wheelState = useRef({ distance: 0, lastAt: 0, lockedUntil: 0 });

  function finishDrag(x: number, y: number) {
    const start = dragStart.current;
    dragStart.current = null;

    if (!start) return;

    const deltaX = x - start.x;
    const deltaY = y - start.y;

    // Nếu di chuyển nhiều theo chiều ngang đủ xa.
    if (
      Math.abs(deltaX) >= 50 &&
      Math.abs(deltaX) > Math.abs(deltaY)
    ) {
      ignoreClick.current = true;

      if (deltaX < 0) {
        next();
      } else {
        previous();
      }
    }
  }

  //tự động chuyển card sau 2s
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (isHovered || isFocused || total <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % total);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [isHovered, isFocused, total]);

  return (
    <section
      aria-labelledby="book-excerpts-title"
      className="overflow-hidden bg-[#f7f8f4] "
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-5 py-2.5 shadow-sm">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-emerald-600"
            />

            <p className="text-sm font-semibold text-emerald-800 sm:text-base">
              Những trích dẫn hay từ kho sách
            </p>
          </div>

          <h2
            id="book-excerpts-title"
            className="mt-4 text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl"
          >
            Từng câu chữ đều mang
            <span className="mt-2 block text-emerald-700">
              một thông điệp ý nghĩa
            </span>
          </h2>

          <div
            aria-hidden="true"
            className="mx-auto mt-6 h-1 w-36 rounded-full bg-emerald-800"
          />

          <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
            Những lời hay từ trang sách mở ra góc nhìn mới, gợi lên những suy ngẫm và giúp ta cảm nhận sâu sắc hơn về cuộc sống. Đôi khi, chỉ một câu văn cũng đủ để ta tìm thấy sự đồng cảm, hiểu thêm về chính mình hoặc có thêm động lực bước tiếp. Hãy dừng lại một chút giữa những bộn bề, đọc thật chậm và khám phá những điều ý nghĩa mà từng trang sách mang đến.
          </p>
        </div>

        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Trích dẫn sách"
          className="mt-12"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocusCapture={() => setIsFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsFocused(false);
            }
          }}
        >
          {/* Các card cùng nằm trong một ô grid để chồng lên nhau. */}
          <div className="isolate select-none grid items-center py-6"
            style={{ touchAction: "pan-y" }}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              ignoreClick.current = false;
              dragStart.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={(event) => {
              finishDrag(event.clientX, event.clientY);
            }}
            onPointerLeave={(event) => {
              dragStart.current = null;
            }}
            onClickCapture={(event) => {
              //tránh click khi đang kéo thả.
              if (ignoreClick.current) {
                event.stopPropagation();
                event.preventDefault();
              }
            }}
            onWheel={(event) => {
              //trackpad chỉ nhận khi cuộn ngang
              if (
                Math.abs(event.deltaX) <= Math.abs(event.deltaY)

              ) {
                return;
              }
              const now = Date.now();
              const state = wheelState.current;
              if (now < state.lockedUntil) {
                return;
              }
              if (now - state.lastAt > 100) {
                state.distance = 0;
              }
              state.lastAt = now;

              const multiplier =
                event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? event.currentTarget.clientHeight : 1;
              state.distance += event.deltaX * multiplier;

              if (Math.abs(state.distance) >= 60) {
                if (state.distance > 0) {
                  next()

                  // Cuộn sang trái
                } else {
                  previous()
                  // Cuộn sang phải
                }
                state.distance = 0;
                //hạn chế chuyển liên tục do quán tính của trackpad, khóa 650ms.
                state.lockedUntil = now + 650;
              }
            }}
          >
            {excerpts.map((excerpt, index) => {
              const previousIndex = (activeIndex - 1 + total) % total;
              const nextIndex = (activeIndex + 1) % total;

              const isActive = index === activeIndex;
              const isPrevious = index === previousIndex;
              const isNext = index === nextIndex;
              const isVisible = isActive || isPrevious || isNext;

              // Di chuyển khoảng nửa chiều rộng card sang hai bên.
              const offset = isPrevious ? -52 : isNext ? 52 : 0;

              return (

                <article
                  key={excerpt.id}
                  aria-hidden={!isVisible}
                  aria-roledescription="slide"
                  aria-label={`Trích dẫn ${index + 1} trên ${total}`}
                  className=" group
                    relative col-start-1 row-start-1 mx-auto
                    flex w-[85%] max-w-2xl flex-col
                    overflow-hidden rounded-3xl
                    border border-emerald-100 bg-white
                    p-6 sm:w-[72%] sm:p-10
                    transition-[transform,opacity,filter,box-shadow]
                    duration-500 ease-in-out
                    motion-reduce:transition-none
                  "
                  style={{
                    transform: `translateX(${offset}%) scale(${isActive ? 1 : 0.9
                      })`,
                    opacity: isActive ? 1 : isVisible ? 0.45 : 0,
                    filter: isActive ? "none" : "blur(1px)",
                    zIndex: isActive ? 20 : isVisible ? 10 : 0,
                    visibility: isVisible ? "visible" : "hidden",
                    pointerEvents: isVisible ? "auto" : "none",
                    cursor: isActive ? "grab" : "pointer",
                    boxShadow: isActive
                      ? "0 18px 50px -20px rgba(6, 95, 70, 0.3)"
                      : "0 8px 24px -16px rgba(15, 23, 42, 0.2)",
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-600 to-emerald-200"
                  />

                  <span
                    aria-hidden="true"
                    className="font-serif text-6xl leading-none text-emerald-200"
                  >
                    “
                  </span>

                  <figure className="mt-4 flex min-h-[280px] flex-1 flex-col">
                    <blockquote className="flex flex-1 items-center">
                      <p className="font-serif text-base leading-8 text-slate-700 sm:text-lg sm:leading-9">
                        {excerpt.content}
                      </p>
                    </blockquote>

                    <figcaption
                      className="
    mt-8 border-t border-slate-100 pt-5
    opacity-100 translate-y-0
    transition-[opacity,transform] duration-300
    sm:translate-y-2 sm:opacity-0
    sm:group-hover:translate-y-0 sm:group-hover:opacity-100
    sm:group-focus-within:translate-y-0
    sm:group-focus-within:opacity-100
    motion-reduce:transition-none
  "
                    >
                      <p className="text-xs text-slate-500">
                        Trích từ
                      </p>

                      <cite className="mt-1 block not-italic">
                        <Link
                          href={excerpt.bookSlug}
                          tabIndex={isActive ? 0 : -1}
                          className="
      inline-flex items-center gap-2 rounded
      text-base font-semibold text-emerald-900
      hover:text-emerald-600 hover:underline
      underline-offset-4
      focus-visible:outline-none
      focus-visible:ring-2 focus-visible:ring-emerald-600
      focus-visible:ring-offset-2
    "
                        >
                          {excerpt.bookTitle}
                          <span aria-hidden="true">→</span>
                        </Link>
                      </cite>
                      <p className="mt-1 text-sm text-slate-500">
                        {excerpt.author}
                      </p>
                    </figcaption>
                  </figure>
                  {/* Bấm phần card lộ ra ở hai bên để chuyển đến card đó. */}
                  {!isActive && isVisible && (
                    <button
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Xem trích dẫn từ ${excerpt.bookTitle}`}
                      className="
      absolute inset-0 z-30 cursor-pointer rounded-3xl
      focus-visible:outline-none
      focus-visible:ring-4 focus-visible:ring-inset
      focus-visible:ring-emerald-600
    "
                    />
                  )}
                </article>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Chọn trích dẫn"
            className="mt-2 mb-3 flex flex-wrap justify-center gap-0 sm:mt-4 sm:gap-1"
          >
            {excerpts.map((excerpt, index) => (
              <button
                key={excerpt.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Xem trích dẫn ${index + 1}`}
                aria-pressed={index === activeIndex}
                className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 rounded-full transition-all sm:h-2 motion-reduce:transition-none ${index === activeIndex
                    ? "w-5 bg-emerald-600 sm:w-6"
                    : "w-1.5 bg-emerald-200 sm:w-2"
                    }`}
                />
              </button>
            ))}
          </div>

          {/* Điều hướng vòng lặp: cuối → đầu, đầu → cuối. */}
          {/* <div className="mb-3 mt-2 flex items-center justify-center gap-3 sm:mb-4 sm:mt-6 sm:gap-5 md:gap-6">
            <button
              type="button"
              onClick={previous}
              aria-label="Xem trích dẫn trước"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:h-12 sm:w-12"
            >
              <ChevronLeft
                aria-hidden="true"
                className="h-4 w-4 sm:h-5 sm:w-5"
              />
            </button>

            <p
              aria-live="polite"
              aria-atomic="true"
              className="min-w-[56px] whitespace-nowrap text-center text-xs font-medium text-slate-600 sm:min-w-[72px] sm:text-sm"
            >
              <span className="sr-only">Trích dẫn </span>
              {activeIndex + 1} / {total}
            </p>

            <button
              type="button"
              onClick={next}
              aria-label="Xem trích dẫn tiếp theo"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:h-12 sm:w-12"
            >
              <ChevronRight
                aria-hidden="true"
                className="h-4 w-4 sm:h-5 sm:w-5"
              />
            </button>
          </div> */}


        </div>
      </div>
    </section>
  );
}