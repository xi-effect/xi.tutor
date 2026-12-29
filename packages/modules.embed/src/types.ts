export type EmbedProviderId =
  | 'youtube'
  | 'rutube'
  | 'vk'
  | 'figma'
  | 'google-docs'
  | 'google-maps'
  | 'miro'
  | 'codepen'
  | 'yandex-docs'
  | 'wordwall'
  | 'abctest'
  | 'quizlet'
  | 'learningapps'
  | 'genially'
  | 'padlet'
  | 'canva'
  | 'phet';

export type EmbedErrorCode =
  | 'empty'
  | 'too_long'
  | 'invalid_url'
  | 'insecure_protocol'
  | 'forbidden_url_parts'
  | 'unsupported_host'
  | 'unsupported_markup'
  | 'unsupported_link';

/** iframe — содержимое можно показать внутри страницы; link — только карточка со ссылкой. */
export type EmbedDisplay = 'iframe' | 'link';

export interface ResolvedEmbed {
  provider: EmbedProviderId;
  label: string;
  src: string;
  openUrl: string;
  allow: string;
  display: EmbedDisplay;
  w: number;
  h: number;
}

export type EmbedParseResult =
  { ok: true; embed: ResolvedEmbed } | { ok: false; error: EmbedErrorCode };

export type ProviderResult = { src: string; openUrl?: string; w: number; h: number };

export interface ProviderDef {
  id: EmbedProviderId;
  label: string;
  hosts: readonly string[];
  allow: string;
  display?: EmbedDisplay;
  resolve: (u: URL, parts: string[]) => ProviderResult | null;
}
