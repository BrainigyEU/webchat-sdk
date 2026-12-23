/**
 * The widget's own words: the menu and the accessible names of its buttons.
 * In the project's webchat language where there is a line for it, English
 * otherwise — the same languages as limit-messages.ts. The "new chat" button
 * is not here: its label is a setting (`newChatButtonText`).
 */
export interface UiStrings {
  openMenu: string;
  closeMenu: string;
  closeChat: string;
  openChat: string;
  menuTitle: string;
  history: string;
  swipeHint: string;
  delete: string;
  deleteAll: string;
  noHistory: string;
  helpful: string;
  notHelpful: string;
  message: string;
  typing: string;
  suggested: string;
  scrollDown: string;
  messageTooLong: string;
}

const STRINGS: Record<string, UiStrings> = {
  en: {
    openMenu: 'Open menu', closeMenu: 'Close menu', closeChat: 'Close chat', openChat: 'Open chat',
    menuTitle: 'Conversations', history: 'History', swipeHint: 'Swipe left to delete', delete: 'Delete',
    deleteAll: 'Delete all conversations', noHistory: 'No earlier conversations.',
    helpful: 'Helpful', notHelpful: 'Not helpful', message: 'Message', typing: 'The assistant is typing', suggested: 'Suggested replies', scrollDown: 'Go to the newest message',
    messageTooLong: 'Your message is too long. The maximum is 4,000 characters.',
  },
  de: {
    openMenu: 'Menü öffnen', closeMenu: 'Menü schließen', closeChat: 'Chat schließen', openChat: 'Chat öffnen',
    menuTitle: 'Unterhaltungen', history: 'Verlauf', swipeHint: 'Zum Löschen nach links wischen', delete: 'Löschen',
    deleteAll: 'Alle Unterhaltungen löschen', noHistory: 'Keine früheren Unterhaltungen.',
    helpful: 'Hilfreich', notHelpful: 'Nicht hilfreich', message: 'Nachricht', typing: 'Der Assistent schreibt', suggested: 'Vorgeschlagene Antworten', scrollDown: 'Zur neuesten Nachricht',
    messageTooLong: 'Ihre Nachricht ist zu lang. Das Maximum sind 4.000 Zeichen.',
  },
  ro: {
    openMenu: 'Deschide meniul', closeMenu: 'Închide meniul', closeChat: 'Închide chatul', openChat: 'Deschide chatul',
    menuTitle: 'Conversații', history: 'Istoric', swipeHint: 'Glisează la stânga pentru a șterge', delete: 'Șterge',
    deleteAll: 'Șterge toate conversațiile', noHistory: 'Nicio conversație anterioară.',
    helpful: 'Util', notHelpful: 'Nu a fost util', message: 'Mesaj', typing: 'Asistentul scrie', suggested: 'Răspunsuri sugerate', scrollDown: 'Mergi la cel mai nou mesaj',
    messageTooLong: 'Mesajul este prea lung. Maximul este de 4.000 de caractere.',
  },
  fr: {
    openMenu: 'Ouvrir le menu', closeMenu: 'Fermer le menu', closeChat: 'Fermer le chat', openChat: 'Ouvrir le chat',
    menuTitle: 'Conversations', history: 'Historique', swipeHint: 'Glissez vers la gauche pour supprimer', delete: 'Supprimer',
    deleteAll: 'Supprimer toutes les conversations', noHistory: 'Aucune conversation précédente.',
    helpful: 'Utile', notHelpful: 'Pas utile', message: 'Message', typing: "L'assistant écrit", suggested: 'Réponses suggérées', scrollDown: 'Aller au dernier message',
    messageTooLong: 'Votre message est trop long. Le maximum est de 4 000 caractères.',
  },
  es: {
    openMenu: 'Abrir menú', closeMenu: 'Cerrar menú', closeChat: 'Cerrar chat', openChat: 'Abrir chat',
    menuTitle: 'Conversaciones', history: 'Historial', swipeHint: 'Desliza a la izquierda para eliminar', delete: 'Eliminar',
    deleteAll: 'Eliminar todas las conversaciones', noHistory: 'No hay conversaciones anteriores.',
    helpful: 'Útil', notHelpful: 'No útil', message: 'Mensaje', typing: 'El asistente está escribiendo', suggested: 'Respuestas sugeridas', scrollDown: 'Ir al mensaje más reciente',
    messageTooLong: 'El mensaje es demasiado largo. El máximo es de 4000 caracteres.',
  },
  it: {
    openMenu: 'Apri menu', closeMenu: 'Chiudi menu', closeChat: 'Chiudi chat', openChat: 'Apri chat',
    menuTitle: 'Conversazioni', history: 'Cronologia', swipeHint: 'Scorri a sinistra per eliminare', delete: 'Elimina',
    deleteAll: 'Elimina tutte le conversazioni', noHistory: 'Nessuna conversazione precedente.',
    helpful: 'Utile', notHelpful: 'Non utile', message: 'Messaggio', typing: "L'assistente sta scrivendo", suggested: 'Risposte suggerite', scrollDown: "Vai all'ultimo messaggio",
    messageTooLong: 'Il messaggio è troppo lungo. Il massimo è di 4.000 caratteri.',
  },
};

/** The strings for `language` (ISO 639-1), falling back to English. */
export function uiStrings(language?: string): UiStrings {
  return STRINGS[(language ?? '').toLowerCase().slice(0, 2)] ?? STRINGS.en!;
}
