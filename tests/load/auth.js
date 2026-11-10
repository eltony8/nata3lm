// k6 load test: sign-in → session → sign-out with real accounts.
//   pnpm load:fixtures 20
//   AUTH_RATE_LIMIT_MAX=100000 pnpm start   (the default limit would answer 429 by design)
//   pnpm test:load:auth
import http from "k6/http";
import { check, sleep } from "k6";
import exec from "k6/execution";

const BASE = __ENV.BASE_URL || "http://localhost:3000";
const USERS = Number(__ENV.LOAD_USERS || 20);
const PASSWORD = "load-test-pass-1";

export const options = {
  scenarios: {
    signIn: { executor: "constant-vus", vus: USERS, duration: "60s" },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    // Password hashing (scrypt) is deliberately slow; this is the budget per sign-in.
    "http_req_duration{step:sign-in}": ["p(95)<1500"],
    "http_req_duration{step:session}": ["p(95)<300"],
    checks: ["rate>0.99"],
  },
};

const json = { headers: { "Content-Type": "application/json", Origin: BASE } };

export default function signInFlow() {
  const email = `load-${(exec.vu.idInTest - 1) % USERS}@nata3lm.test`;
  const jar = http.cookieJar();
  jar.clear(BASE);

  const signIn = http.post(`${BASE}/api/auth/sign-in/email`, JSON.stringify({ email, password: PASSWORD }), {
    ...json,
    tags: { step: "sign-in" },
  });
  check(signIn, { "signed in": (r) => r.status === 200 });

  const session = http.get(`${BASE}/api/auth/get-session`, { tags: { step: "session" } });
  check(session, { "session belongs to user": (r) => r.status === 200 && r.json("user.email") === email });

  const out = http.post(`${BASE}/api/auth/sign-out`, "{}", { ...json, tags: { step: "sign-out" } });
  check(out, { "signed out": (r) => r.status === 200 });
  sleep(0.5);
}
