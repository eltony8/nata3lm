import type { LeaderboardEntryDto, LoyaltyEventDto } from "@/server/modules/loyalty/dto/loyalty.dto";
import type { LeaderboardRow, LoyaltyEventRow } from "@/server/modules/loyalty/repository/loyalty.repository";

/** Loyalty rows → DTOs. Only public fields leave the server (no emails on the leaderboard: PDPL). */
export const loyaltyMapper = {
  toEvent(row: LoyaltyEventRow): LoyaltyEventDto {
    return {
      id: row.id,
      points: row.points,
      reason: row.reason,
      ref: row.ref,
      note: row.note,
      createdAt: row.createdAt,
    };
  },

  toLeaderboardEntry(row: LeaderboardRow, index: number): LeaderboardEntryDto {
    return {
      rank: index + 1,
      userId: row.userId,
      firstName: row.name.split(" ")[0] || row.name,
      universityAr: row.universityAr,
      universityEn: row.universityEn,
      points: row.lifetime,
    };
  },
};
