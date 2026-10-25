
// HTML của chương
// → tách thành các đoạn <p>
// → đếm số từ từng đoạn
// → gom các đoạn đến khoảng 700 từ
// → đóng trang hiện tại
// → bắt đầu trang tiếp theo
// → trả về mảng các trang

const WORDS_PER_PAGE = 900; // mặc định mỗi trang là 700 từ

function countWords(value: string) { //hàm đếm số từ
  return value
    .replace(/<[^>]*>/g, " ") //loại bỏ thẻ html
    .trim() //xóa khoảng cách trắng
    .split(/\s+/) //tách nội dung thành từng từ
    .filter(Boolean).length; //loại phần tử rỗng
}

export function splitChapterIntoPages(
  html: string, //lấy toàn bộ nội dung html của một chương
  wordsPerPage = WORDS_PER_PAGE,
) {
  const paragraphs = html //tách chương thành từng đoạn
    .split(/(?=<p?>)/i) //tách trước thẻ <p>
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const pages: string[] = [];//tạo mảng lưu toàn bộ trang đã hoàn thành
  let currentPage: string[] = [];
  let currentWordCount = 0;

  for (const paragraph of paragraphs) { //duyệt qua từng đoạn văn
    const paragraphWordCount = countWords(paragraph);

    if (
      currentPage.length > 0 &&
      currentWordCount + paragraphWordCount > wordsPerPage
    ) {
      pages.push(currentPage.join("\n"));//hoàn thành một trang
      currentPage = []; //xóa trang cũ về lại trang mới
      currentWordCount = 0; //và số từ về 0
    }

    currentPage.push(paragraph); //thêm đoạn đang duyệt vào trang
    currentWordCount += paragraphWordCount; //cộng số từ của đoạn mới vào tổng số từ của trang
  }

  if (currentPage.length > 0) {
    pages.push(currentPage.join("\n"));
  }

  return pages.length > 0 ? pages : [html];
}