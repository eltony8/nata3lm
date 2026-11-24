// k6 high-concurrency stress test: 1,000 concurrent students browsing, searching, and viewing courses.
// Run with:
//   k6 run tests/load/stress-1000-students.js
// Or with custom target:
//   k6 run -e BASE_URL=http://localhost:3000 tests/load/stress-1000-students.js

import http from "k6/http";
import { check, sleep, group } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  scenarios: {
    students_peak_1000: {
      executor: "ramping-vus",
      startVUs: 10,
      stages: [
        { duration: "20s", target: 250 }, // Warm-up to 250 students
        { duration: "30s", target: 600 }, // Scale to 600 students
        { duration: "40s", target: 1000 }, // Peak: 1,000 concurrent students!
        { duration: "60s", target: 1000 }, // Sustain 1,000 concurrent students
        { duration: "20s", target: 200 }, // Scale down
        { duration: "10s", target: 0 }, // Cool down
      ],
      gracefulRampDown: "15s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"], // Less than 5% failure rate under massive 1000 VU load
    http_req_duration: ["p(95)<2000"], // 95% of requests complete under 2 seconds
    "http_req_duration{page:home}": ["p(95)<1500"],
    "http_req_duration{page:course_landing}": ["p(95)<1800"],
    "http_req_duration{page:catalog}": ["p(95)<1500"],
  },
};

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Nata3lm-k6-LoadTest/1.0",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "ar,en;q=0.9",
};

export default function studentSession() {
  const rand = Math.random();
  const locale = rand < 0.85 ? "ar" : "en"; // 85% Arabic students, 15% English

  // User Journey 1: Home page & Initial Exploration (40%)
  if (rand < 0.4) {
    group("Journey 1: Student Explore Home & Tracks", function () {
      const homeRes = http.get(`${BASE}/${locale}`, {
        headers: HEADERS,
        tags: { page: "home" },
      });
      check(homeRes, {
        "home status 200": (r) => r.status === 200,
        "home body received": (r) => r.body && r.body.length > 500,
      });

      sleep(0.5 + Math.random() * 1.5); // Realistic think time

      const tracksRes = http.get(`${BASE}/${locale}/tracks/qudurat`, {
        headers: HEADERS,
        tags: { page: "tracks" },
      });
      check(tracksRes, {
        "track page 200": (r) => r.status === 200,
      });
    });
  }
  // User Journey 2: Universities & Catalog Browsing (30%)
  else if (rand < 0.7) {
    group("Journey 2: Universities & Course Catalog", function () {
      const univRes = http.get(`${BASE}/${locale}/universities`, {
        headers: HEADERS,
        tags: { page: "catalog" },
      });
      check(univRes, {
        "universities 200": (r) => r.status === 200,
      });

      sleep(0.3 + Math.random() * 1.2);

      const courseRes = http.get(`${BASE}/${locale}/courses/demo-data-structures`, {
        headers: HEADERS,
        tags: { page: "course_landing" },
      });
      check(courseRes, {
        "course landing status 200 or 304": (r) => r.status === 200 || r.status === 304,
      });
    });
  }
  // User Journey 3: Student Search & Info Pages (20%)
  else if (rand < 0.9) {
    group("Journey 3: Search & FAQ", function () {
      const searchRes = http.get(`${BASE}/${locale}/search?q=بيانات`, {
        headers: HEADERS,
        tags: { page: "search" },
      });
      check(searchRes, {
        "search response valid": (r) => r.status === 200,
      });

      sleep(0.4 + Math.random() * 1.0);

      const faqRes = http.get(`${BASE}/${locale}/faq`, {
        headers: HEADERS,
        tags: { page: "faq" },
      });
      check(faqRes, {
        "faq status 200": (r) => r.status === 200,
      });
    });
  }
  // User Journey 4: Authentication & Onboarding portal (10%)
  else {
    group("Journey 4: Sign-In Screen & About", function () {
      const signInRes = http.get(`${BASE}/${locale}/auth/sign-in`, {
        headers: HEADERS,
        tags: { page: "auth_screen" },
      });
      check(signInRes, {
        "sign-in page 200": (r) => r.status === 200,
      });

      sleep(0.5);

      const aboutRes = http.get(`${BASE}/${locale}/about`, {
        headers: HEADERS,
        tags: { page: "about" },
      });
      check(aboutRes, {
        "about status 200": (r) => r.status === 200,
      });
    });
  }

  sleep(1 + Math.random());
}
