import type { TagSchema } from 'common.api';
import type { JSONContent } from '@tiptap/core';
import type {
  PersonalAttachment,
  PersonalBankPersisted,
  PersonalDocument,
  PersonalTask,
} from './types';

const text = (value: string, marks?: { type: string }[]): JSONContent => ({
  type: 'text',
  text: value,
  marks,
});

const paragraph = (...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  content,
});

const inlineMath = (latex: string): JSONContent => ({
  type: 'inlineMath',
  attrs: { latex },
});

const blockMath = (latex: string): JSONContent => ({
  type: 'blockMath',
  attrs: { latex },
});

const doc = (...content: JSONContent[]): PersonalDocument => ({ type: 'doc', content });

const empty = doc(paragraph());

const triangleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280" viewBox="0 0 480 280"><rect width="480" height="280" fill="#f8fafc"/><polygon points="70,230 410,230 240,48" fill="#dbeafe" stroke="#1d4ed8" stroke-width="4"/><text x="240" y="40" font-size="18" text-anchor="middle" fill="#0f172a">A</text><text x="48" y="252" font-size="18" fill="#0f172a">B</text><text x="418" y="252" font-size="18" fill="#0f172a">C</text></svg>`;

const triangleFile: PersonalAttachment = {
  id: 'file-triangle',
  name: 'треугольник.svg',
  mime: 'image/svg+xml',
  size: triangleSvg.length,
  dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(triangleSvg)}`,
};

const tableText = 'x\ty\n1\t2\n2\t5\n3\t10\n';

const tableFile: PersonalAttachment = {
  id: 'file-table',
  name: 'значения.txt',
  mime: 'text/plain',
  size: tableText.length,
  dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(tableText)}`,
};

const graphSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="200" viewBox="0 0 360 200"><rect width="360" height="200" fill="#fff7ed"/><path d="M20 170 C 80 170, 90 30, 180 30 S 280 170, 340 40" fill="none" stroke="#c2410c" stroke-width="4"/></svg>`;

const graphFile: PersonalAttachment = {
  id: 'file-graph',
  name: 'эскиз.svg',
  mime: 'image/svg+xml',
  size: graphSvg.length,
  dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(graphSvg)}`,
};

const answerSheet = 'Черновик ученика можно приложить файлом.\n';

const answerSheetFile: PersonalAttachment = {
  id: 'file-answer-sheet',
  name: 'образец-ответа.txt',
  mime: 'text/plain',
  size: answerSheet.length,
  dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(answerSheet)}`,
};

const tags: TagSchema[] = [
  { id: 1, name: 'Алгебра', color: 'blue' },
  { id: 2, name: 'Геометрия', color: 'green' },
  { id: 3, name: 'Устный счёт', color: 'orange' },
  { id: 4, name: 'Практика', color: 'teal' },
  { id: 5, name: 'Доска', color: 'purple' },
  { id: 6, name: 'Дроби', color: 'yellow' },
];

const tasks: PersonalTask[] = [
  {
    id: 'personal-linear',
    title: 'Линейное уравнение',
    tagIds: [1, 3],
    statement: doc(
      paragraph(text('Решите уравнение '), text('2x − 6 = 10', [{ type: 'bold' }]), text('.')),
      paragraph(text('Ответ запишите числом.')),
    ),
    statementFiles: [],
    answerKind: 'text',
    choices: [],
    shortAnswer: '8',
    answer: empty,
    answerFiles: [],
    solution: doc(paragraph(text('Переносим 6 вправо: 2x = 16, затем делим на 2.'))),
    hints: doc(paragraph(text('Сначала перенесите свободный член.'))),
    checkMode: 'auto',
    favorite: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 'personal-pythagoras',
    title: 'Прямоугольный треугольник',
    tagIds: [2],
    statement: doc(
      paragraph(text('Катеты равны 3 и 4. Найдите гипотенузу.')),
      paragraph(text('Используйте '), inlineMath('a^2+b^2=c^2'), text('.')),
      blockMath('\\sqrt{3^2+4^2}'),
    ),
    statementFiles: [triangleFile],
    answerKind: 'text',
    choices: [],
    shortAnswer: '5',
    answer: empty,
    answerFiles: [],
    solution: doc(paragraph(inlineMath('c=\\sqrt{9+16}=\\sqrt{25}=5'))),
    hints: doc(paragraph(text('Гипотенуза лежит напротив прямого угла.'))),
    checkMode: 'manual',
    favorite: false,
    createdAt: '2026-12-02T09:00:00.000Z',
    updatedAt: '2026-12-12T09:00:00.000Z',
  },
  {
    id: 'personal-choices',
    title: 'Какая дробь больше?',
    tagIds: [6, 4],
    statement: doc(paragraph(text('Выберите все верные сравнения.'))),
    statementFiles: [],
    answerKind: 'multi_choice',
    choices: [
      { id: 'choice-1', text: '1/2 > 1/3', correct: true },
      { id: 'choice-2', text: '2/5 > 3/4', correct: false },
      { id: 'choice-3', text: '3/4 = 6/8', correct: true },
    ],
    shortAnswer: '',
    answer: empty,
    answerFiles: [],
    solution: doc(paragraph(text('Приводим дроби к общему знаменателю и сравниваем числители.'))),
    hints: empty,
    checkMode: 'auto',
    favorite: false,
    createdAt: '2026-12-03T09:00:00.000Z',
    updatedAt: '2026-12-09T09:00:00.000Z',
  },
  {
    id: 'personal-oral',
    title: 'Разбор у доски',
    tagIds: [],
    statement: doc(
      paragraph(text('Обсудите с учеником, как из текста задачи получить уравнение.')),
      {
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [paragraph(text('Что известно'))] },
          { type: 'listItem', content: [paragraph(text('Что нужно найти'))] },
        ],
      },
    ),
    statementFiles: [],
    answerKind: 'unset',
    choices: [],
    shortAnswer: '',
    answer: empty,
    answerFiles: [],
    solution: empty,
    hints: empty,
    checkMode: 'unset',
    favorite: false,
    createdAt: '2026-12-04T09:00:00.000Z',
    updatedAt: '2026-12-08T09:00:00.000Z',
  },
  {
    id: 'personal-dropdown',
    title: 'По графику',
    tagIds: [1, 5],
    statement: doc(
      paragraph(text('По эскизу графика выберите, что происходит с функцией на промежутке.')),
    ),
    statementFiles: [graphFile, tableFile],
    answerKind: 'dropdown',
    choices: [
      { id: 'drop-1', text: 'Функция возрастает', correct: false },
      { id: 'drop-2', text: 'Функция убывает', correct: true },
      { id: 'drop-3', text: 'Функция постоянна', correct: false },
    ],
    shortAnswer: '',
    answer: empty,
    answerFiles: [],
    solution: empty,
    hints: doc(paragraph(text('Смотрите, куда направлена ветвь справа.'))),
    checkMode: 'manual',
    favorite: true,
    createdAt: '2026-12-05T09:00:00.000Z',
    updatedAt: '2026-12-14T09:00:00.000Z',
  },
  {
    id: 'personal-open',
    title: 'Объясните, почему произведение двух отрицательных чисел положительно',
    tagIds: [1, 3, 4, 5, 6],
    statement: doc(
      paragraph(
        text(
          'Нужно связное объяснение своими словами. Ориентир для проверки хранится в ответе, это не единственная допустимая формулировка.',
        ),
      ),
    ),
    statementFiles: [],
    answerKind: 'rubric',
    choices: [],
    shortAnswer: '',
    answer: doc(
      paragraph(
        text(
          'Ученик опирается на смысл противоположных величин или на правило знаков и приводит пример.',
        ),
      ),
    ),
    answerFiles: [],
    solution: empty,
    hints: doc(paragraph(text('Можно начать с примера (−2) · (−3).'))),
    checkMode: 'manual',
    favorite: false,
    createdAt: '2026-12-06T09:00:00.000Z',
    updatedAt: '2026-12-11T09:00:00.000Z',
  },
  {
    id: 'personal-files',
    title: 'Приложите решение',
    tagIds: [4],
    statement: doc(
      paragraph(text('Решите задачу в тетради и приложите фото или файл с решением.')),
    ),
    statementFiles: [],
    answerKind: 'file',
    choices: [],
    shortAnswer: '',
    answer: doc(paragraph(text('В образце — короткий комментарий к ожидаемому файлу.'))),
    answerFiles: [answerSheetFile],
    solution: empty,
    hints: empty,
    checkMode: 'manual',
    favorite: false,
    createdAt: '2026-12-07T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
  },
];

export const createSeedPersonalBank = (): PersonalBankPersisted => ({
  tasks: structuredClone(tasks),
  tags: structuredClone(tags),
});
