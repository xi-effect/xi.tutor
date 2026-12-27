import { expect, it, vi } from 'vitest';
import { pdfDocCache } from '../pdfDocCache';
const getDocument = vi.hoisted(() => vi.fn());
vi.mock('../pdfjsSetup', () => ({ pdfjsLib: { getDocument } }));

it('после ошибки загрузки PDF повторно открывает тот же файл', async () => {
  const doc = { destroy: vi.fn() };
  getDocument
    .mockImplementationOnce(() => ({ promise: Promise.reject(new Error('worker failed')) }))
    .mockReturnValueOnce({ promise: Promise.resolve(doc) });
  await expect(pdfDocCache.get('blob:lesson')).rejects.toThrow('worker failed');
  await expect(pdfDocCache.get('blob:lesson')).resolves.toBe(doc);
  expect(getDocument).toHaveBeenCalledTimes(2);
  pdfDocCache.release('blob:lesson');
  expect(doc.destroy).toHaveBeenCalledOnce();
});
