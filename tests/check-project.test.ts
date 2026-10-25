// Kiểm tra môi trường Node.js và TypeScript
import { execFileSync } from "node:child_process";

function runCheck(name: string, command: string, args: string[]) {
    try {
        console.log(`\n🔍 Đang kiểm tra: ${name}`);

        execFileSync(command, args, {
            stdio: "inherit",
        });

        console.log(`✅ ${name}: Thành công`);
        return true;
    } catch {
        console.error(`❌ ${name}: Thất bại`);
        return false;
    }
}

// Kiểm tra TypeScript
const typescriptOK = runCheck(
    "TypeScript",
    "npx",
    ["tsc", "--noEmit"],
);

// Kiểm tra build Next.js
const buildOK = runCheck(
    "Next.js Build",
    "npm",
    ["run", "build"],
);

// Tổng kết kết quả
console.log("\n========== KẾT QUẢ ==========");

console.log(`TypeScript: ${typescriptOK ? "PASS" : "FAIL"}`);
console.log(`Next.js Build: ${buildOK ? "PASS" : "FAIL"}`);

if (!typescriptOK || !buildOK) {
    process.exitCode = 1;
}