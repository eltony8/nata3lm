import type {
  Lesson,
  NotificationItem,
  Quiz,
  Subject,
  Track,
  University,
  User,
  WalletSummary,
} from '@/types/domain';

export const demoUser: User = {
  id: 'usr_demo_01',
  name: 'سارة العتيبي',
  email: 'sara@nata3lm.edu.sa',
  role: 'student',
  universityId: 'uni_ksu',
  trackId: 'trk_cs',
  avatarInitials: 'سع',
};

export const demoUniversities: University[] = [
  {
    id: 'uni_ksu',
    slug: 'ksu',
    name: { ar: 'جامعة الملك سعود', en: 'King Saud University' },
    city: { ar: 'الرياض', en: 'Riyadh' },
  },
  {
    id: 'uni_kfupm',
    slug: 'kfupm',
    name: { ar: 'جامعة الملك فهد للبترول والمعادن', en: 'KFUPM' },
    city: { ar: 'الظهران', en: 'Dhahran' },
  },
  {
    id: 'uni_kau',
    slug: 'kau',
    name: { ar: 'جامعة الملك عبدالعزيز', en: 'King Abdulaziz University' },
    city: { ar: 'جدة', en: 'Jeddah' },
  },
];

export const demoTracks: Track[] = [
  {
    id: 'trk_cs',
    universityId: 'uni_ksu',
    name: { ar: 'علوم الحاسب', en: 'Computer Science' },
    degree: { ar: 'بكالوريوس', en: 'B.Sc.' },
  },
  {
    id: 'trk_se',
    universityId: 'uni_ksu',
    name: { ar: 'هندسة البرمجيات', en: 'Software Engineering' },
    degree: { ar: 'بكالوريوس', en: 'B.Sc.' },
  },
  {
    id: 'trk_math',
    universityId: 'uni_kfupm',
    name: { ar: 'الرياضيات التطبيقية', en: 'Applied Mathematics' },
    degree: { ar: 'بكالوريوس', en: 'B.Sc.' },
  },
  {
    id: 'trk_med',
    universityId: 'uni_kau',
    name: { ar: 'السنة التحضيرية الصحية', en: 'Health Preparatory Year' },
    degree: { ar: 'تحضيري', en: 'Prep Year' },
  },
];

export const demoSubjects: Subject[] = [
  {
    id: 'sub_csc111',
    code: 'CSC 111',
    universityId: 'uni_ksu',
    trackId: 'trk_cs',
    title: { ar: 'مقدمة في البرمجة بلغة جافا', en: 'Introduction to Programming (Java)' },
    description: {
      ar: 'أساسيات الخوارزميات، المتغيرات، الجمل الشرطية، الحلقات، والبرمجة الكائنية مع حلول اختبارات سابقة.',
      en: 'Core algorithms, control flow, loops, OOP fundamentals, and past exam walkthroughs.',
    },
    instructorName: { ar: 'د. عمر الشهري', en: 'Dr. Omar Al-Shehri' },
    priceHalalas: 14900,
    lessonsCount: 3,
    quizzesCount: 1,
    durationMinutes: 64,
    isEnrolled: true,
    progressPercent: 67,
    rating: 4.9,
  },
  {
    id: 'sub_csc212',
    code: 'CSC 212',
    universityId: 'uni_ksu',
    trackId: 'trk_se',
    title: { ar: 'تراكيب البيانات والخوارزميات', en: 'Data Structures & Algorithms' },
    description: {
      ar: 'القوائم المترابطة، المكدسات، الأشجار الثنائية، الجداول التجزئية، وتحليل التعقيد الزمني.',
      en: 'Linked lists, stacks, binary trees, hash tables, and Big-O complexity analysis.',
    },
    instructorName: { ar: 'م. نورة القحطاني', en: 'Eng. Noura Al-Qahtani' },
    priceHalalas: 19900,
    lessonsCount: 2,
    quizzesCount: 1,
    durationMinutes: 48,
    isEnrolled: true,
    progressPercent: 50,
    rating: 4.8,
  },
  {
    id: 'sub_math101',
    code: 'MATH 101',
    universityId: 'uni_kfupm',
    trackId: 'trk_math',
    title: { ar: 'التفاضل والتكامل 1', en: 'Calculus I' },
    description: {
      ar: 'النهايات، الاتصال، المشتقات وتطبيقاتها مع شروحات مكثفة لأسئلة المياجر.',
      en: 'Limits, continuity, derivatives, and intensive major exam problem solving.',
    },
    instructorName: { ar: 'أ. فيصل الدوسري', en: 'Faisal Al-Dosari' },
    priceHalalas: 17900,
    lessonsCount: 2,
    quizzesCount: 1,
    durationMinutes: 52,
    isEnrolled: false,
    progressPercent: 0,
    rating: 4.7,
  },
  {
    id: 'sub_bio101',
    code: 'BIO 101',
    universityId: 'uni_kau',
    trackId: 'trk_med',
    title: { ar: 'بيولوجيا الخلية والوراثة', en: 'Cell Biology & Genetics' },
    description: {
      ar: 'تركيب الخلية، الانقسام الخلوي، والوراثة الجزيئية بأسلوب مبسط مع خرائط ذهنية.',
      en: 'Cell structure, mitosis/meiosis, and molecular genetics with visual mind maps.',
    },
    instructorName: { ar: 'د. ريم الحربي', en: 'Dr. Reem Al-Harbi' },
    priceHalalas: 0,
    lessonsCount: 1,
    quizzesCount: 1,
    durationMinutes: 25,
    isEnrolled: false,
    progressPercent: 0,
    rating: 4.9,
  },
];

const SAMPLE_VIDEO = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

export const demoLessons: Lesson[] = [
  {
    id: 'les_01',
    subjectId: 'sub_csc111',
    order: 1,
    title: { ar: 'المتغيرات وأنواع البيانات في جافا', en: 'Variables & Primitive Types in Java' },
    summary: {
      ar: 'تعرف على أنواع البيانات الأساسية، التحويل بينها، وأفضل الممارسات في كتابة الكود النظيف.',
      en: 'Learn primitive data types, type casting, and clean variable naming practices.',
    },
    durationMinutes: 18,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: true,
    isFreePreview: true,
    attachments: [
      {
        id: 'att_01',
        title: { ar: 'ملخص المحاضرة الأولى (PDF)', en: 'Lecture 1 Summary Slides (PDF)' },
        fileType: 'pdf',
        sizeLabel: '1.4 MB',
        url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      },
      {
        id: 'att_02',
        title: { ar: 'تمارين عملية مع الحلول', en: 'Practice Worksheet & Solutions' },
        fileType: 'sheet',
        sizeLabel: '620 KB',
        url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      },
    ],
    questions: [
      {
        id: 'qa_01',
        authorName: 'عبدالله السبيعي',
        createdAt: '2026-11-20',
        question: 'ما الفرق بين int و long عند تخزين أرقام كبيرة؟',
        answer: 'النوع int يشغل 32 بت بينما long يشغل 64 بت، ونستخدم L في نهاية الرقم عند تعريف long.',
        answeredBy: 'د. عمر الشهري',
      },
    ],
  },
  {
    id: 'les_02',
    subjectId: 'sub_csc111',
    order: 2,
    title: { ar: 'الحلقات التكرارية (For & While)', en: 'Iteration Loops (For & While)' },
    summary: {
      ar: 'شرح متى نستخدم for ومتى نستخدم while مع تجنب الحلقات اللانهائية.',
      en: 'When to use for vs while loops and how to avoid infinite loops.',
    },
    durationMinutes: 24,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: true,
    isFreePreview: false,
    attachments: [
      {
        id: 'att_03',
        title: { ar: 'أمثلة الحلقات الجاهزة', en: 'Loop Code Snippets' },
        fileType: 'code',
        sizeLabel: '18 KB',
        url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      },
    ],
    questions: [],
  },
  {
    id: 'les_03',
    subjectId: 'sub_csc111',
    order: 3,
    title: { ar: 'مقدمة في البرمجة الكائنية (OOP)', en: 'Intro to Object-Oriented Programming' },
    summary: {
      ar: 'بناء الكلاسات والكائنات والمُنشئات (Constructors) مع مثال عملي كامل.',
      en: 'Designing classes, objects, and constructors with a complete hands-on example.',
    },
    durationMinutes: 22,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: false,
    isFreePreview: false,
    attachments: [],
    questions: [],
  },
  {
    id: 'les_04',
    subjectId: 'sub_csc212',
    order: 1,
    title: { ar: 'تحليل التعقيد الزمني Big-O', en: 'Big-O Time Complexity Analysis' },
    summary: {
      ar: 'كيف تحسب كفاءة الخوارزمية خطوة بخطوة في اختبارات المقابلات والجامعة.',
      en: 'Step-by-step asymptotic analysis for exams and technical interviews.',
    },
    durationMinutes: 26,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: true,
    isFreePreview: true,
    attachments: [],
    questions: [],
  },
  {
    id: 'les_05',
    subjectId: 'sub_csc212',
    order: 2,
    title: { ar: 'الأشجار الثنائية والبحث (BST)', en: 'Binary Search Trees (BST)' },
    summary: {
      ar: 'عمليات الإدراج والحذف والبحث في الأشجار الثنائية.',
      en: 'Insertion, deletion, and traversal in Binary Search Trees.',
    },
    durationMinutes: 22,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: false,
    isFreePreview: false,
    attachments: [],
    questions: [],
  },
  {
    id: 'les_06',
    subjectId: 'sub_math101',
    order: 1,
    title: { ar: 'النهايات وقوانينها الأساسية', en: 'Limits & Limit Laws' },
    summary: {
      ar: 'حساب النهايات جبرياً وبيانياً وحالات عدم التعيين.',
      en: 'Evaluating limits algebraically and resolving indeterminate forms.',
    },
    durationMinutes: 28,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: false,
    isFreePreview: true,
    attachments: [],
    questions: [],
  },
  {
    id: 'les_07',
    subjectId: 'sub_bio101',
    order: 1,
    title: { ar: 'العضيات الخلوية ووظائفها', en: 'Cell Organelles & Functions' },
    summary: {
      ar: 'مقارنة شاملة بين الخلية الحيوانية والنباتية.',
      en: 'Comprehensive comparison between plant and animal cells.',
    },
    durationMinutes: 25,
    videoUrl: SAMPLE_VIDEO,
    isCompleted: false,
    isFreePreview: true,
    attachments: [],
    questions: [],
  },
];

export const demoQuizzes: Quiz[] = [
  {
    id: 'quiz_csc111_1',
    subjectId: 'sub_csc111',
    title: { ar: 'الاختبار القصير الأول — أساسيات جافا', en: 'Quiz 1 — Java Fundamentals' },
    kind: 'quiz',
    durationMinutes: 15,
    passingPercent: 60,
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: {
          ar: 'أيّ من أنواع البيانات التالية يُستخدم لتخزين قيمة منطقية (صح أو خطأ) في جافا؟',
          en: 'Which primitive type stores a true/false value in Java?',
        },
        points: 5,
        choices: [
          { id: 'c1', label: { ar: 'int', en: 'int' } },
          { id: 'c2', label: { ar: 'boolean', en: 'boolean' } },
          { id: 'c3', label: { ar: 'double', en: 'double' } },
          { id: 'c4', label: { ar: 'char', en: 'char' } },
        ],
        correctChoiceId: 'c2',
      },
      {
        id: 'q2',
        type: 'true_false',
        prompt: {
          ar: 'الحلقة do-while تنفذ الكود بداخلها مرة واحدة على الأقل حتى لو كان الشرط خاطئاً.',
          en: 'A do-while loop executes its body at least once even if the condition is false.',
        },
        points: 5,
        choices: [
          { id: 'tf_true', label: { ar: 'صح', en: 'True' } },
          { id: 'tf_false', label: { ar: 'خطأ', en: 'False' } },
        ],
        correctChoiceId: 'tf_true',
      },
      {
        id: 'q3',
        type: 'essay',
        prompt: {
          ar: 'اكتب دالة بلغة جافا تحسب مجموع الأرقام من 1 إلى N، أو أرفق صورة حلك اليدوي.',
          en: 'Write a Java method that computes the sum from 1 to N, or upload a photo of your handwritten solution.',
        },
        points: 10,
      },
    ],
  },
  {
    id: 'quiz_csc212_1',
    subjectId: 'sub_csc212',
    title: { ar: 'اختبار تراكيب البيانات', en: 'Data Structures Checkpoint' },
    kind: 'midterm',
    durationMinutes: 20,
    passingPercent: 60,
    questions: [
      {
        id: 'q21',
        type: 'mcq',
        prompt: {
          ar: 'ما التعقيد الزمني لعملية البحث الثنائي (Binary Search) في مصفوفة مرتبة؟',
          en: 'What is the time complexity of Binary Search on a sorted array?',
        },
        points: 10,
        choices: [
          { id: 'c1', label: { ar: 'O(n)', en: 'O(n)' } },
          { id: 'c2', label: { ar: 'O(log n)', en: 'O(log n)' } },
          { id: 'c3', label: { ar: 'O(n²)', en: 'O(n²)' } },
        ],
        correctChoiceId: 'c2',
      },
    ],
  },
];

export const demoWallet: WalletSummary = {
  balanceHalalas: 7500,
  points: 340,
  transactions: [
    {
      id: 'tx_01',
      kind: 'redeem',
      amountHalalas: 20000,
      title: { ar: 'شحن رصيد بكود تفعيل', en: 'Voucher Code Redemption' },
      createdAt: '2026-11-18',
    },
    {
      id: 'tx_02',
      kind: 'debit',
      amountHalalas: 14900,
      title: { ar: 'اشتراك مقرر CSC 111', en: 'Enrolled in CSC 111' },
      createdAt: '2026-11-19',
    },
    {
      id: 'tx_03',
      kind: 'credit',
      amountHalalas: 2400,
      title: { ar: 'مكافأة إحالة صديق', en: 'Referral Bonus Credit' },
      createdAt: '2026-11-21',
    },
  ],
};

export const demoNotifications: NotificationItem[] = [
  {
    id: 'not_01',
    title: { ar: 'تم نشر درس جديد في CSC 111', en: 'New Lesson Published in CSC 111' },
    body: {
      ar: 'الدرس الثالث: مقدمة في البرمجة الكائنية متاح الآن للمشاهدة.',
      en: 'Lesson 3: Intro to Object-Oriented Programming is now live.',
    },
    createdAt: '2026-11-24',
    isRead: false,
    category: 'course',
  },
  {
    id: 'not_02',
    title: { ar: 'تذكير باختبار تراكيب البيانات', en: 'Data Structures Quiz Reminder' },
    body: {
      ar: 'لا تنسَ إكمال الاختبار التجريبي قبل نهاية الأسبوع.',
      en: 'Remember to complete the practice checkpoint before the weekend.',
    },
    createdAt: '2026-11-22',
    isRead: true,
    category: 'exam',
  },
];
