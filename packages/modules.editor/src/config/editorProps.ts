const editorClassName = (minHeightClass: string) =>
  `focus:outline-none focus:ring-0 focus:ring-offset-0 ${minHeightClass} ` +
  '[&>*+*]:mt-3 ' +
  '[&_h1]:text-4xl [&_h1]:font-bold [&_h2]:text-3xl [&_h2]:font-semibold';

export const editorProps = {
  attributes: {
    class: editorClassName('min-h-[300px]'),
  },
};

/** Компактная минимальная высота для локального редактора задания: блок растёт вместе с содержимым. */
export const localEditorProps = {
  attributes: {
    class: editorClassName('min-h-20'),
  },
};
