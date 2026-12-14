export const isConfirmationUrl = (value: string | null | undefined): value is string => {
  if (!value) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
};
