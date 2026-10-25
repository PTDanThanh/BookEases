const { spawnSync } = require("node:child_process");

function check(name, command, args) {
    console.log(`\n🔍 Đang kiểm tra: ${name}`);

    const result = spawnSync(command, args, {
        stdio: "inherit",
        shell: false,
    });

    if (result.error || result.status !== 0) {
        console.log(`❌ ${name}: FAIL`);
        return false;
    }

    console.log(`✅ ${name}: PASS`);
    return true;
}

// Kiểm tra phiên bản Node.js
console.log("Node.js:", process.version);

// Kiểm tra TypeScript
const tsOK = check("TypeScript", "npx", ["tsc", "--noEmit"]);

// Kiểm tra build Next.js
const buildOK = check("Next.js Build", "npm", ["run", "build"]);

// Tổng kết
console.log("\n========== KẾT QUẢ ==========");
console.log("TypeScript:", tsOK ? "PASS" : "FAIL");
console.log("Next.js Build:", buildOK ? "PASS" : "FAIL");

if (!tsOK || !buildOK) {
    process.exitCode = 1;
}
