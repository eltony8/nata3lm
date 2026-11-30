import { validateQuestion, type QuestionInput, type QuestionType } from "./quiz";

export type ParsedQuestionImport = {
  items: ReturnType<typeof validateQuestion>[];
  errors: { row: number; message: string }[];
};

const TEMPLATE_HEADERS = [
  "type",
  "points",
  "promptEn",
  "promptAr",
  "option1",
  "option2",
  "option3",
  "option4",
  "correct",
  "explanationAr",
];

const TEMPLATE_LABELS_AR = [
  "نوع السؤال (type)",
  "الدرجة (points)",
  "السؤال بالإنجليزي (promptEn)",
  "السؤال بالعربي (promptAr)",
  "الاختيار 1 / القالب (option1)",
  "الاختيار 2 (option2)",
  "الاختيار 3 (option3)",
  "الاختيار 4 (option4)",
  "الإجابة الصحيحة (correct)",
  "الشرح بالعربي (explanationAr)",
];

const SAMPLE_ROWS: string[][] = [
  [
    "single",
    "1",
    "What is the output of an AND gate when both inputs are 1?",
    "ما هو ناتج بوابة AND عندما يكون المدخلان 1؟",
    "0",
    "1",
    "Undefined",
    "Error",
    "2",
    "بوابة AND تعطي 1 فقط عندما تكون جميع المدخلات 1.",
  ],
  [
    "multiple",
    "2",
    "Which of the following are prime numbers?",
    "أي من الأعداد التالية أعداد أولية؟",
    "2",
    "3",
    "4",
    "5",
    "1,2,4",
    "الأعداد 2 و 3 و 5 أعداد أولية.",
  ],
  [
    "truefalse",
    "1",
    "HTTP is a stateless protocol.",
    "بروتوكول HTTP هو بروتوكول عديم الحالة.",
    "",
    "",
    "",
    "",
    "true",
    "نعم، كل طلب HTTP مستقل عن الطلبات السابقة.",
  ],
  [
    "order",
    "2",
    "Arrange the software lifecycle phases in order.",
    "رتب مراحل دورة حياة البرمجيات بالترتيب الصحيح.",
    "Requirements",
    "Design",
    "Implementation",
    "Testing",
    "1,2,3,4",
    "تبدأ بالمتطلبات ثم التصميم ثم التنفيذ وأخيراً الاختبار.",
  ],
  [
    "match",
    "2",
    "Match each protocol to its default port.",
    "صل كل بروتوكول برقم المنفذ الافتراضي الخاص به.",
    "HTTP::80",
    "HTTPS::443",
    "SSH::22",
    "",
    "",
    "كل بروتوكول يرتبط برقم المنفذ القياسي الخاص به.",
  ],
  [
    "fill",
    "1",
    "Complete the sentence.",
    "أكمل الجملة التالية.",
    "The capital of Egypt is ___",
    "",
    "",
    "",
    "Cairo | cairo",
    "القاهرة هي عاصمة مصر.",
  ],
  [
    "essay",
    "5",
    "Solve the equation 2x + 6 = 14 and show your steps.",
    "حل المعادلة 2x + 6 = 14 مع توضيح خطوات الحل (نص أو صورة).",
    "",
    "",
    "",
    "",
    "2x = 8 => x = 4",
    "اطرح 6 من الطرفين ثم اقسم على 2.",
  ],
];

const GUIDE_ROWS: string[][] = [
  ["نوع السؤال (type)", "شرح الاستخدام", "عمود option1..option4", "عمود الإجابة الصحيحة (correct)"],
  [
    "single",
    "اختيار واحد من متعدد (من 2 إلى 8 اختيارات)",
    "اكتب كل اختيار في عمود مستقل",
    "رقم الاختيار الصحيح (مثلاً 2)",
  ],
  ["multiple", "أكثر من اختيار صحيح", "اكتب كل اختيار في عمود مستقل", "أرقام الاختيارات الصحيحة مفصولة بفاصلة (1,2,4)"],
  ["truefalse", "سؤال صح أو غلط", "اتركها فارغة", "اكتب true أو false (أو صح / غلط)"],
  ["order", "ترتيب خطوات بالترتيب الصحيح", "اكتب الخطوات في الأعمدة بالترتيب", "اتركه فارغاً أو اكتب 1,2,3,4"],
  ["match", "توصيل عنصرين", "اكتب كل زوج بصيغة عنصر::مقابل (مثل HTTP::80)", "اتركه فارغاً"],
  ["fill", "أكمل الفراغ", "اكتب الجملة وبها ___ في عمود option1", "الإجابات المقبولة مفصولة بـ | (مثل Cairo | cairo)"],
  ["essay", "سؤال مقالي / مسألة (يجيب الطالب نصياً أو يرفع صورة)", "اتركها فارغة", "نموذج الإجابة الاختياري للمدرس"],
];

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xmlRow(cells: string[], styleId?: string): string {
  const sAttr = styleId ? ` ss:StyleID="${styleId}"` : "";
  const cellXml = cells
    .map((c) => {
      const isNum = styleId !== "Header" && styleId !== "Title" && /^\d+$/.test(c.trim());
      const type = isNum ? "Number" : "String";
      return `<Cell${sAttr}><Data ss:Type="${type}">${xmlEscape(c)}</Data></Cell>`;
    })
    .join("");
  return `<Row>${cellXml}</Row>`;
}

/**
 * Generates a styled Excel Workbook (.xls SpreadsheetML XML) that opens cleanly in Microsoft Excel
 * and Google Sheets with separate formatted columns, Arabic RTL support, and a Guide worksheet.
 */
export function generateQuestionExcelTemplate(): string {
  const colWidths = [90, 70, 210, 210, 140, 140, 140, 140, 140, 220];
  const colsXml = colWidths.map((w) => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`).join("");
  const guideColsXml = [110, 260, 260, 260].map((w) => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Tajawal" ss:Size="11" ss:Color="#1A2421"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#145345"/>
   </Borders>
   <Font ss:FontName="Tajawal" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1F6F5B" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="SubHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Consolas" ss:Size="9" ss:Color="#475569"/>
   <Interior ss:Color="#E6F4EA" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Cell">
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
 </Styles>
 <Worksheet ss:Name="الأسئلة (Questions)" ss:RightToLeft="1">
  <Table>
   ${colsXml}
   ${xmlRow(TEMPLATE_LABELS_AR, "Header")}
   ${xmlRow(TEMPLATE_HEADERS, "SubHeader")}
   ${SAMPLE_ROWS.map((r) => xmlRow(r, "Cell")).join("\n   ")}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <FreezePanes/>
   <FrozenNoSplit/>
   <SplitHorizontal>2</SplitHorizontal>
   <TopRowBottomPane>2</TopRowBottomPane>
  </WorksheetOptions>
 </Worksheet>
 <Worksheet ss:Name="التعليمات (Guide)" ss:RightToLeft="1">
  <Table>
   ${guideColsXml}
   ${xmlRow(GUIDE_ROWS[0], "Header")}
   ${GUIDE_ROWS.slice(1)
     .map((r) => xmlRow(r, "Cell"))
     .join("\n   ")}
  </Table>
 </Worksheet>
</Workbook>`;
}

/** Backwards-compatible alias returning CSV (comma-separated) if needed by scripts. */
export function generateQuestionCsvTemplate(): string {
  const csvEscape = (cell: string) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
  const lines = [TEMPLATE_HEADERS.join(","), ...SAMPLE_ROWS.map((row) => row.map(csvEscape).join(","))];
  return `\uFEFF${lines.join("\r\n")}`;
}

function xmlUnescape(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseSpreadsheetXmlRows(xml: string): string[][] {
  // Only read the first Worksheet so the Guide tab isn't imported as questions.
  const firstSheetMatch = xml.match(/<Worksheet[\s\S]*?<\/Worksheet>/i);
  const sheetXml = firstSheetMatch ? firstSheetMatch[0] : xml;
  const rows: string[][] = [];
  const rowMatches = sheetXml.matchAll(/<Row\b[^>]*>([\s\S]*?)<\/Row>/gi);
  for (const rm of rowMatches) {
    const row: string[] = [];
    let colCursor = 0;
    const cellMatches = rm[1].matchAll(/<Cell\b([^>]*)>([\s\S]*?)<\/Cell>/gi);
    for (const cm of cellMatches) {
      const idxMatch = cm[1].match(/ss:Index="(\d+)"/i);
      if (idxMatch) {
        const target = Number(idxMatch[1]) - 1;
        while (colCursor < target) {
          row.push("");
          colCursor++;
        }
      }
      const dataMatch = cm[2].match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
      row.push(dataMatch ? xmlUnescape(dataMatch[1]).trim() : "");
      colCursor++;
    }
    if (row.some((c) => c !== "")) rows.push(row);
  }
  return rows;
}

/** Detects comma, semicolon, or tab delimiter and parses RFC-4180 rows. */
function parseDelimitedRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const delimiter = firstLine.includes("\t")
    ? "\t"
    : firstLine.split(";").length > firstLine.split(",").length
      ? ";"
      : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function splitPipes(raw: string): string[] {
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIndexes(raw: string, maxLen: number): number[] {
  return raw
    .split(/[,،]+/)
    .map((s) => Number(s.trim()) - 1)
    .filter((n) => Number.isInteger(n) && n >= 0 && n < maxLen);
}

/** Parses Excel XML (.xls), CSV (comma or semicolon), or TSV into `validateQuestion`-verified items. */
export function parseQuestionCsv(fileText: string): ParsedQuestionImport {
  const trimmed = fileText.trim();
  const isXml = trimmed.startsWith("<?xml") || trimmed.startsWith("<Workbook");
  const rawRows = isXml ? parseSpreadsheetXmlRows(fileText) : parseDelimitedRows(fileText);

  if (rawRows.length === 0) {
    return { items: [], errors: [{ row: 1, message: "الملف فارغ" }] };
  }

  // Skip optional Arabic label row if followed by the machine header row (`type`, `promptEn`, ...).
  let headerIdx = -1;
  for (let r = 0; r < Math.min(3, rawRows.length); r++) {
    const lower = rawRows[r].map((c) => c.trim().toLowerCase());
    if (lower.includes("type") && lower.includes("prompten")) {
      headerIdx = r;
      break;
    }
  }

  const hasHeader = headerIdx >= 0;
  const startIdx = hasHeader ? headerIdx + 1 : 0;
  const header = hasHeader ? rawRows[headerIdx].map((c) => c.trim().toLowerCase()) : [];

  const optionCols = hasHeader ? header.map((h, i) => (/^option\d+$/.test(h) ? i : -1)).filter((i) => i >= 0) : [];

  const colIdx = {
    type: hasHeader ? header.indexOf("type") : 0,
    points: hasHeader ? header.indexOf("points") : 1,
    promptEn: hasHeader ? header.indexOf("prompten") : 2,
    promptAr: hasHeader ? header.indexOf("promptar") : 3,
    options: hasHeader ? header.indexOf("options") : 4,
    correct: hasHeader ? header.indexOf("correct") : 5,
    explanationAr: hasHeader ? header.indexOf("explanationar") : 6,
  };

  const items: ReturnType<typeof validateQuestion>[] = [];
  const errors: { row: number; message: string }[] = [];

  for (let i = startIdx; i < rawRows.length; i++) {
    const row = rawRows[i];
    const rowNum = i + 1;
    const get = (idx: number) => (idx >= 0 ? (row[idx] ?? "").trim() : "");

    const rawType = get(colIdx.type).toLowerCase() as QuestionType;
    // Skip Arabic label header row if someone uploaded without machine header
    if (rawType.includes("نوع السؤال")) continue;

    const points = Number(get(colIdx.points) || "1");
    const promptEn = get(colIdx.promptEn);
    const promptAr = get(colIdx.promptAr) || promptEn;
    const columnOptions = optionCols.length > 0 ? optionCols.map((idx) => get(idx)).filter(Boolean) : [];
    const optionsRaw = columnOptions.length > 0 ? columnOptions.join(" | ") : get(colIdx.options);
    const correctRaw = get(colIdx.correct);
    const explanationAr = get(colIdx.explanationAr) || "—";

    try {
      let data: unknown = {};
      let answer: unknown;

      switch (rawType) {
        case "single": {
          const opts = columnOptions.length > 0 ? columnOptions : splitPipes(optionsRaw);
          data = { options: opts };
          const idx = Number(correctRaw) - 1;
          if (Number.isInteger(idx) && idx >= 0 && idx < opts.length) {
            answer = idx;
          } else {
            const byText = opts.findIndex((o) => o.toLowerCase() === correctRaw.toLowerCase());
            answer = byText >= 0 ? byText : 0;
          }
          break;
        }
        case "multiple": {
          const opts = columnOptions.length > 0 ? columnOptions : splitPipes(optionsRaw);
          data = { options: opts };
          answer = parseIndexes(correctRaw, opts.length);
          break;
        }
        case "truefalse": {
          data = {};
          const norm = correctRaw.toLowerCase();
          answer = norm === "true" || norm === "1" || norm === "صح" || norm === "yes";
          break;
        }
        case "order": {
          const itemsList = columnOptions.length > 0 ? columnOptions : splitPipes(optionsRaw);
          data = { items: itemsList };
          const idxs = correctRaw ? parseIndexes(correctRaw, itemsList.length) : itemsList.map((_, k) => k);
          answer = idxs.length === itemsList.length ? idxs : itemsList.map((_, k) => k);
          break;
        }
        case "match": {
          const rawPairs = columnOptions.length > 0 ? columnOptions : splitPipes(optionsRaw);
          const pairs = rawPairs.map((pair) => {
            const [l, r] = pair.split("::").map((s) => s.trim());
            return { l: l ?? "", r: r ?? "" };
          });
          const left = pairs.map((p) => p.l).filter(Boolean);
          const right = pairs.map((p) => p.r).filter(Boolean);
          data = { left, right };
          answer = correctRaw ? parseIndexes(correctRaw, right.length) : left.map((_, k) => k);
          break;
        }
        case "fill": {
          data = { template: columnOptions[0] ?? optionsRaw };
          answer = splitPipes(correctRaw);
          break;
        }
        case "essay": {
          data = { allowText: true, allowImage: true };
          answer = correctRaw;
          break;
        }
        default:
          throw new Error(`نوع السؤال غير معروف: "${rawType}"`);
      }

      const payload: QuestionInput = {
        type: rawType,
        promptEn,
        promptAr,
        explanationAr,
        points: Number.isFinite(points) && points >= 1 ? Math.round(points) : 1,
        data,
        answer,
      };
      items.push(validateQuestion(payload));
    } catch (err) {
      errors.push({
        row: rowNum,
        message: err instanceof Error ? err.message : "بيانات السطر غير صالحة",
      });
    }
  }

  return { items, errors };
}
