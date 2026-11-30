import { describe, expect, it } from "vitest";
import {
  generateQuestionCsvTemplate,
  generateQuestionExcelTemplate,
  parseQuestionCsv,
} from "../../shared/question-template";

describe("question Excel & CSV template parser", () => {
  it("generates a formatted Excel XML template (.xls) whose rows parse and validate cleanly", () => {
    const xls = generateQuestionExcelTemplate();
    expect(xls).toContain("urn:schemas-microsoft-com:office:spreadsheet");
    const parsed = parseQuestionCsv(xls);
    expect(parsed.errors).toEqual([]);
    expect(parsed.items.length).toBe(7);
    expect(parsed.items.map((i) => i.type)).toEqual([
      "single",
      "multiple",
      "truefalse",
      "order",
      "match",
      "fill",
      "essay",
    ]);
  });

  it("also parses comma and semicolon CSVs cleanly", () => {
    const csv = generateQuestionCsvTemplate();
    const parsed = parseQuestionCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.items.length).toBe(7);

    const semicolonCsv = [
      "type;points;promptEn;promptAr;option1;option2;option3;option4;correct;explanationAr",
      "single;1;What is 2+2?;كم 2+2؟;3;4;5;;2;أربعة",
      "essay;5;Prove x=1;أثبت أن x=1;;;;;x=1;خطوات الحل",
    ].join("\n");
    const semiParsed = parseQuestionCsv(semicolonCsv);
    expect(semiParsed.errors).toEqual([]);
    expect(semiParsed.items.length).toBe(2);
    expect(semiParsed.items[1].type).toBe("essay");
  });

  it("reports row-level errors without dropping valid rows", () => {
    const csv = [
      "type,points,promptEn,promptAr,option1,option2,correct,explanationAr",
      "single,1,Valid question,سؤال صحيح,A,B,2,شرح",
      "unknown,1,Bad type,نوع غلط,A,B,1,شرح",
    ].join("\n");
    const parsed = parseQuestionCsv(csv);
    expect(parsed.items.length).toBe(1);
    expect(parsed.errors.length).toBe(1);
    expect(parsed.errors[0].row).toBe(3);
  });
});
