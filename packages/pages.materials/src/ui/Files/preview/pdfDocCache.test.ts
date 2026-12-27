import { expect, it, vi } from 'vitest';
import { loadPdfDocument } from './pdfDocCache';
import { GlobalWorkerOptions } from 'pdfjs-dist';

const getDocument = vi.hoisted(() => vi.fn());
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument }));

it('для предпросмотра используется локальный worker совпадающей версии PDF.js', async () => {
  expect(GlobalWorkerOptions.workerSrc).toContain('pdf.worker');
  expect(GlobalWorkerOptions.workerSrc).not.toMatch(/^https?:|^\/\//);
  const bytes = new Uint8Array([37, 80, 68, 70]);
  getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 1 }) });
  await expect(loadPdfDocument(new Blob([bytes]))).resolves.toMatchObject({ numPages: 1 });
  expect(getDocument).toHaveBeenCalledWith({ data: bytes });
});
