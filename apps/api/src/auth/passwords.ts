import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":").map(part => Buffer.from(part, "hex"));
  return timingSafeEqual(await derive(password, salt!, 64), hash!);
}
