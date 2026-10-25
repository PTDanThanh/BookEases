
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";

async function testEndpoint(path) {
    console.log(`\nTesting: ${path}`);

    try {
        const response = await fetch(`${BASE_URL}${path}`, {
            redirect: "manual",
        });

        console.log("Status:", response.status);
        console.log("Content-Type:", response.headers.get("content-type"));

        const body = await response.text();

        try {
            console.log(JSON.stringify(JSON.parse(body), null, 2));
        } catch {
            console.log(body.slice(0, 500));
        }
    } catch (error) {
        console.error(
            "Request failed:",
            error instanceof Error ? error.message : error,
        );
    }
}

async function main() {
    console.log("BookEase recommendation API smoke test");
    console.log("Base URL:", BASE_URL);

    await testEndpoint("/api/books");
    await testEndpoint("/api/user/preferences");
    await testEndpoint("/api/books/recommended");

    console.log("\nSmoke test completed.");
    console.log(
        "Các API yêu cầu đăng nhập có thể trả về 401 nếu chưa có cookie hợp lệ.",
    );
}

main();
