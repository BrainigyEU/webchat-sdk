/**
 * What a visitor reads when the site owner's plan has run out for the month.
 * Unlike other failures this is not a hiccup — trying again in a moment will
 * not help — so it gets its own line instead of one of the project's error
 * messages. The visitor is not told about plans; that is the owner's business
 * (the Studio tells them).
 *
 * In the project's webchat language where there is a line for it, English
 * otherwise.
 */
export type LimitCode = 'session_quota_exceeded' | 'quota_exceeded';

const LIMIT_MESSAGES: Record<string, Record<LimitCode | 'demo' | 'preview', string>> = {
  en: {
    session_quota_exceeded: "This assistant isn't taking new conversations right now. Please try again later.",
    quota_exceeded: "This assistant can't answer more questions right now. Please try again later.",
    demo: 'This demo has reached its question limit. Claim this agent to keep chatting with it.',
    preview: "The monthly limit of this project's plan is reached. See Stats › Usage in the Studio.",
  },
  de: {
    session_quota_exceeded: 'Dieser Assistent nimmt gerade keine neuen Unterhaltungen an. Bitte versuchen Sie es später noch einmal.',
    quota_exceeded: 'Dieser Assistent kann gerade keine weiteren Fragen beantworten. Bitte versuchen Sie es später noch einmal.',
    demo: 'Diese Demo hat ihr Fragenlimit erreicht. Übernehmen Sie den Agenten, um weiter mit ihm zu chatten.',
    preview: 'Das Monatslimit des Plans dieses Projekts ist erreicht. Siehe Stats › Usage im Studio.',
  },
  ro: {
    session_quota_exceeded: 'Acest asistent nu poate începe conversații noi momentan. Vă rugăm să încercați mai târziu.',
    quota_exceeded: 'Acest asistent nu mai poate răspunde la întrebări momentan. Vă rugăm să încercați mai târziu.',
    demo: 'Acest demo a atins limita de întrebări. Revendicați agentul pentru a continua conversația cu el.',
    preview: 'Limita lunară a planului acestui proiect a fost atinsă. Vedeți Stats › Usage în Studio.',
  },
  fr: {
    session_quota_exceeded: "Cet assistant n'accepte pas de nouvelles conversations pour le moment. Veuillez réessayer plus tard.",
    quota_exceeded: 'Cet assistant ne peut plus répondre aux questions pour le moment. Veuillez réessayer plus tard.',
    demo: 'Cette démo a atteint sa limite de questions. Récupérez cet agent pour continuer à discuter avec lui.',
    preview: 'La limite mensuelle du forfait de ce projet est atteinte. Voir Stats › Usage dans le Studio.',
  },
  es: {
    session_quota_exceeded: 'Este asistente no acepta nuevas conversaciones en este momento. Por favor, inténtelo más tarde.',
    quota_exceeded: 'Este asistente no puede responder más preguntas en este momento. Por favor, inténtelo más tarde.',
    demo: 'Esta demo ha alcanzado su límite de preguntas. Reclame este agente para seguir conversando con él.',
    preview: 'Se ha alcanzado el límite mensual del plan de este proyecto. Consulte Stats › Usage en el Studio.',
  },
  it: {
    session_quota_exceeded: 'Questo assistente al momento non accetta nuove conversazioni. Riprova più tardi.',
    quota_exceeded: 'Questo assistente al momento non può rispondere ad altre domande. Riprova più tardi.',
    demo: 'Questa demo ha raggiunto il limite di domande. Rivendichi questo agente per continuare a chattare.',
    preview: 'Il limite mensile del piano di questo progetto è stato raggiunto. Vedi Stats › Usage nello Studio.',
  },
};

export function isLimitCode(code: unknown): code is LimitCode {
  return code === 'session_quota_exceeded' || code === 'quota_exceeded';
}

/** The line for `code` in `language` (ISO 639-1), falling back to English. */
export function limitMessage(code: LimitCode, language?: string, limit?: 'demo' | 'preview'): string {
  const lines = LIMIT_MESSAGES[(language ?? '').toLowerCase().slice(0, 2)] ?? LIMIT_MESSAGES.en!;
  return (limit && lines[limit]) ?? lines[code];
}
