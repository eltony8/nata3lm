// k6 security check: brute-force protection on sign-in must answer 429.
// Run against a production server started WITHOUT AUTH_RATE_LIMIT_MAX:
//   pnpm build && pnpm start
//   pnpm test:load:rate-limit
import http from "k6/http";
import { check } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: { checks: ["rate==1"] },
};

export default function bruteForce() {
  const body = JSON.stringify({ email: "nobody@nata3lm.test", password: "wrong-password-1" });
  const params = {
    headers: { "Content-Type": "application/json", Origin: BASE },
    responseCallback: http.expectedStatuses(401, 429),
  };
  const statuses = [];
  for (let i = 0; i < 10; i++) statuses.push(http.post(`${BASE}/api/auth/sign-in/email`, body, params).status);
  check(statuses, {
    "wrong password is rejected": (s) => s[0] === 401,
    "rapid attempts get 429": (s) => s.includes(429),
    "never succeeds": (s) => !s.includes(200),
  });
}
