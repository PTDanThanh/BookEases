import { ApiError } from "./http";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
const options = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
let active = 0;
function derive(password: string, salt: string): Promise<Buffer> {
  if (active >= 2)
    return Promise.reject(
      new ApiError(
        429,
        "RATE_LIMITED",
        "Máy chủ đang xử lý nhiều yêu cầu. Vui lòng thử lại sau.",
      ),
    );
  active++;
  return new Promise((resolve, reject) => {
    try {
      scrypt(password, salt, 64, options, (error, key) => {
        active--;
        error ? reject(error) : resolve(key);
      });
    } catch (error) {
      active--;
      reject(error);
    }
  });
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${(await derive(password, salt)).toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, hash] = stored.split("$");
  if (
    algorithm !== "scrypt" ||
    !salt ||
    !hash ||
    !/^([a-f0-9]{128})$/.test(hash)
  )
    return false;
  return timingSafeEqual(
    await derive(password, salt),
    Buffer.from(hash, "hex"),
  );
}
// Same expensive derivation for an unknown email; no password/email logging.
export async function dummyPasswordCheck(password: string) {
  await derive(password, "00000000000000000000000000000000");
}
