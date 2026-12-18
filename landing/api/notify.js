// POST /api/notify  { email }
// 출시 알림을 신청한 이메일을 Upstash Redis에 저장한다.
// 필요한 환경 변수: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
import { Redis } from "@upstash/redis";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LIST_KEY = "landing:launch-notify";
const RATE_LIMIT = 5; // IP당 10분에 5회
const RATE_WINDOW_SECONDS = 600;

export function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (first || "").split(",")[0].trim() || "unknown";
}

export function createHandler(redis) {
  return async function handler(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "method_not_allowed" });
    }

    const body = typeof req.body === "object" && req.body !== null ? req.body : {};

    // 사람 눈에 안 보이는 칸이 채워져 있으면 봇으로 보고 저장 없이 성공으로 답한다.
    if (typeof body.company === "string" && body.company.trim() !== "") {
      return res.status(200).json({ ok: true });
    }

    const email = normalizeEmail(body.email);
    if (!email) return res.status(400).json({ error: "invalid_email" });

    try {
      const rateKey = `landing:rate:${clientIp(req)}`;
      const count = await redis.incr(rateKey);
      if (count === 1) await redis.expire(rateKey, RATE_WINDOW_SECONDS);
      if (count > RATE_LIMIT) return res.status(429).json({ error: "rate_limited" });

      // 이미 신청한 주소는 처음 신청한 시각을 유지한다.
      await redis.hsetnx(LIST_KEY, email, new Date().toISOString());
      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error("notify_store_failed", error?.message);
      return res.status(500).json({ error: "store_failed" });
    }
  };
}

let cached;
export default function handler(req, res) {
  cached ??= createHandler(Redis.fromEnv());
  return cached(req, res);
}
