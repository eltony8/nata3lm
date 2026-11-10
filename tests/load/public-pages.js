// k6 load test: anonymous visitors browsing public pages.
//   pnpm build && pnpm start   (in another terminal)
//   pnpm test:load:pages            BASE_URL defaults to http://localhost:3000
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  scenarios: {
    browse: {
      executor: "ramping-vus",
      stages: [
        { duration: "15s", target: 25 },
        { duration: "45s", target: 50 },
        { duration: "10s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{page:home}": ["p(95)<400"],
    "http_req_duration{page:404}": ["p(95)<400"],
    checks: ["rate>0.99"],
  },
};

export default function visitor() {
  const locale = Math.random() < 0.8 ? "ar" : "en";
  const home = http.get(`${BASE}/${locale}`, { tags: { page: "home" } });
  check(home, {
    "home 200": (r) => r.status === 200,
    "home has theme": (r) => r.body.includes('data-theme="bosla"'),
  });
  const missing = http.get(`${BASE}/${locale}/no-such-page`, {
    tags: { page: "404" },
    responseCallback: http.expectedStatuses(404),
  });
  check(missing, { "404 page": (r) => r.status === 404 });
  sleep(1 + Math.random());
}
