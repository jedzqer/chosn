export type Mode = 'yesno' | 'choice' | 'multi';

export const MODE_LABELS: Record<Mode, string> = { yesno: '是非', choice: '单选', multi: '多选' };

export type Option = { label: string; when?: string; /** multi only: condition for the `false` side of the noul question. */ whenNot?: string };

export type DecisionInput = {
  mode: Mode;
  situation: string;
  question: string;
  /** yesno: [yesLabel, noLabel]. choice / multi: the candidate options. */
  options: Option[];
  /** Images to read alongside the situation, at most 4. */
  photos?: Photo[];
};

export type Result = { label: string; probability: number };

export type DraftOption = { id: string; label: string; when: string; whenNot: string };

export type DecisionDraft = {
  mode: Mode;
  situation: string;
  question: string;
  yes: string;
  no: string;
  items: DraftOption[];
};

/** A photo picked from the library, already encoded for the multimodal `state`. */
export type Photo = {
  id: string;
  /** Local file URI — used for the thumbnail only, never sent. */
  uri: string;
  /** Standard base64 of the image file, no `data:` prefix. */
  base64: string;
  /** `image/jpeg` or `image/png`; the data URL has to declare the real type. */
  mimeType: string;
};
