import type { Db } from "@/server/db/client";
import { can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { validateQuestion, type QuestionInput } from "@shared/quiz";
import { auditRepository } from "@/server/common/audit.repository";
import type { Executor } from "@/server/common/executor";
import { CourseRuleError } from "@/server/modules/catalog/service/courses.service";
import { assessmentsRepository as assessRepo } from "@/server/modules/assessments/repository/assessments.repository";
import { questionBankRepository as repo } from "@/server/modules/assessments/repository/question-bank.repository";
import { bankInput, bankItemIdsInput } from "@/server/modules/assessments/dto/question-bank.dto";

function assertCanUseBank(actor: Actor | null): Actor {
  if (!actor) throw new ForbiddenError("self");
  if (!can(actor, "courses.create") && !can(actor, "courses.manage_any")) {
    throw new ForbiddenError("courses.create");
  }
  return actor;
}

async function assertBankOwner(db: Executor, actor: Actor | null, bankId: string) {
  const user = assertCanUseBank(actor);
  const bank = await repo.findBankById(db, bankId);
  if (!bank) throw new CourseRuleError("not_found");
  if (bank.ownerId !== user.id && !can(user, "courses.manage_any")) {
    throw new ForbiddenError("courses.manage_any");
  }
  return { user, bank };
}

async function assertCanAuthorAssessment(db: Executor, actor: Actor | null, assessmentId: string) {
  if (!actor) throw new ForbiddenError("self");
  const a = await assessRepo.findById(db, assessmentId);
  if (!a) throw new CourseRuleError("not_found");
  if (!can(actor, "courses.manage_any")) {
    const role = await assessRepo.staffRole(db, a.courseId, actor.id);
    if (role !== "teacher") throw new ForbiddenError("courses.manage_any");
  }
  return { user: actor, assessment: a };
}

export async function listLinkableCourses(db: Db, actor: Actor | null) {
  const user = assertCanUseBank(actor);
  return can(user, "courses.manage_any") ? repo.listAllLinkableCourses(db) : repo.listStaffLinkableCourses(db, user.id);
}

export async function listMyBanks(db: Db, actor: Actor | null) {
  const user = assertCanUseBank(actor);
  const banks = can(user, "courses.manage_any")
    ? await repo.listAllBanks(db)
    : await repo.listBanksByOwner(db, user.id);
  const bankIds = banks.map((b) => b.id);
  const [links, items] = await Promise.all([repo.listBankCourses(db, bankIds), repo.listItemsByBanks(db, bankIds)]);

  const linksByBank = new Map<string, typeof links>();
  for (const l of links) {
    const arr = linksByBank.get(l.bankId) ?? [];
    arr.push(l);
    linksByBank.set(l.bankId, arr);
  }
  const itemsByBank = new Map<string, typeof items>();
  for (const it of items) {
    const arr = itemsByBank.get(it.bankId) ?? [];
    arr.push(it);
    itemsByBank.set(it.bankId, arr);
  }

  return banks.map((b) => ({
    ...b,
    courses: linksByBank.get(b.id) ?? [],
    items: itemsByBank.get(b.id) ?? [],
    itemCount: (itemsByBank.get(b.id) ?? []).length,
  }));
}

export async function getBankDetail(db: Db, actor: Actor | null, bankId: string) {
  const { bank } = await assertBankOwner(db, actor, bankId);
  const [courses, items] = await Promise.all([repo.listBankCourses(db, [bankId]), repo.listItemsByBank(db, bankId)]);
  return { bank, courses, items };
}

export async function saveBank(db: Db, actor: Actor | null, input: unknown, bankId?: string) {
  const user = assertCanUseBank(actor);
  const data = bankInput.parse(input);
  if (bankId) await assertBankOwner(db, user, bankId);

  return db.transaction(async (tx) => {
    const saved = bankId
      ? await repo.updateBank(tx, bankId, {
          titleAr: data.titleAr,
          titleEn: data.titleEn,
          descriptionAr: data.descriptionAr,
        })
      : await repo.insertBank(tx, {
          ownerId: user.id,
          titleAr: data.titleAr,
          titleEn: data.titleEn,
          descriptionAr: data.descriptionAr,
        });
    await repo.replaceBankCourses(tx, saved.id, data.courseIds);
    await auditRepository.insert(tx, {
      actorId: user.id,
      action: bankId ? "question_bank.update" : "question_bank.create",
      entity: "question_banks",
      entityId: saved.id,
      after: { titleAr: saved.titleAr, courseCount: data.courseIds.length },
    });
    return saved;
  });
}

export async function deleteBank(db: Db, actor: Actor | null, bankId: string) {
  const { user } = await assertBankOwner(db, actor, bankId);
  await db.transaction(async (tx) => {
    await repo.deleteBank(tx, bankId);
    await auditRepository.insert(tx, {
      actorId: user.id,
      action: "question_bank.delete",
      entity: "question_banks",
      entityId: bankId,
    });
  });
  return { deleted: true };
}

export async function saveBankItem(db: Db, actor: Actor | null, bankId: string, input: unknown, itemId?: string) {
  await assertBankOwner(db, actor, bankId);
  const q = validateQuestion(input as QuestionInput);

  if (itemId) {
    const existing = await repo.findItemById(db, itemId);
    if (!existing || existing.bankId !== bankId) throw new CourseRuleError("not_found");
    return repo.updateItem(db, itemId, q);
  }
  const position = await repo.nextPosition(db, bankId);
  return repo.insertItem(db, { bankId, position, ...q });
}

export async function deleteBankItem(db: Db, actor: Actor | null, itemId: string) {
  const existing = await repo.findItemById(db, itemId);
  if (!existing) throw new CourseRuleError("not_found");
  await assertBankOwner(db, actor, existing.bankId);
  await repo.deleteItem(db, itemId);
  return { deleted: true };
}

export async function importBankItems(db: Db, actor: Actor | null, bankId: string, rawItems: unknown[]) {
  const { user } = await assertBankOwner(db, actor, bankId);
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new CourseRuleError("invalid_reference");
  const validated = rawItems.slice(0, 200).map((item) => validateQuestion(item as QuestionInput));

  return db.transaction(async (tx) => {
    let pos = await repo.nextPosition(tx, bankId);
    const rows = await repo.insertItems(
      tx,
      validated.map((q) => ({ bankId, position: pos++, ...q })),
    );
    await auditRepository.insert(tx, {
      actorId: user.id,
      action: "question_bank.import",
      entity: "question_banks",
      entityId: bankId,
      after: { importedCount: rows.length },
    });
    return { count: rows.length };
  });
}

export async function importQuestionsToAssessment(
  db: Db,
  actor: Actor | null,
  assessmentId: string,
  rawItems: unknown[],
) {
  const { user, assessment } = await assertCanAuthorAssessment(db, actor, assessmentId);
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new CourseRuleError("invalid_reference");
  const validated = rawItems.slice(0, 200).map((item) => validateQuestion(item as QuestionInput));

  return db.transaction(async (tx) => {
    const existing = await assessRepo.questionsOf(tx, assessment.id);
    let pos = existing.reduce((m, q) => Math.max(m, q.position), 0) + 1;
    const inserted: string[] = [];
    for (const q of validated) {
      const row = await assessRepo.insertQuestion(tx, {
        assessmentId: assessment.id,
        position: pos++,
        ...q,
      });
      inserted.push(row.id);
    }
    await auditRepository.insert(tx, {
      actorId: user.id,
      action: "assessment.import_questions",
      entity: "assessments",
      entityId: assessment.id,
      after: { count: inserted.length },
    });
    return { count: inserted.length };
  });
}

export async function addBankItemsToAssessment(db: Db, actor: Actor | null, assessmentId: string, input: unknown) {
  const { user, assessment } = await assertCanAuthorAssessment(db, actor, assessmentId);
  const { itemIds } = bankItemIdsInput.parse(input);
  const bankItems = await repo.findItemsByIds(db, itemIds);
  if (bankItems.length === 0) throw new CourseRuleError("not_found");

  // Verify the actor owns or can manage every referenced bank.
  const bankIds = [...new Set(bankItems.map((i) => i.bankId))];
  for (const bId of bankIds) {
    await assertBankOwner(db, user, bId);
  }

  return db.transaction(async (tx) => {
    const existing = await assessRepo.questionsOf(tx, assessment.id);
    let pos = existing.reduce((m, q) => Math.max(m, q.position), 0) + 1;
    const inserted: string[] = [];
    for (const item of bankItems) {
      const row = await assessRepo.insertQuestion(tx, {
        assessmentId: assessment.id,
        position: pos++,
        type: item.type,
        promptEn: item.promptEn,
        promptAr: item.promptAr,
        data: item.data,
        answer: item.answer,
        explanationAr: item.explanationAr,
        points: item.points,
      });
      inserted.push(row.id);
    }
    await auditRepository.insert(tx, {
      actorId: user.id,
      action: "assessment.add_from_bank",
      entity: "assessments",
      entityId: assessment.id,
      after: { count: inserted.length, bankIds },
    });
    return { count: inserted.length };
  });
}
