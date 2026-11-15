"use server";

import { getCurrentUser } from "@/server/auth/session";
import { loadAdminUsers } from "@/server/modules/users/controller/account.queries";
import { loadCourseEditor } from "@/server/modules/catalog/controller/catalog.queries";

export async function lookupUserByEmail(email: string) {
  const actor = await getCurrentUser();
  if (!actor) return null;
  const result = await loadAdminUsers(actor, { q: email.trim() });
  const found = result.items.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!found) return null;
  return { id: found.id, name: found.name, email: found.email };
}

export async function getCourseStaffList(courseId: string) {
  const actor = await getCurrentUser();
  if (!actor) return [];
  const editor = await loadCourseEditor(actor, courseId);
  return editor.staff;
}
