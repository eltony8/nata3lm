import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as loyalty from "@/server/services/loyalty.service";
import { getSetting } from "@/server/services/settings.service";

/** Request-time (per user): render inside <Suspense>. */
export const loadMyRewards = (user: CurrentUser) => loyalty.getMyRewards(db(), user);
export const loadLeaderboard = (limit?: number) => loyalty.leaderboard(db(), limit);
export const loadStudentPoints = (user: CurrentUser, userId: string) => loyalty.getStudentPoints(db(), user, userId);
export const loadLoyaltySettings = () => getSetting(db(), "loyalty");
