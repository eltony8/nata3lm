import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, desc, eq, like } from "drizzle-orm";
import { createAuth } from "@/server/auth/auth";
import { createDb } from "@/server/db/client";
import {
  auditLog,
  branches,
  emailOutbox,
  sessions,
  studentProfiles,
  tracks,
  universities,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { getReferenceData, InvalidReferenceError, saveProfile } from "@/server/modules/users/service/profiles.service";
import {
  getUserRoles,
  listDevices,
  listUsers,
  resetDevices,
  revokeDevice,
  setRole,
  setUserStatus,
} from "@/server/modules/users/service/users.service";

process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
process.env.BETTER_AUTH_SECRET ??= "test-secret-test-secret-test-secret-1234";
process.env.SUPER_ADMIN_EMAILS = "it-admin@nata3lm.test";

const db = createDb(process.env.DATABASE_URL!);
const auth = createAuth(db, { nextJs: false });
const PASSWORD = "correct-horse-1";
const domain = "@nata3lm.test";
const email = (name: string) => `it-${name}${domain}`;

async function cleanup() {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(like(users.email, `it-%${domain}`));
  for (const { id } of rows) await db.delete(users).where(eq(users.id, id));
  await db.delete(emailOutbox).where(like(emailOutbox.to, `it-%${domain}`));
}

async function signUp(name: string, locale = "ar") {
  await auth.api.signUpEmail({ body: { name, email: email(name), password: PASSWORD, locale } as never });
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email(name)));
  return user;
}

async function latestLink(to: string, kind: string) {
  const [mail] = await db
    .select()
    .from(emailOutbox)
    .where(and(eq(emailOutbox.to, to), eq(emailOutbox.kind, kind)))
    .orderBy(desc(emailOutbox.id))
    .limit(1);
  const url = mail?.text.match(/https?:\/\/\S+/)?.[0];
  if (!url) throw new Error(`No ${kind} link for ${to}`);
  return { mail, url: new URL(url) };
}

async function verify(name: string) {
  const { url } = await latestLink(email(name), "verify");
  await auth.api.verifyEmail({ query: { token: url.searchParams.get("token")! } });
}

const signIn = (name: string, userAgent = "test-agent") =>
  auth.api.signInEmail({
    body: { email: email(name), password: PASSWORD },
    headers: new Headers({ "user-agent": userAgent }),
  });

async function actorFor(name: string): Promise<Actor> {
  const [u] = await db
    .select()
    .from(users)
    .where(eq(users.email, email(name)));
  return { id: u.id, roles: await getUserRoles(db, u.id) };
}

beforeAll(cleanup);
afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("sign-up and verification", () => {
  it("creates a student, records an Arabic verification email, and blocks sign-in until verified", async () => {
    const user = await signUp("sara");
    expect(await getUserRoles(db, user.id)).toEqual(["student"]);
    expect(user.locale).toBe("ar");

    const { mail, url } = await latestLink(email("sara"), "verify");
    expect(mail.subject).toContain("أكّد");
    expect(mail.html).toContain('dir="rtl"');
    expect(url.searchParams.get("token")).toBeTruthy();

    await expect(signIn("sara")).rejects.toMatchObject({ body: { code: "EMAIL_NOT_VERIFIED" } });
    await verify("sara");
    const result = await signIn("sara");
    expect(result.user.email).toBe(email("sara"));
  });

  it("sends English emails to English sign-ups and gives listed emails super_admin", async () => {
    await signUp("admin", "en");
    const { mail } = await latestLink(email("admin"), "verify");
    expect(mail.subject).toBe("Confirm your email for Nata3lm");
    expect([...(await actorFor("admin")).roles].sort()).toEqual(["student", "super_admin"]);
  });

  it("writes an audit row for every new account", async () => {
    const user = await signUp("audit");
    const rows = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, user.id), eq(auditLog.action, "user.create")));
    expect(rows).toHaveLength(1);
  });
});

describe("device limit (2 per student)", () => {
  it("rejects a third device, and allows it again after one device signs out", async () => {
    await signUp("devices");
    await verify("devices"); // auto sign-in after verification = device 1
    await signIn("devices", "phone"); // device 2
    await expect(signIn("devices", "laptop")).rejects.toMatchObject({ body: { code: "DEVICE_LIMIT" } });

    const me = await actorFor("devices");
    const devices = await listDevices(db, me, me.id);
    expect(devices).toHaveLength(2);
    await revokeDevice(db, me, devices[0].id);
    await expect(signIn("devices", "laptop")).resolves.toBeTruthy();
  });

  it("does not limit staff", async () => {
    await signUp("teacher");
    await verify("teacher");
    const t = await actorFor("teacher");
    await db.insert(userRoles).values({ userId: t.id, role: "teacher" });
    await signIn("teacher", "a");
    await signIn("teacher", "b");
    await expect(signIn("teacher", "c")).resolves.toBeTruthy();
  });

  it("a student cannot sign out someone else's device", async () => {
    const other = await actorFor("teacher");
    const [s] = await db.select().from(sessions).where(eq(sessions.userId, other.id)).limit(1);
    const me = await actorFor("devices");
    await expect(revokeDevice(db, me, s.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listDevices(db, me, other.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("admin user management", () => {
  it("lets admins reset devices, and audits it", async () => {
    const admin = await actorFor("admin");
    const target = await actorFor("devices");
    const removed = await resetDevices(db, admin, target.id);
    expect(removed).toBeGreaterThan(0);
    expect(await listDevices(db, admin, target.id)).toHaveLength(0);
    const audit = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.action, "user.reset_devices"), eq(auditLog.entityId, target.id)));
    expect(audit).toHaveLength(1);
  });

  it("suspension signs the user out and blocks new sign-ins", async () => {
    const admin = await actorFor("admin");
    const target = await actorFor("sara");
    await setUserStatus(db, admin, target.id, "suspended");
    await expect(signIn("sara")).rejects.toMatchObject({ body: { code: "ACCOUNT_SUSPENDED" } });
    await setUserStatus(db, admin, target.id, "active");
    await expect(signIn("sara")).resolves.toBeTruthy();
  });

  it("only super admins change roles; students can't list users", async () => {
    const admin = await actorFor("admin");
    const student = await actorFor("sara");
    await expect(listUsers(db, student, {})).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setRole(db, student, student.id, "super_admin", true)).rejects.toBeInstanceOf(ForbiddenError);

    await setRole(db, admin, student.id, "marketer", true);
    expect((await getUserRoles(db, student.id)).sort()).toEqual(["marketer", "student"]);
    await setRole(db, admin, student.id, "marketer", false);
    await expect(setRole(db, admin, admin.id, "super_admin", false)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setRole(db, admin, student.id, "owner" as never, true)).rejects.toThrow();

    const page = await listUsers(db, admin, { q: "it-sara" });
    expect(page.items.map((u) => u.email)).toEqual([email("sara")]);
  });

  it("an assistant admin can't suspend a super admin", async () => {
    const admin = await actorFor("admin");
    const assistant = await actorFor("audit");
    await db.insert(userRoles).values({ userId: assistant.id, role: "assistant_admin" });
    await expect(setUserStatus(db, await actorFor("audit"), admin.id, "suspended")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

describe("password reset", () => {
  it("emails a reset link, sets the new password and signs out other devices", async () => {
    await auth.api.requestPasswordReset({ body: { email: email("sara"), redirectTo: "/ar/auth/reset-password" } });
    const { url } = await latestLink(email("sara"), "reset");
    const token = url.pathname.split("/").pop()!;
    await auth.api.resetPassword({ body: { newPassword: "brand-new-pass-2", token } });
    const me = await actorFor("sara");
    expect(await listDevices(db, me, me.id)).toHaveLength(0);
    await expect(
      auth.api.signInEmail({ body: { email: email("sara"), password: "brand-new-pass-2" } }),
    ).resolves.toBeTruthy();
  });
});

describe("student profile", () => {
  it("saves a university profile only with a branch of that university", async () => {
    const ref = await getReferenceData(db);
    const uqu = ref.universities.find((u) => u.slug === "umm-al-qura")!;
    const kau = ref.universities.find((u) => u.slug === "king-abdulaziz")!;
    const me = await actorFor("sara");

    await expect(
      saveProfile(db, me, me.id, {
        stage: "university",
        universityId: uqu.id,
        branchId: kau.branches[0].id,
        major: "CS",
        level: 3,
      }),
    ).rejects.toBeInstanceOf(InvalidReferenceError);

    await saveProfile(db, me, me.id, {
      stage: "university",
      universityId: uqu.id,
      branchId: uqu.branches[0].id,
      major: "Computer Science",
      level: 3,
    });
    const [row] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, me.id));
    expect(row).toMatchObject({ stage: "university", major: "Computer Science", level: 3, trackId: null });
  });

  it("switching to high school clears university fields; nobody edits another user's profile", async () => {
    const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
    const me = await actorFor("sara");
    await saveProfile(db, me, me.id, { stage: "high_school", trackId: qudurat.id, grade: 12 });
    const [row] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, me.id));
    expect(row).toMatchObject({ stage: "high_school", universityId: null, branchId: null, grade: 12 });

    const other = await actorFor("audit");
    await expect(
      saveProfile(db, other, me.id, { stage: "high_school", trackId: qudurat.id, grade: 11 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(saveProfile(db, me, me.id, { stage: "high_school", trackId: qudurat.id, grade: 9 })).rejects.toThrow();
  });

  it("reference data has the seeded universities with their branches", async () => {
    const ref = await getReferenceData(db);
    expect(ref.universities.length).toBeGreaterThanOrEqual(2);
    expect(ref.tracks.map((t) => t.slug)).toEqual(expect.arrayContaining(["qudurat", "tahsili"]));
    const [uqu] = await db.select().from(universities).where(eq(universities.slug, "umm-al-qura"));
    const brs = await db.select().from(branches).where(eq(branches.universityId, uqu.id));
    expect(ref.universities.find((u) => u.id === uqu.id)!.branches).toHaveLength(brs.length);
  });
});
