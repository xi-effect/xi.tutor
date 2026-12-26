import {
  emptyHomeworkContent,
  type HomeworkContent,
  type HomeworkQuestion,
} from 'modules.homework';
import type {
  HomeworkAttempt,
  HomeworkClassroom,
  HomeworkItem,
  HomeworkStudent,
  HomeworkTarget,
} from './types';

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const person = (id: string, name: string): HomeworkStudent => ({ id, name });

const anna = person('s-anna', 'Анна Смирнова');
const mikhail = person('s-mikhail', 'Михаил Иванов');
const maria = person('s-maria', 'Мария Волкова');
const ilya = person('s-ilya', 'Илья Кузнецов');
const kate = person('s-kate', 'Екатерина Орлова');
const peter = person('s-peter', 'Пётр Васильев');
const alisa = person('s-alisa', 'Алиса Никитина');
const gleb = person('s-gleb', 'Глеб Романов');
const sonya = person('s-sonya', 'Софья Павлова');
const nikita = person('s-nikita', 'Никита Егоров');
const eva = person('s-eva', 'Ева Соколова');
const olga = person('s-olga', 'Ольга Крылова');
const timur = person('s-timur', 'Тимур Алиев');
const vera = person('s-vera', 'Вера Медведева');
const lev = person('s-lev', 'Лев Баранов');
const dasha = person('s-dasha', 'Дарья Котова');
const mark = person('s-mark', 'Марк Андреев');
const polina = person('s-polina', 'Полина Сергеева');
const ivan = person('s-ivan', 'Иван Петров');
const alexey = person('s-alexey', 'Алексей Сидоров');
const dmitry = person('s-dmitry', 'Дмитрий Козлов');

const LARGE_NAMES = [
  'Александр Петров',
  'Елизавета Новикова',
  'Дмитрий Соколов',
  'Полина Морозова',
  'Артём Волков',
  'София Лебедева',
  'Иван Козлов',
  'Алина Кузьмина',
  'Кирилл Зайцев',
  'Виктория Павлова',
  'Никита Семёнов',
  'Дарья Фролова',
  'Егор Михайлов',
  'Ксения Белова',
  'Роман Орлов',
  'Арина Егорова',
];

const largeStudents = LARGE_NAMES.map((name, index) => person(`s-large-${index + 1}`, name));

const mathMembers = [ilya, kate, peter, alisa, gleb, sonya, nikita, eva];
const physicsMembers = [olga, timur, vera];
const egeMembers = [lev, dasha, mark, polina];

const cabinet = (
  id: string,
  name: string,
  kind: HomeworkClassroom['kind'],
  members: HomeworkStudent[],
): HomeworkClassroom => ({
  id,
  name,
  kind,
  memberIds: members.map((member) => member.id),
});

export const directoryClassrooms: HomeworkClassroom[] = [
  cabinet('c-anna', 'Анна Смирнова', 'individual', [anna]),
  cabinet('c-mikhail', 'Михаил Иванов', 'individual', [mikhail]),
  cabinet('c-maria', 'Мария Волкова', 'individual', [maria]),
  cabinet('c-math', 'Математика · 11 класс', 'group', mathMembers),
  cabinet('c-physics', 'Физика · 10 класс', 'group', physicsMembers),
  cabinet('c-ege', 'Подготовка к ЕГЭ', 'group', egeMembers),
  cabinet('c-algebra', 'Алгебра · 9 класс', 'group', largeStudents),
  cabinet('c-quad', 'Квадратные уравнения · группа', 'group', [maria, ivan, anna, alexey, dmitry]),
];

export const directoryStudents = [
  anna,
  mikhail,
  maria,
  ivan,
  alexey,
  dmitry,
  ...mathMembers,
  ...physicsMembers,
  ...egeMembers,
  ...largeStudents,
];

const makeContent = (
  prefix: string,
  count: number,
  manualCount = 0,
  minutes: number | null = null,
): HomeworkContent => ({
  ...emptyHomeworkContent(),
  estimatedMinutes: minutes,
  questions: Array.from({ length: count }, (_, index): HomeworkQuestion => ({
    id: `${prefix}-q${index + 1}`,
    type: index < manualCount ? 'long_text' : 'short_text',
    promptHtml:
      index < manualCount
        ? '<p>Объясните ход решения задания № ' + (index + 1) + '.</p>'
        : '<p>Запишите ответ на задание № ' + (index + 1) + '.</p>',
    required: true,
    options: [],
    correctAnswer: index < manualCount ? '' : String(index + 1),
  })),
});

const q = (
  id: string,
  type: HomeworkQuestion['type'],
  prompt: string,
  extra: Partial<HomeworkQuestion> = {},
): HomeworkQuestion => ({
  id,
  type,
  promptHtml: `<p>${prompt}</p>`,
  required: extra.required ?? true,
  options: extra.options ?? [],
  correctAnswer: extra.correctAnswer ?? '',
  alternatives: extra.alternatives,
  maxScore: extra.maxScore,
});

const target = (
  id: string,
  classroomId: string,
  people: HomeworkStudent[],
  dueAt: string | null,
  schedule?: { opensAt?: string | null; closesAt?: string | null },
): HomeworkTarget => ({
  id,
  classroomId,
  studentIds: people.map((entry) => entry.id),
  opensAt: schedule?.opensAt ?? null,
  closesAt: schedule?.closesAt ?? null,
  dueAt,
});

const submitted = (
  id: string,
  student: HomeworkStudent,
  classroomId: string,
  filled: number,
  submittedAt: string,
  manualReviewCount: number,
  extra?: Partial<HomeworkAttempt>,
): HomeworkAttempt => ({
  id,
  studentId: student.id,
  classroomId,
  startedAt: new Date(Date.parse(submittedAt) - 3_600_000).toISOString(),
  submittedAt,
  answersFilled: filled,
  manualReviewCount,
  reviewedAt: manualReviewCount === 0 ? submittedAt : null,
  timerFinished: false,
  editingLocked: false,
  ...extra,
});

const started = (
  id: string,
  student: HomeworkStudent,
  classroomId: string,
  filled: number,
  startedAt: string,
  extra?: Partial<HomeworkAttempt>,
): HomeworkAttempt => ({
  id,
  studentId: student.id,
  classroomId,
  startedAt,
  submittedAt: null,
  answersFilled: filled,
  manualReviewCount: 0,
  reviewedAt: null,
  timerFinished: false,
  editingLocked: false,
  ...extra,
});

const assignment = (fields: {
  id: string;
  title: string;
  description?: string;
  content: HomeworkContent;
  targets: HomeworkTarget[];
  attempts?: HomeworkAttempt[];
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}): HomeworkItem => {
  const classroomIds = new Set(fields.targets.map((entry) => entry.classroomId));
  const studentIds = new Set(fields.targets.flatMap((entry) => entry.studentIds));

  return {
    id: fields.id,
    kind: 'assignment',
    archived: fields.archived ?? false,
    title: fields.title,
    description: fields.description ?? '',
    content: fields.content,
    classrooms: directoryClassrooms.filter((entry) => classroomIds.has(entry.id)),
    students: directoryStudents.filter((entry) => studentIds.has(entry.id)),
    targets: fields.targets,
    attempts: (fields.attempts ?? []).map((attempt) => ({
      ...attempt,
      values:
        attempt.values ??
        Object.fromEntries(
          fields.content.questions
            .slice(0, attempt.answersFilled)
            .map((q, i) => [
              q.id,
              q.type === 'long_text'
                ? 'Подставил значения в формулу, упростил выражение и проверил результат обратной подстановкой.'
                : String(i + 1),
            ]),
        ),
    })),
    createdAt: fields.createdAt ?? daysFromNow(-21),
    updatedAt: fields.updatedAt ?? daysFromNow(-1),
  };
};

const template = (
  id: string,
  title: string,
  content: HomeworkContent,
  updatedAt: string,
): HomeworkItem => ({
  id,
  kind: 'template',
  archived: false,
  title,
  description: '',
  content,
  classrooms: [],
  students: [],
  targets: [],
  attempts: [],
  createdAt: daysFromNow(-40),
  updatedAt,
});

const largeAttempts = largeStudents.flatMap((student, index) => {
  const variant = index % 5;
  if (variant === 0 || variant === 4) return [];
  if (variant === 1) {
    return [started(`large-${student.id}`, student, 'c-algebra', 6, daysFromNow(-2))];
  }
  if (variant === 2) {
    return [
      submitted(`large-${student.id}`, student, 'c-algebra', 15, hoursFromNow(-(index + 3)), 3),
    ];
  }
  return [submitted(`large-${student.id}`, student, 'c-algebra', 15, daysFromNow(-2), 0)];
});

const exponentialContent = makeContent('exp', 10, 2);
exponentialContent.allowRetake = true;

export const createMockHomework = (): HomeworkItem[] => [
  assignment({
    id: 'hw-draft-module',
    title: 'Неравенства с модулем',
    description: 'Черновик: условие есть, ученикам ещё не назначал',
    content: makeContent('draft-module', 3, 1),
    targets: [],
    createdAt: daysFromNow(-6),
    updatedAt: daysFromNow(-1),
  }),
  assignment({
    id: 'hw-draft-plane',
    title: 'Черновик: координатная плоскость',
    content: makeContent('draft-plane', 0),
    targets: [],
    createdAt: daysFromNow(-2),
    updatedAt: hoursFromNow(-5),
  }),
  assignment({
    id: 'hw-squares',
    title: 'Квадратные уравнения',
    description: 'Решить номера 1–8 и проверить дискриминант',
    content: makeContent('squares', 8),
    targets: [target('squares-anna', 'c-anna', [anna], daysFromNow(5))],
    attempts: [started('squares-anna', anna, 'c-anna', 4, daysFromNow(-1))],
    updatedAt: hoursFromNow(-3),
  }),
  assignment({
    id: 'hw-maria',
    title: 'Планиметрия: площади',
    description: 'Решите задачи и кратко оформите ход решения',
    content: {
      ...emptyHomeworkContent(),
      questions: [
        q('maria-q1', 'short_text', 'Площадь прямоугольника 6 × 4.', { correctAnswer: '24' }),
        q('maria-q2', 'short_text', 'Площадь треугольника с основанием 10 и высотой 6.', {
          correctAnswer: '30',
        }),
        q(
          'maria-q3',
          'short_text',
          'Как называется отрезок из вершины к середине противоположной стороны?',
        ),
        q('maria-q4', 'long_text', 'Выведите формулу площади треугольника.'),
        q('maria-q5', 'short_text', 'Чему равна площадь квадрата со стороной 9?', {
          correctAnswer: '81',
          required: false,
        }),
        q(
          'maria-q6',
          'long_text',
          'Найдите площадь параллелограмма со сторонами 8 и 5 и высотой 4.',
        ),
      ],
    },
    targets: [target('maria-target', 'c-maria', [maria], daysFromNow(2))],
    attempts: [
      submitted('maria-attempt', maria, 'c-maria', 5, daysFromNow(-3), 3, {
        values: {
          'maria-q1': '24',
          'maria-q2': '60',
          'maria-q3': 'медиана',
          'maria-q4':
            'Площадь треугольника равна произведению основания на высоту. Дальше подставил числа и получил ответ.',
          'maria-q6': 'S = a · h = 8 · 4 = 32',
        },
        commentThreads: [
          {
            id: 'maria-c1',
            questionId: 'maria-q4',
            quote: 'произведению основания на высоту',
            start: 27,
            end: 59,
            messages: [
              {
                id: 'maria-c1-m1',
                text: 'Не забудь, что результат нужно разделить на два.',
                authorName: 'Репетитор',
                createdAt: daysFromNow(-2),
              },
            ],
          },
        ],
      }),
    ],
    updatedAt: daysFromNow(-3),
  }),
  assignment({
    id: 'hw-syntax',
    title: 'Синтаксис и пунктуация',
    description: 'Разберите предложения и объясните постановку знаков',
    content: {
      ...emptyHomeworkContent(),
      scoring: true,
      questions: [
        q('syntax-q1', 'long_text', 'Объясните, почему в предложении нужна запятая.', {
          maxScore: 5,
        }),
        q(
          'syntax-q2',
          'short_text',
          'Как называется второстепенный член, отвечающий на вопрос какой?',
          {
            correctAnswer: 'определение',
            alternatives: ['определение,', 'Определение'],
            maxScore: 2,
          },
        ),
        q('syntax-q3', 'long_text', 'Перепишите текст и расставьте знаки препинания.', {
          maxScore: 5,
        }),
      ],
    },
    targets: [target('syntax-maria', 'c-maria', [maria], daysFromNow(3))],
    attempts: [
      submitted('syntax-attempt', maria, 'c-maria', 3, daysFromNow(-1), 2, {
        values: {
          'syntax-q1':
            'Запятая нужна, потому что это сложное предложение.\n\nПервая часть самостоятельная, вторая тоже. Поэтому между ними ставится запятая.',
          'syntax-q2': 'определение',
          'syntax-q3':
            'Когда наступила осень листья пожелтели и птицы улетели на юг.\nМы собрали гербарий и подписали каждый лист.',
        },
        grades: { 'syntax-q1': 'partial' },
        scores: { 'syntax-q1': 3 },
        commentThreads: [
          {
            id: 'syntax-c1',
            questionId: 'syntax-q1',
            quote: 'сложное предложение',
            start: 30,
            end: 49,
            messages: [
              {
                id: 'syntax-c1-m1',
                text: 'Уточни, союзное это предложение или бессоюзное.',
                authorName: 'Репетитор',
                createdAt: daysFromNow(-1),
              },
            ],
          },
          {
            id: 'syntax-c2',
            questionId: 'syntax-q1',
            quote: 'вторая тоже',
            start: 82,
            end: 93,
            messages: [
              {
                id: 'syntax-c2-m1',
                text: 'Здесь лучше сказать, что вторая часть тоже грамматически самостоятельная.',
                authorName: 'Репетитор',
                createdAt: daysFromNow(-1),
              },
            ],
          },
        ],
      }),
    ],
  }),
  assignment({
    id: 'hw-english',
    title: 'Present Perfect',
    content: {
      ...emptyHomeworkContent(),
      questions: [
        q('eng-q1', 'single_choice', 'Choose the correct form.', {
          options: [
            { id: 'eng-q1-a', text: 'I have seen this film.', isCorrect: true },
            { id: 'eng-q1-b', text: 'I seen this film.', isCorrect: false },
          ],
        }),
        q('eng-q2', 'multiple_choice', 'Select all Present Perfect markers.', {
          options: [
            { id: 'eng-q2-a', text: 'already', isCorrect: true },
            { id: 'eng-q2-b', text: 'yesterday', isCorrect: false },
            { id: 'eng-q2-c', text: 'yet', isCorrect: true },
          ],
        }),
        q('eng-q3', 'dropdown', 'She ___ finished her homework.', {
          options: [
            { id: 'eng-q3-a', text: 'has', isCorrect: true },
            { id: 'eng-q3-b', text: 'have', isCorrect: false },
          ],
        }),
        q('eng-q4', 'short_text', 'Write the past participle of go.', {
          correctAnswer: 'gone',
          alternatives: ['Gone'],
        }),
        q('eng-q5', 'short_text', 'Make a Present Perfect sentence with already.', {
          correctAnswer: 'I have already finished.',
        }),
      ],
    },
    targets: [target('eng-mikhail', 'c-mikhail', [mikhail], daysFromNow(4))],
    attempts: [
      submitted('eng-attempt', mikhail, 'c-mikhail', 5, daysFromNow(-2), 1, {
        values: {
          'eng-q1': 'eng-q1-a',
          'eng-q2': ['eng-q2-a', 'eng-q2-c'],
          'eng-q3': 'eng-q3-a',
          'eng-q4': 'went',
          'eng-q5': 'I already finished my work.',
        },
        grades: { 'eng-q4': 'correct' },
        decisions: { 'eng-q4': true },
      }),
    ],
  }),
  assignment({
    id: 'hw-practice',
    title: 'Практическая работа',
    content: {
      ...emptyHomeworkContent(),
      questions: [
        q('prac-q1', 'file', 'Прикрепите фото чертежа.'),
        q('prac-q2', 'file', 'Прикрепите PDF с решением.'),
        q('prac-q3', 'file', 'Прикрепите все черновики.'),
        q('prac-q4', 'file', 'Прикрепите итоговый файл.', { required: false }),
      ],
    },
    targets: [target('prac-anna', 'c-anna', [anna], daysFromNow(2))],
    attempts: [
      submitted('prac-attempt', anna, 'c-anna', 3, daysFromNow(-1), 4, {
        values: {
          'prac-q1': ['triangle.png'],
          'prac-q2': ['solution.pdf'],
          'prac-q3': ['draft-1.png', 'draft-2.png', 'notes.pdf'],
        },
        commentThreads: [
          {
            id: 'prac-c1',
            questionId: 'prac-q2',
            messages: [
              {
                id: 'prac-c1-m1',
                text: 'В PDF не видно второго шага решения.',
                authorName: 'Репетитор',
                createdAt: daysFromNow(-1),
              },
            ],
          },
        ],
      }),
    ],
  }),
  assignment({
    id: 'hw-quad',
    title: 'Квадратные уравнения',
    description: 'Решите уравнения и запишите корни',
    content: {
      ...emptyHomeworkContent(),
      questions: [
        q('quad-q1', 'short_text', 'Решите x² − 5x + 6 = 0.', { correctAnswer: '2; 3' }),
        q('quad-q2', 'long_text', 'Найдите дискриминант и корни уравнения x² − 4x + 1 = 0.'),
      ],
    },
    targets: [target('quad-group', 'c-quad', [maria, ivan, anna, alexey, dmitry], daysFromNow(3))],
    attempts: [
      submitted('quad-maria', maria, 'c-quad', 2, daysFromNow(-1), 1, {
        values: { 'quad-q1': '2; 3', 'quad-q2': 'D = 12, корни 2 ± √3' },
      }),
      submitted('quad-ivan', ivan, 'c-quad', 2, daysFromNow(-2), 0, {
        values: { 'quad-q1': '2; 3', 'quad-q2': 'D=12' },
        reviewedAt: daysFromNow(-1),
        grades: { 'quad-q2': 'correct' },
      }),
      submitted('quad-anna', anna, 'c-quad', 2, daysFromNow(-2), 1, {
        values: { 'quad-q1': '1; 6', 'quad-q2': 'Не получилось найти корни' },
        returnedAt: daysFromNow(-1),
        editingLocked: false,
        comment: 'Проверь знаки в теореме Виета.',
      }),
      started('quad-alexey', alexey, 'c-quad', 1, hoursFromNow(-5), {
        values: { 'quad-q1': '2' },
      }),
      submitted('quad-dmitry-1', dmitry, 'c-quad', 2, daysFromNow(-4), 1, {
        values: { 'quad-q1': '3; 2', 'quad-q2': 'Первая попытка' },
        returnedAt: daysFromNow(-3),
        supersededAt: daysFromNow(-2),
        editingLocked: true,
      }),
      submitted('quad-dmitry-2', dmitry, 'c-quad', 2, daysFromNow(-1), 1, {
        values: { 'quad-q1': '2; 3', 'quad-q2': 'D = 12, x = 2 ± √3' },
      }),
    ],
  }),
  assignment({
    id: 'hw-proof',
    title: 'Доказательство от противного',
    content: makeContent('proof', 4, 2),
    targets: [target('proof-target', 'c-mikhail', [mikhail], null)],
    attempts: [],
  }),
  assignment({
    id: 'hw-derivative',
    title: 'Производная: базовые правила',
    description: 'Найти производные и кратко оформить решение',
    content: makeContent('derivative', 12, 3),
    targets: [target('derivative-math', 'c-math', mathMembers, daysFromNow(1))],
    attempts: [
      submitted('derivative-sonya', sonya, 'c-math', 12, daysFromNow(-4), 3),
      submitted('derivative-peter', peter, 'c-math', 12, daysFromNow(-6), 2),
      started('derivative-alisa', alisa, 'c-math', 8, daysFromNow(-1)),
      submitted('derivative-gleb', gleb, 'c-math', 12, daysFromNow(-3), 0, {
        reviewedAt: daysFromNow(-2),
      }),
      submitted('derivative-kate', kate, 'c-math', 12, daysFromNow(-2), 0),
      started('derivative-nikita', nikita, 'c-math', 3, hoursFromNow(-8)),
    ],
    updatedAt: hoursFromNow(-2),
  }),
  assignment({
    id: 'hw-ege',
    title: 'Пробный ЕГЭ по математике',
    content: makeContent('ege', 18, 6),
    targets: [
      target('ege-anna', 'c-anna', [anna], daysFromNow(1)),
      target('ege-math', 'c-math', [ilya, kate, peter], daysFromNow(4)),
      target('ege-physics', 'c-physics', physicsMembers, daysFromNow(8)),
    ],
    attempts: [
      submitted('ege-ilya', ilya, 'c-math', 18, daysFromNow(-1), 5),
      started('ege-kate', kate, 'c-math', 10, daysFromNow(-2)),
      submitted('ege-olga', olga, 'c-physics', 18, daysFromNow(-2), 0),
      started('ege-vera', vera, 'c-physics', 6, hoursFromNow(-6)),
    ],
    createdAt: daysFromNow(-12),
    updatedAt: daysFromNow(-1),
  }),
  assignment({
    id: 'hw-trig',
    title: 'Тригонометрия: формулы приведения',
    content: makeContent('trig', 10, 4),
    targets: [
      target('trig-math', 'c-math', [ilya, kate, peter, alisa], daysFromNow(-2), {
        opensAt: daysFromNow(-14),
        closesAt: daysFromNow(4),
      }),
    ],
    attempts: [
      started('trig-kate', kate, 'c-math', 4, daysFromNow(-1)),
      submitted('trig-peter', peter, 'c-math', 10, daysFromNow(-1), 4),
      submitted('trig-alisa', alisa, 'c-math', 10, daysFromNow(-5), 0),
    ],
    updatedAt: daysFromNow(-1),
  }),
  assignment({
    id: 'hw-rational',
    title: 'Рациональные уравнения',
    content: makeContent('rational', 9, 2),
    targets: [
      target('rational-a', 'c-physics', [olga, timur], daysFromNow(2)),
      target('rational-b', 'c-physics', [vera], daysFromNow(9)),
    ],
    attempts: [started('rational-olga', olga, 'c-physics', 3, hoursFromNow(-4))],
  }),
  assignment({
    id: 'hw-vectors',
    title: 'Векторы на плоскости',
    content: makeContent('vectors', 6),
    targets: [
      target('vectors-physics', 'c-physics', physicsMembers, daysFromNow(10), {
        opensAt: daysFromNow(3),
      }),
    ],
    createdAt: daysFromNow(-1),
    updatedAt: hoursFromNow(-1),
  }),
  assignment({
    id: 'hw-oral',
    title: 'Устный счёт: дроби',
    content: makeContent('oral-live', 5),
    targets: [target('oral-ege', 'c-ege', egeMembers, null)],
    attempts: [
      started('oral-lev', lev, 'c-ege', 2, hoursFromNow(-2)),
      submitted('oral-mark', mark, 'c-ege', 5, daysFromNow(-1), 0),
    ],
  }),
  assignment({
    id: 'hw-logs',
    title: 'Контрольная по логарифмам',
    content: makeContent('logs', 9, 2),
    targets: [
      target('logs-ege', 'c-ege', egeMembers, daysFromNow(-3), {
        opensAt: daysFromNow(-20),
        closesAt: daysFromNow(-1),
      }),
    ],
    attempts: [
      submitted('logs-lev', lev, 'c-ege', 9, daysFromNow(-5), 0),
      submitted('logs-dasha', dasha, 'c-ege', 9, daysFromNow(-4), 0, {
        reviewedAt: daysFromNow(-3),
      }),
      started('logs-mark', mark, 'c-ege', 2, daysFromNow(-2)),
    ],
    createdAt: daysFromNow(-20),
    updatedAt: daysFromNow(-1),
  }),
  assignment({
    id: 'hw-systems',
    title: 'Системы уравнений',
    content: makeContent('systems', 8, 3),
    targets: [
      target('systems-physics', 'c-physics', physicsMembers, daysFromNow(-3), {
        opensAt: daysFromNow(-15),
      }),
    ],
    attempts: [
      submitted('systems-olga', olga, 'c-physics', 8, daysFromNow(-5), 0),
      submitted('systems-timur', timur, 'c-physics', 8, daysFromNow(-4), 0),
      submitted('systems-vera', vera, 'c-physics', 8, daysFromNow(-1), 3),
    ],
  }),
  assignment({
    id: 'hw-powers',
    title: 'Степени и корни',
    content: makeContent('powers', 7, 0),
    targets: [target('powers-ege', 'c-ege', egeMembers, daysFromNow(5))],
    attempts: [
      submitted('powers-lev', lev, 'c-ege', 7, daysFromNow(-2), 0),
      submitted('powers-dasha', dasha, 'c-ege', 7, daysFromNow(-2), 0),
      submitted('powers-mark', mark, 'c-ege', 7, daysFromNow(-1), 0),
    ],
  }),
  assignment({
    id: 'hw-exp',
    title: 'Показательные уравнения',
    content: exponentialContent,
    targets: [target('exp-math', 'c-math', [ilya, kate], daysFromNow(4))],
    attempts: [
      submitted('exp-ilya-1', ilya, 'c-math', 10, daysFromNow(-8), 0),
      started('exp-ilya-2', ilya, 'c-math', 3, daysFromNow(-1)),
      submitted('exp-kate', kate, 'c-math', 10, daysFromNow(-2), 2),
    ],
  }),
  assignment({
    id: 'hw-long',
    title:
      'Домашняя работа по подготовке к контрольной: линейные уравнения, системы и текстовые задачи на движение',
    content: makeContent('long', 6, 1),
    targets: [target('long-ege', 'c-ege', [dasha, mark], daysFromNow(2))],
    createdAt: daysFromNow(-3),
    updatedAt: daysFromNow(-3),
  }),
  assignment({
    id: 'hw-large',
    title: 'Повторение курса алгебры за 9 класс',
    content: makeContent('large', 15, 5),
    targets: [target('large-algebra', 'c-algebra', largeStudents, daysFromNow(7))],
    attempts: largeAttempts,
    createdAt: daysFromNow(-9),
    updatedAt: hoursFromNow(-4),
  }),
  assignment({
    id: 'hw-blitz',
    title: 'Блиц: линейные уравнения',
    content: makeContent('blitz', 8, 2, 15),
    targets: [
      target('blitz-physics', 'c-physics', physicsMembers, daysFromNow(-1), {
        opensAt: daysFromNow(-7),
        closesAt: daysFromNow(2),
      }),
    ],
    attempts: [
      started('blitz-olga', olga, 'c-physics', 5, hoursFromNow(-3), {
        timerFinished: true,
        editingLocked: true,
      }),
      submitted('blitz-timur', timur, 'c-physics', 8, hoursFromNow(-5), 2, {
        timerFinished: true,
      }),
    ],
  }),
  assignment({
    id: 'hw-archive-areas',
    title: 'Площади многоугольников',
    description: 'Результаты сохранены, задание лежит в архиве',
    content: makeContent('areas', 8, 1),
    archived: true,
    targets: [
      target('areas-physics', 'c-physics', physicsMembers, daysFromNow(-12), {
        opensAt: daysFromNow(-30),
        closesAt: daysFromNow(-10),
      }),
    ],
    attempts: physicsMembers.map((student) =>
      submitted(`areas-${student.id}`, student, 'c-physics', 8, daysFromNow(-14), 0, {
        reviewedAt: daysFromNow(-11),
      }),
    ),
    createdAt: daysFromNow(-30),
    updatedAt: daysFromNow(-7),
  }),
  assignment({
    id: 'hw-archive-essay',
    title: 'Сочинение по рассказу',
    content: makeContent('essay', 3, 3),
    archived: true,
    targets: [target('essay-polina', 'c-ege', [polina], daysFromNow(4))],
    createdAt: daysFromNow(-9),
    updatedAt: daysFromNow(-2),
  }),
  template('tpl-oral', 'Устный счёт', makeContent('tpl-oral', 5), daysFromNow(-20)),
  template(
    'tpl-exam',
    'Подготовка к пробнику: профильная математика, первая часть, задания 1–12',
    makeContent('tpl-exam', 12, 2, 90),
    hoursFromNow(-4),
  ),
  template(
    'tpl-geometry',
    'Разбор типовых ошибок по геометрии',
    makeContent('tpl-geometry', 8, 3, 25),
    daysFromNow(-15),
  ),
  template(
    'tpl-percent',
    'Задачи на проценты',
    makeContent('tpl-percent', 4, 0, 15),
    daysFromNow(-8),
  ),
];
