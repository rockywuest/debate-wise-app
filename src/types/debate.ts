export type ArgumentStance = 'pro' | 'contra' | 'neutral';

export interface Debate {
  id: string;
  titel: string;
  beschreibung: string | null;
  erstellt_von: string;
  erstellt_am: string;
}

export interface DebateArgument {
  id: string;
  argument_text: string;
  argument_typ: ArgumentStance;
  autor_name: string | null;
  benutzer_id: string;
  erstellt_am: string;
  eltern_id: string | null;
}

export type NestedArgument = DebateArgument & {
  children: NestedArgument[];
};
