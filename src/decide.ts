import { OpenRouter } from '@openrouter/sdk';
import type { DecisionInput, Result } from './types';

type Questions = NonNullable<
  Parameters<OpenRouter['alpha']['decisions']['create']>[0]['decisionsRequest']
>['questions'];

function buildQuestions({ mode, question, options }: DecisionInput): Questions {
  switch (mode) {
    case 'yesno':
      return {
        answer: {
          type: 'noul',
          instructions: question,
          criteria: { true: options[0].label, false: options[1].label },
        },
      };
    case 'choice':
      return {
        answer: {
          type: 'choice',
          instructions: question,
          criteria: Object.fromEntries(options.map((o) => [o.label, o.when || o.label])),
        },
      };
    case 'multi':
      // One independent yes/no question per option, so probabilities need not sum to 1.
      return Object.fromEntries(
        options.map((o, i) => [
          `o${i}`,
          {
            type: 'noul' as const,
            instructions: `${question}\n该选项是否适用:${o.label}`,
            criteria: { true: o.when || `${o.label} 适用`, false: o.whenNot || `${o.label} 不适用` },
          },
        ]),
      );
  }
}

export async function decide(input: DecisionInput, apiKey: string, model: string): Promise<Result[]> {
  const client = new OpenRouter({ apiKey });
  // Per the docs, `state` holds the content to judge and `instructions` hold the question.
  const text = input.situation.trim() || '(未提供情景)';
  // Multimodal Decisions: `state` may be an array whose text items are plain
  // strings and whose images are `image_url` parts holding a base64 data URL.
  // Images have to sit at the top level of that array — nested inside an object,
  // or in a question's `criteria`, every provider but Jev rejects the request.
  const photos = input.photos ?? [];
  const state = photos.length
    ? [
        text,
        ...photos.map((p) => ({
          type: 'image_url',
          image_url: { url: `data:${p.mimeType};base64,${p.base64}` },
        })),
      ]
    : text;

  const { answers } = await client.alpha.decisions.create({
    decisionsRequest: { model, state, questions: buildQuestions(input) },
  });

  if (input.mode === 'yesno') {
    const a = answers.answer;
    if (a?.type !== 'noul') throw new Error('模型返回了意料之外的结果');
    return [
      { label: input.options[0].label, probability: a.noul },
      { label: input.options[1].label, probability: 1 - a.noul },
    ];
  }

  if (input.mode === 'choice') {
    const a = answers.answer;
    if (a?.type !== 'choice') throw new Error('模型返回了意料之外的结果');
    const probs = a.probabilities ?? { [a.choice]: a.confidence ?? 1 };
    return input.options.map((o) => ({ label: o.label, probability: probs[o.label] ?? 0 }));
  }

  return input.options.map((o, i) => {
    const a = answers[`o${i}`];
    if (a?.type !== 'noul') throw new Error('模型返回了意料之外的结果');
    return { label: o.label, probability: a.noul };
  });
}
