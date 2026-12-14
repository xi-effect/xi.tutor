import { describe, expect, it } from 'vitest';
import {
  checkAnswer,
  cloneHomeworkContent,
  createQuestion,
  emptyHomeworkContent,
  normalizeHomeworkContent,
  toggleOptionCorrect,
} from '../model';

describe('homework documents', () => {
  it('migrates a numeric answer without separating it from its prompt', () => {
    const migrated = normalizeHomeworkContent({
      showCorrectAnswers: true,
      questions: [{ type: 'number', id: 'legacy', promptHtml: '<p>2+2</p>', correctAnswer: '4' }],
    });
    expect(migrated.questions[0]).toMatchObject({
      type: 'short_text',
      id: 'legacy',
      promptHtml: '<p>2+2</p>',
      correctAnswer: '4',
    });
    expect(migrated.reveal).toBe('completion');
  });
  it('keeps content and remaps nested answers together with their option IDs', () => {
    const q = createQuestion('dropdown');
    const text = { type: 'paragraph', content: [{ type: 'text', text: 'Question' }] };
    const doc = {
      type: 'doc',
      content: [
        text,
        { type: 'blockquote', content: [{ type: 'homeworkAnswer', attrs: { question: q } }] },
      ],
    };
    const copy = cloneHomeworkContent({ ...emptyHomeworkContent(), document: doc, questions: [q] });
    expect(copy.document?.content?.[0]).toEqual(text);
    expect(copy.document?.content?.[1].content?.[0].attrs?.question).toEqual(copy.questions[0]);
    expect(copy.questions[0].id).not.toBe(q.id);
    expect(copy.questions[0].options[0].id).not.toBe(q.options[0].id);
    expect(normalizeHomeworkContent(JSON.parse(JSON.stringify(copy))).document).toEqual(
      copy.document,
    );
  });
  it.each([1, 1440, 0, -1, 1441, 1.5])('validates %s minutes', (timeLimit) => {
    expect(normalizeHomeworkContent({ timeLimit }).timeLimit).toBe(
      [1, 1440].includes(timeLimit) ? timeLimit : null,
    );
  });
  it('defaults to manual grading and accepts exact trimmed alternatives', () => {
    const q = createQuestion('short_text');
    expect(checkAnswer(q, '')).toBeNull();
    const keyed = { ...q, correctAnswer: '0.5', alternatives: [' 1/2 '] };
    expect(checkAnswer(keyed, '1/2')).toBe(true);
    expect(checkAnswer(keyed, '2/4')).toBe(false);
  });
  it.each(['single_choice', 'dropdown'] as const)('uses exclusive keys in %s', (type) => {
    const q = createQuestion(type);
    const [a, b] = q.options;
    const next = toggleOptionCorrect(toggleOptionCorrect(q, a.id), b.id);
    expect(checkAnswer(next, b.id)).toBe(true);
    expect(checkAnswer(next, a.id)).toBe(false);
    expect(checkAnswer(toggleOptionCorrect(next, b.id), a.id)).toBeNull();
  });
  it('requires an exact set regardless of order', () => {
    const q = createQuestion('multiple_choice');
    const [a, b] = q.options;
    const next = toggleOptionCorrect(toggleOptionCorrect(q, a.id), b.id);
    expect(checkAnswer(next, [b.id, a.id])).toBe(true);
    expect(checkAnswer(next, [a.id])).toBe(false);
  });
});
