import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Statement,
  VariableSymbol,
  Instruction,
  ConsoleMessage,
  Language,
  DeclareBlock,
  AssignBlock,
  InputBlock,
  OutputBlock,
  ForBlock,
  CallBlock,
  ForwardBlock,
  TurnBlock,
  PenBlock
} from '../types/flow';
import { ExpressionParser } from '../utils/parser';
import { generateId } from '../utils/fprgParser';
import {
  createTurtleState,
  moveTurtle,
  rotateTurtle,
  homeTurtle,
  clearTurtle,
  setPenColor,
  normalizePenColor,
  TurtleState
} from '../utils/turtle';

export type AppLayout = 'flowchart_only' | 'flow_console' | 'flow_variables' | 'triple_split' | 'flow_code';

// LOCALSTORAGE PERSISTENCE CONFIGURATION
const STORAGE_KEY = 'flowonline2_program';
const AUTHOR_KEY = 'flowonline2_author';
const STORAGE_VERSION = 1;

interface SavedProgram {
  statements: Statement[];
  programTitle: string;
  programAuthor: string;
  version: number;
}

const isValidStatement = (value: unknown): value is Statement => {
  if (value === null || typeof value !== 'object') return false;
  const stmt = value as Partial<Statement>;
  return typeof stmt.id === 'string' && typeof stmt.type === 'string';
};

const loadSavedProgram = (): SavedProgram | null => {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedProgram;
    if (!Array.isArray(parsed.statements) || !parsed.statements.every(isValidStatement)) {
      // Corrupted data: clear it so the app doesn't crash
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (typeof parsed.programTitle !== 'string') parsed.programTitle = 'Untitled Program';
    if (typeof parsed.programAuthor !== 'string') parsed.programAuthor = '';
    return parsed;
  } catch {
    return null;
  }
};
const evaluateTurtleNumber = (parser: ExpressionParser, expression: string, blockName: string): number => {
  if (!expression.trim()) throw new Error(`Incomplete block: ${blockName} expression is empty.`);
  const value = parser.parseAndEvaluate(expression);
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${blockName} expression '${expression}' is not a number.`);
  }
  return value;
};

export type ColorSchemeType = 'classic' | 'pastel' | 'vibrant' | 'retro' | 'twilight' | 'black_white';

interface FlowContextType {
  // Flowchart state
  statements: Statement[];
  programTitle: string;
  programAuthor: string;
  setProgramTitle: (t: string) => void;
  setProgramAuthor: (a: string) => void;
  
  // App Layout MDI Splitting
  layout: AppLayout;
  setLayout: (l: AppLayout) => void;
  
  // Color Scheme (Flowchart Styles)
  colorScheme: ColorSchemeType;
  setColorScheme: (s: ColorSchemeType) => void;

  // Global shared zoom state
  zoom: number;
  setZoom: (z: number | ((prev: number) => number)) => void;
  
  // Execution state
  variables: Record<string, VariableSymbol>;
  currentBlockId: string | null;
  executionStatus: 'idle' | 'running' | 'paused' | 'stopped' | 'input_pause' | 'error' | 'finished';
  consoleMessages: ConsoleMessage[];
  speed: number; // 1 to 100
  setSpeed: (s: number) => void;
  
  // Interactivity
  language: Language;
  setLanguage: (lang: Language) => void;
  
  // Undo / Redo
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  
  // Flowchart Editing Actions
  addBlock: (targetId: string | 'main_start' | 'main_end', type: 'declare' | 'assign' | 'input' | 'output' | 'if' | 'while' | 'for' | 'do' | 'call' | 'comment' | 'forward' | 'turn' | 'home' | 'clear' | 'pen') => void;
  deleteBlock: (id: string) => void;
  updateBlock: (id: string, updatedFields: Partial<Statement>) => void;
  clearAll: () => void;
  /**
   * Clear persisted localStorage entries. Optional `alsoClearCurrentWork`
   * flag (default `false`) extends the clear to:
   *   - AUTHOR_KEY + flowonline2_mobile_view + flowonline2_autosave
   *   - Reset in-memory state (statements/title/author/history/selection)
   *   - Cancel any pending debounced save + sync latestSaveRef so the
   *     cleared state stays cleared (no debounce can resurrect it).
   */
  clearLocalStorage: (opts?: { alsoClearCurrentWork?: boolean }) => void;
  loadProgram: (statements: Statement[], title: string, author: string) => void;
  
  // Modal Editor state
  editingBlock: Statement | null;
  openEditor: (block: Statement) => void;
  closeEditor: () => void;
  saveBlockFields: (fields: Partial<Statement>) => void;
  
  // Execution actions
  startRun: () => void;
  stepRun: () => void;
  pauseRun: () => void;
  stopRun: () => void;
  submitInput: (val: string) => void;
  clearConsole: () => void;

  // Turtle Graphics output
  turtle: TurtleState;
  closeTurtle: () => void;
  clearTurtleView: () => void;

  // SINGLE BLOCK SELECTION, COPY & PASTE (FOR 100% BACKWARDS COMPATIBILITY!)
  selectedBlockId: string | null;
  setSelectedBlockId: (id: string | null) => void;
  copiedBlock: Statement | null;
  setCopiedBlock: (block: Statement | null) => void;
  copyBlock: (id: string) => void;
  cutBlock: (id: string) => void;
  pasteBlock: (targetId?: string | 'main_start' | 'main_end') => void;

  // MULTIPLE BLOCK SELECTION, COPY & PASTE (FLOWGORTHM WIN32 FIDELITY!)
  selectedBlockIds: string[];
  setSelectedBlockIds: (ids: string[]) => void;
  copiedBlocks: Statement[];
  setCopiedBlocks: (blocks: Statement[]) => void;
  copyBlocks: (ids: string[]) => void;
  cutBlocks: (ids: string[]) => void;
  pasteBlocks: (targetId?: string | 'main_start' | 'main_end') => void;
  deleteBlocks: (ids: string[]) => void;
}

const FlowContext = createContext<FlowContextType | undefined>(undefined);

// CASE INSENSITIVE VARIABLE LOOKUP HELPER
export const getVariableSymbol = (name: string, env: Record<string, VariableSymbol>): VariableSymbol | undefined => {
  const lowerName = name.toLowerCase();
  const matchedKey = Object.keys(env).find(k => k.toLowerCase() === lowerName);
  return matchedKey ? env[matchedKey] : undefined;
};

// RECURSIVE DEEP COPY BLOCK ID GENERATOR (PREVENTS ID COLLISION CONFLICTS ON PASTE!)
export function regenerateBlockIds(stmt: Statement): Statement {
  const copy = structuredClone(stmt);
  
  const recurse = (s: Statement) => {
    s.id = generateId();
    if (s.type === 'if') {
      s.thenBranch.forEach(recurse);
      s.elseBranch.forEach(recurse);
    } else if (s.type === 'while' || s.type === 'for' || s.type === 'do') {
      s.body.forEach(recurse);
    }
  };
  
  recurse(copy);
  return copy;
}

// RECURSIVE TREE SEARCH FIND BY ID HELPER
export const findBlockById = (list: Statement[], id: string): Statement | null => {
  for (const item of list) {
    if (item.id === id) return item;
    if (item.type === 'if') {
      const found = findBlockById(item.thenBranch, id);
      if (found) return found;
      const foundElse = findBlockById(item.elseBranch, id);
      if (foundElse) return foundElse;
    } else if (item.type === 'while' || item.type === 'for' || item.type === 'do') {
      const found = findBlockById(item.body, id);
      if (found) return found;
    }
  }
  return null;
};

// RECURSIVE INSERT AFTER NODE (Used for Pasting blocks in correct order!)
export const recursiveInsertAfter = (list: Statement[], targetId: string, newBlock: Statement): boolean => {
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (item.id === targetId) {
      list.splice(i + 1, 0, newBlock);
      return true;
    }
    if (item.type === 'if') {
      if (recursiveInsertAfter(item.thenBranch, targetId, newBlock)) return true;
      if (recursiveInsertAfter(item.elseBranch, targetId, newBlock)) return true;
    } else if (item.type === 'while' || item.type === 'do' || item.type === 'for') {
      if (recursiveInsertAfter(item.body, targetId, newBlock)) return true;
    }
  }
  return false;
};

// RECURSIVE INSERT BEFORE NODE (Used for + Inserters above nodes — solves visual bug!)
export const recursiveInsertBefore = (list: Statement[], targetId: string, newBlock: Statement): boolean => {
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (item.id === targetId) {
      list.splice(i, 0, newBlock);
      return true;
    }
    if (item.type === 'if') {
      if (recursiveInsertBefore(item.thenBranch, targetId, newBlock)) return true;
      if (recursiveInsertBefore(item.elseBranch, targetId, newBlock)) return true;
    } else if (item.type === 'while' || item.type === 'do' || item.type === 'for') {
      if (recursiveInsertBefore(item.body, targetId, newBlock)) return true;
    }
  }
  return false;
};

// RECURSIVE APPEND BLOCK TO END OF CORRESPONDING BRANCH
export const insertIntoBranch = (list: Statement[], parentId: string, branchType: string, newBlock: Statement): boolean => {
  for (const item of list) {
    if (item.id === parentId) {
      if (item.type === 'if') {
        if (branchType === 'then') {
          item.thenBranch.push(newBlock);
          return true;
        } else if (branchType === 'else') {
          item.elseBranch.push(newBlock);
          return true;
        }
      } else if (item.type === 'while' || item.type === 'for' || item.type === 'do') {
        if (branchType === 'body') {
          item.body.push(newBlock);
          return true;
        }
      }
    }
    if (item.type === 'if') {
      if (insertIntoBranch(item.thenBranch, parentId, branchType, newBlock)) return true;
      if (insertIntoBranch(item.elseBranch, parentId, branchType, newBlock)) return true;
    } else if (item.type === 'while' || item.type === 'for' || item.type === 'do') {
      if (insertIntoBranch(item.body, parentId, branchType, newBlock)) return true;
    }
  }
  return false;
};

export const FlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Detect persisted author name (survives flowchart clear)
  const detectAuthor = (): string => {
    try {
      if (typeof window === 'undefined') return '';
      return window.localStorage.getItem(AUTHOR_KEY) || '';
    } catch {
      return '';
    }
  };

  // Master diagram states (loaded once from localStorage to avoid race conditions and extra renders)
  const [savedData] = useState(() => loadSavedProgram());
  const [statements, setStatements] = useState<Statement[]>(() => savedData?.statements ?? []);
  const [programTitle, setProgramTitleState] = useState(() => savedData?.programTitle ?? 'Untitled Program');
  const [programAuthor, setProgramAuthorState] = useState(() => savedData?.programAuthor || detectAuthor());

  // Win32 MDI Layout split state
  const [layout, setLayout] = useState<AppLayout>(() =>
    typeof window !== 'undefined' && window.innerHeight < window.innerWidth
      ? 'flowchart_only'
      : 'triple_split'
  );

  // Color Scheme (Flowchart Styles)
  const [colorScheme, setColorScheme] = useState<ColorSchemeType>('classic');

  // Shared zoom state
  const [zoom, setZoom] = useState<number>(1.0);

  // MULTIPLE BLOCK SELECTION, COPY & PASTE (WINDOWS FIDELITY STATES!)
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [copiedBlocks, setCopiedBlocks] = useState<Statement[]>([]);

  // BACKWARDS-COMPATIBLE GETTERS & SETTERS (Keeps other modules working flawlessly!)
  const selectedBlockId = selectedBlockIds.length > 0 ? selectedBlockIds[selectedBlockIds.length - 1] : null;
  const setSelectedBlockId = (id: string | null) => {
    setSelectedBlockIds(id ? [id] : []);
  };

  const copiedBlock = copiedBlocks.length > 0 ? copiedBlocks[copiedBlocks.length - 1] : null;
  const setCopiedBlock = (block: Statement | null) => {
    setCopiedBlocks(block ? [block] : []);
  };

  // History for undo/redo
  const [undoStack, setUndoStack] = useState<Array<{ statements: Statement[]; title: string; author: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ statements: Statement[]; title: string; author: string }>>([]);

  // Language translation selector (DEFAULT: English US!)
  const [language, setLanguage] = useState<Language>('en');

  // VM Execution state
  const [variables, setVariables] = useState<Record<string, VariableSymbol>>({});
  const [currentBlockId, setCurrentBlockId] = useState<string | null>(null);
  const [executionStatus, setExecutionStatus] = useState<FlowContextType['executionStatus']>('idle');
  const [consoleMessages, setConsoleMessages] = useState<ConsoleMessage[]>([]);
  
  // Default speed set to maximum (100) as requested!
  const [speed, setSpeed] = useState<number>(100);

  // Turtle Graphics state (mutated in place by the VM, replaced shallowly for React)
  const [turtle, setTurtle] = useState<TurtleState>(() => createTurtleState());
  const turtleRef = useRef<TurtleState>(turtle);
  const resetTurtle = () => {
    const fresh = createTurtleState(turtleRef.current.runId + 1);
    turtleRef.current = fresh;
    setTurtle(fresh);
  };
  const closeTurtle = () => {
    turtleRef.current.visible = false;
    setTurtle({ ...turtleRef.current });
  };
  const clearTurtleView = () => {
    clearTurtle(turtleRef.current);
    setTurtle({ ...turtleRef.current });
  };

  // Editor states
  const [editingBlock, setEditingBlock] = useState<Statement | null>(null);

  // DRY helper: persist current state to localStorage
  const persistToStorage = (s: Statement[], t: string, a: string) => {
    if (typeof window === 'undefined') return;
    try {
      const data: SavedProgram = { statements: s, programTitle: t, programAuthor: a, version: STORAGE_VERSION };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (a) window.localStorage.setItem(AUTHOR_KEY, a);
    } catch (e) {
      console.warn('Failed to save flowchart to localStorage:', e);
    }
  };

  // Debounced localStorage persistence (prevents UI freeze from synchronous writes on every keystroke)
  const latestSaveRef = useRef({ statements, programTitle, programAuthor });
  latestSaveRef.current = { statements, programTitle, programAuthor };

  const saveTimeoutRef = useRef<number | null>(null);
  const storageClearPendingRef = useRef(false);
  useEffect(() => {
    if (storageClearPendingRef.current) {
      const isClearedState = statements.length === 0 && programTitle === 'Untitled Program' && programAuthor === '';
      if (isClearedState) return;
      storageClearPendingRef.current = false;
    }

    if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = window.setTimeout(() => {
      const { statements: s, programTitle: t, programAuthor: a } = latestSaveRef.current;
      persistToStorage(s, t, a);
    }, 500);
    return () => {
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    };
  }, [statements, programTitle, programAuthor]);

  // Save immediately on unmount using latest ref (avoids stale closure)
  useEffect(() => {
    return () => {
      if (storageClearPendingRef.current) return;
      const { statements: s, programTitle: t, programAuthor: a } = latestSaveRef.current;
      persistToStorage(s, t, a);
    };
  }, []);

  // VM Compiler execution references
  const instructionsRef = useRef<Instruction[]>([]);
  const pcRef = useRef<number>(0);
  const variablesRef = useRef<Record<string, VariableSymbol>>({});
  const intervalIdRef = useRef<number | null>(null);

  // Push history state helper
  const pushHistory = (newStmts: Statement[], newTitle = programTitle, newAuthor = programAuthor) => {
    setUndoStack((prev) => [...prev.slice(-49), { statements: newStmts, title: newTitle, author: newAuthor }]);
    setRedoStack([]); // clear redo
    setStatements(newStmts);
    setProgramTitleState(newTitle);
    setProgramAuthorState(newAuthor);
  };

  const setProgramTitle = (t: string) => {
    pushHistory(statements, t, programAuthor);
  };
  
  const setProgramAuthor = (a: string) => {
    pushHistory(statements, programTitle, a);
  };

  const undo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, prev.length - 1));
    setRedoStack((prev) => [...prev, { statements, title: programTitle, author: programAuthor }]);
    setStatements(previous.statements);
    setProgramTitleState(previous.title);
    setProgramAuthorState(previous.author);
    stopRun();
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, prev.length - 1));
    setUndoStack((prev) => [...prev, { statements, title: programTitle, author: programAuthor }]);
    setStatements(next.statements);
    setProgramTitleState(next.title);
    setProgramAuthorState(next.author);
    stopRun();
  };

  // CLEAR ALL
  const clearAll = () => {
    pushHistory([], 'Untitled Program', '');
    setProgramTitleState('Untitled Program');
    setProgramAuthorState('');
    setSelectedBlockIds([]);
    stopRun();
    resetTurtle();
  };

  // LOAD PROGRAM
  const loadProgram = (newStatements: Statement[], title: string, author: string) => {
    pushHistory(newStatements, title, author);
    setSelectedBlockIds([]);
    stopRun();
    resetTurtle();
  };

  // CLEAR LOCAL STORAGE (remove saved flowchart backup)
  //
  // Default behavior (no args, backward-compatible):
  //   - Removes STORAGE_KEY (`flowonline2_program`) only.
  //   - The in-memory `statements`/title/author stay untouched so the
  //     user's in-progress work survives. The next render's debounced
  //     save keeps persisting the in-memory work to the legacy save slot.
  //
  // With `alsoClearCurrentWork = true`:
  //   - Removes AUTHOR_KEY (`flowonline2_author`),
  //     `flowonline2_mobile_view`, and `flowonline2_autosave` too.
  //   - Cancels any in-flight debounced save so it can't resurrect the
  //     cleared data, then synchronously overwrites `latestSaveRef`
  //     with the empty-state tuple.
  //   - Resets in-memory state: statements=[], title="Untitled Program",
  //     author="", undoStack=[], redoStack=[], selectedBlockIds=[],
  //     and stops any running VM.
  //
  // Architecture invariant: the localStorage phase and the in-memory
  // reset phase are deliberately split across the try/catch boundary.
  // If a localStorage call throws (e.g. quota / private-mode browser),
  // we bail BEFORE touching the in-memory state, so the user's canvas
  // is preserved rather than half-cleared.
  //
  // This is the single source of truth for "clear storage" so future
  // localStorage keys (e.g. layout / colorScheme if we ever persist
  // them) should be added here, not at every call site.
  const clearLocalStorage = (opts?: { alsoClearCurrentWork?: boolean }) => {
    try {
      if (typeof window === 'undefined') return;

      // (A) Clear the saved backup first. Suppress the next persistence
      //     cycle for both modes: the user explicitly asked to remove the
      //     saved data, so it must not be recreated until a later edit.
      window.localStorage.removeItem(STORAGE_KEY);
      storageClearPendingRef.current = true;

      // Cancel any pending debounced save for both clear modes so the
      // explicitly removed backup cannot be recreated immediately.
      if (saveTimeoutRef.current !== null) {
        window.clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }

      if (!opts?.alsoClearCurrentWork) return;

      // Synchronously update the latest-save ref so the unmount
      //     effect (if it fires immediately) only persists empty data.
      latestSaveRef.current = {
        statements: [],
        programTitle: 'Untitled Program',
        programAuthor: '',
      };

      // (3) Remove the remaining known keys.
      window.localStorage.removeItem(AUTHOR_KEY);
      window.localStorage.removeItem('flowonline2_mobile_view');
      window.localStorage.removeItem('flowonline2_autosave');
    } catch (e) {
      console.warn('Failed to clear localStorage:', e);
      // Bail so a half-cleared state doesn't leave the in-memory chart
      // ~out of sync with what localStorage now contains.
      return;
    }

    // (B) State-reset phase — OUTSIDE the try/catch so React state
    // setters cannot be partially applied. Either the storage phase
    // succeeded and we reset in full, or we returned early above and
    // the user's canvas stays untouched.
    if (opts?.alsoClearCurrentWork) {
      setStatements([]);
      setProgramTitleState('Untitled Program');
      setProgramAuthorState('');
      setUndoStack([]);
      setRedoStack([]);
      setSelectedBlockIds([]);
      stopRun();
    }
  };

  // FLOWCHART EDIT ACTIONS (INSERT / REMOVE / UPDATE)
  const addBlock = (targetId: string | 'main_start' | 'main_end', type: 'declare' | 'assign' | 'input' | 'output' | 'if' | 'while' | 'for' | 'do' | 'call' | 'comment' | 'forward' | 'turn' | 'home' | 'clear' | 'pen') => {
    let newBlock: Statement;
    const randomId = generateId();

    switch (type) {
      case 'declare':
        newBlock = { id: randomId, type: 'declare', variableName: 'x', variableType: 'Integer', isArray: false, arraySize: '' };
        break;
      case 'assign':
        newBlock = { id: randomId, type: 'assign', variableName: 'x', expression: '0' };
        break;
      case 'input':
        newBlock = { id: randomId, type: 'input', variableName: 'x' };
        break;
      case 'output':
        newBlock = { id: randomId, type: 'output', expression: '"Output"', newline: true };
        break;
      case 'if':
        newBlock = { id: randomId, type: 'if', condition: 'True', thenBranch: [], elseBranch: [] };
        break;
      case 'while':
        newBlock = { id: randomId, type: 'while', condition: 'False', body: [] };
        break;
      case 'for':
        newBlock = { id: randomId, type: 'for', variableName: 'i', startValue: '1', endValue: '10', direction: 'inc', stepValue: '1', body: [] };
        break;
      case 'do':
        newBlock = { id: randomId, type: 'do', condition: 'False', body: [] };
        break;
      case 'call':
        newBlock = { id: randomId, type: 'call', functionName: 'MyFunction', arguments: '' };
        break;
      case 'comment':
        newBlock = { id: randomId, type: 'comment', text: 'Write comment here' };
        break;
      case 'forward':
        newBlock = { id: randomId, type: 'forward', expression: '', pen: 'down' };
        break;
      case 'turn':
        newBlock = { id: randomId, type: 'turn', expression: '', rotate: 'right' };
        break;
      case 'home':
        newBlock = { id: randomId, type: 'home' };
        break;
      case 'clear':
        newBlock = { id: randomId, type: 'clear' };
        break;
      case 'pen':
        newBlock = { id: randomId, type: 'pen', color: 'black' };
        break;
    }

    const copy = structuredClone(statements);

    if (targetId === 'main_start') {
      copy.unshift(newBlock);
    } else if (targetId === 'main_end') {
      copy.push(newBlock);
    } else if (targetId.startsWith('branch_end:')) {
      // Append block to end of nested branch/body!
      const [, parentId, branchType] = targetId.split(':');
      const inserted = insertIntoBranch(copy, parentId, branchType, newBlock);
      if (!inserted) {
        console.warn(`Could not insert block at branch end of parent ${parentId}.`);
      }
    } else {
      // Insert BEFORE node targetId (Solves ordering and nested-list bugs!)
      const inserted = recursiveInsertBefore(copy, targetId, newBlock);
      if (!inserted) {
        console.warn(`Could not find target ID ${targetId} to insert before.`);
      }
    }

    pushHistory(copy);
    stopRun();

    // Home and Clear have no Flowgorithm properties dialog.
    if (type !== 'home' && type !== 'clear') setEditingBlock(newBlock);
  };

  const deleteBlock = (id: string) => {
    deleteBlocks([id]);
  };

  const updateBlock = (id: string, updatedFields: Partial<Statement>) => {
    const copy = structuredClone(statements);
    const updated = recursiveUpdate(copy, id, updatedFields);
    if (updated) {
      pushHistory(copy);
      stopRun();
    }
  };

  // RECURSIVE FLOWCHART MODIFIERS
  const recursiveDelete = (list: Statement[], id: string): boolean => {
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.id === id) {
        list.splice(i, 1);
        return true;
      }

      if (item.type === 'if') {
        if (recursiveDelete(item.thenBranch, id)) return true;
        if (recursiveDelete(item.elseBranch, id)) return true;
      } else if (item.type === 'while' || item.type === 'do' || item.type === 'for') {
        if (recursiveDelete(item.body, id)) return true;
      }
    }
    return false;
  };

  const recursiveUpdate = (list: Statement[], id: string, updatedFields: Partial<Statement>): boolean => {
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.id === id) {
        list[i] = { ...item, ...updatedFields } as Statement;
        return true;
      }

      if (item.type === 'if') {
        if (recursiveUpdate(item.thenBranch, id, updatedFields)) return true;
        if (recursiveUpdate(item.elseBranch, id, updatedFields)) return true;
      } else if (item.type === 'while' || item.type === 'do' || item.type === 'for') {
        if (recursiveUpdate(item.body, id, updatedFields)) return true;
      }
    }
    return false;
  };

  // MULTIPLE BLOCKS COPY, CUT, PASTE AND DELETE (FLOWGORTHM FULL FIDELITY!)
  const copyBlock = (id: string) => copyBlocks([id]);
  const cutBlock = (id: string) => cutBlocks([id]);
  const pasteBlock = (targetId?: string | 'main_start' | 'main_end') => pasteBlocks(targetId);

  const copyBlocks = (ids: string[]) => {
    const list: Statement[] = [];
    for (const id of ids) {
      const block = findBlockById(statements, id);
      if (block) list.push(block);
    }
    if (list.length > 0) {
      setCopiedBlocks(list);
    }
  };

  const cutBlocks = (ids: string[]) => {
    copyBlocks(ids);
    deleteBlocks(ids);
  };

  const deleteBlocks = (ids: string[]) => {
    const copy = structuredClone(statements);
    let anyDeleted = false;
    for (const id of ids) {
      if (recursiveDelete(copy, id)) {
        anyDeleted = true;
      }
    }
    if (anyDeleted) {
      pushHistory(copy);
      setSelectedBlockIds([]); // Reset selection
      stopRun();
    }
  };

  const pasteBlocks = (targetId?: string | 'main_start' | 'main_end') => {
    if (copiedBlocks.length === 0) return;

    // Default to pasting after the last selected block if any, or main_end
    const resolvedTargetId = targetId || (selectedBlockIds.length > 0 ? selectedBlockIds[selectedBlockIds.length - 1] : 'main_end');

    const copy = structuredClone(statements);
    const pastedIds: string[] = [];

    let activeTargetId = resolvedTargetId;
    for (const blockToPaste of copiedBlocks) {
      const newBlock = regenerateBlockIds(blockToPaste);
      pastedIds.push(newBlock.id);

      if (activeTargetId === 'main_start') {
        copy.unshift(newBlock);
        activeTargetId = newBlock.id;
      } else if (activeTargetId === 'main_end') {
        copy.push(newBlock);
        activeTargetId = newBlock.id;
      } else if (activeTargetId.startsWith('branch_end:')) {
        const [, parentId, branchType] = activeTargetId.split(':');
        const inserted = insertIntoBranch(copy, parentId, branchType, newBlock);
        if (inserted) {
          activeTargetId = newBlock.id; // next block pastes AFTER newly pasted block!
        }
      } else {
        // Paste AFTER activeTargetId
        const inserted = recursiveInsertAfter(copy, activeTargetId, newBlock);
        if (inserted) {
          activeTargetId = newBlock.id;
        }
      }
    }

    pushHistory(copy);
    stopRun();
    setSelectedBlockIds(pastedIds); // Select the pasted blocks altogether!
  };

  // KEYBOARD DELETION & CLIPBOARD COMMANDS EMULATION (SUPPORT MULTI-SELECTION BATCHES!)
  // Refs for stable keydown listener (avoids re-registration on every selection change)
  const selectedBlockIdsRef = useRef<string[]>(selectedBlockIds);
  const copiedBlocksRef = useRef<Statement[]>(copiedBlocks);
  selectedBlockIdsRef.current = selectedBlockIds;
  copiedBlocksRef.current = copiedBlocks;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if inside an active form/input/textarea/select
      const tag = document.activeElement?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const ids = selectedBlockIdsRef.current;
      if (ids.length > 0) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          deleteBlocks(ids);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          copyBlocks(ids);
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
          e.preventDefault();
          cutBlocks(ids);
        }
      }

      // Ctrl+V Paste anywhere on the graph (defaults to inserting after selected or at the end!)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (copiedBlocks.length > 0) {
          e.preventDefault();
          pasteBlocks();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // MODAL EDITOR HANDLERS
  const openEditor = (block: Statement) => {
    if (block.type === 'home' || block.type === 'clear') return;
    setEditingBlock(block);
  };
  const closeEditor = () => setEditingBlock(null);
  const saveBlockFields = (fields: Partial<Statement>) => {
    if (editingBlock) {
      updateBlock(editingBlock.id, fields);
      setEditingBlock(null);
    }
  };

  // VIRTUAL MACHINE COMPILER
  const compileProgram = (): Instruction[] => {
    const insts: Instruction[] = [];
    
    // Add start execution block highlight
    insts.push({ op: 'HIGHLIGHT', blockId: 'main_start' });
    
    compileList(statements, insts);
    
    // Add final end execution block highlight
    insts.push({ op: 'HIGHLIGHT', blockId: 'main_end' });
    
    return insts;
  };

  const compileList = (list: Statement[], insts: Instruction[]) => {
    for (const s of list) {
      insts.push({ op: 'HIGHLIGHT', blockId: s.id });

      switch (s.type) {
        case 'declare':
          insts.push({ op: 'DECLARE', blockId: s.id, args: s });
          break;
        case 'assign':
          insts.push({ op: 'ASSIGN', blockId: s.id, args: s });
          break;
        case 'input':
          insts.push({ op: 'INPUT_PROMPT', blockId: s.id, args: s });
          break;
        case 'output':
          insts.push({ op: 'OUTPUT', blockId: s.id, args: s });
          break;
        case 'call':
          insts.push({ op: 'CALL_FUNC', blockId: s.id, args: s });
          break;
        case 'comment':
          // No-op execution
          break;
        case 'forward':
          insts.push({ op: 'FORWARD', blockId: s.id, args: s });
          break;
        case 'turn':
          insts.push({ op: 'TURN', blockId: s.id, args: s });
          break;
        case 'home':
          insts.push({ op: 'HOME', blockId: s.id, args: s });
          break;
        case 'clear':
          insts.push({ op: 'CLEAR', blockId: s.id, args: s });
          break;
        case 'pen':
          insts.push({ op: 'PEN', blockId: s.id, args: s });
          break;
        case 'if': {
          const jumpIfFalseIdx = insts.length;
          insts.push({ op: 'JUMP_IF_FALSE', blockId: s.id, args: { condition: s.condition, targetIdx: -1 } });
          
          compileList(s.thenBranch, insts);
          
          const jumpToEndIdx = insts.length;
          insts.push({ op: 'JUMP', blockId: s.id, args: { targetIdx: -1 } });
          
          const elseStartIdx = insts.length;
          compileList(s.elseBranch, insts);
          
          const endIdx = insts.length;
          
          // Patch offsets
          insts[jumpIfFalseIdx].args.targetIdx = elseStartIdx;
          insts[jumpToEndIdx].args.targetIdx = endIdx;
          break;
        }
        case 'while': {
          const loopHeaderIdx = insts.length - 1; // highlight is already compiled
          const jumpIfFalseIdx = insts.length;
          insts.push({ op: 'JUMP_IF_FALSE', blockId: s.id, args: { condition: s.condition, targetIdx: -1 } });
          
          compileList(s.body, insts);
          
          // Loop back to check condition
          insts.push({ op: 'JUMP', blockId: s.id, args: { targetIdx: loopHeaderIdx } });
          
          const endIdx = insts.length;
          insts[jumpIfFalseIdx].args.targetIdx = endIdx;
          break;
        }
        case 'for': {
          // 1. Assign loop variable its initial value
          insts.push({ op: 'INIT_FOR', blockId: s.id, args: s });
          
          const conditionCheckIdx = insts.length;
          // 2. Condition check: jump if condition is false
          const jumpIfFalseIdx = insts.length;
          insts.push({ op: 'JUMP_IF_FALSE', blockId: s.id, args: { condition: 'FOR_COND_CHECK', targetIdx: -1, forBlock: s } });
          
          // 3. Body
          compileList(s.body, insts);
          
          // 4. Update index (increase or decrease step)
          insts.push({ op: 'STEP_FOR', blockId: s.id, args: s });
          
          // 5. Jump back to condition
          insts.push({ op: 'JUMP', blockId: s.id, args: { targetIdx: conditionCheckIdx } });
          
          const endIdx = insts.length;
          insts[jumpIfFalseIdx].args.targetIdx = endIdx;
          break;
        }
        case 'do': {
          const loopStartIdx = insts.length;
          
          compileList(s.body, insts);
          
          // Highlight condition check
          insts.push({ op: 'HIGHLIGHT', blockId: s.id });
          
          // Jump to start if condition is true
          const checkIdx = insts.length;
          insts.push({ op: 'JUMP_IF_FALSE', blockId: s.id, args: { condition: s.condition, targetIdx: checkIdx + 2 } });
          insts.push({ op: 'JUMP', blockId: s.id, args: { targetIdx: loopStartIdx } });
          break;
        }
      }
    }
  };

  // VM STEP EXECUTOR
  const executeStep = (): boolean => {
    const insts = instructionsRef.current;
    const pc = pcRef.current;

    if (pc < 0 || pc >= insts.length) {
      setExecutionStatus('finished');
      setCurrentBlockId(null);
      addConsoleMessage('system', '--- Program Terminated Successfully ---');
      return false; // stop VM
    }

    const inst = insts[pc];
    setCurrentBlockId(inst.blockId);
    pcRef.current = pc + 1;

    try {
      const parser = new ExpressionParser(variablesRef.current);

      switch (inst.op) {
        case 'HIGHLIGHT':
          break;

        case 'DECLARE': {
          const b = inst.args as DeclareBlock;
          const varNames = b.variableName.split(',').map((n) => n.trim());
          
          for (const name of varNames) {
            if (!name) continue;
            let val: any = 0;
            if (b.variableType === 'String') val = '';
            if (b.variableType === 'Boolean') val = false;

            let size = 0;
            if (b.isArray) {
              const parsedSize = parser.parseAndEvaluate(b.arraySize);
              size = Math.max(1, Math.floor(Number(parsedSize)));
              val = new Array(size).fill(b.variableType === 'String' ? '' : b.variableType === 'Boolean' ? false : 0);
            }

            variablesRef.current[name] = {
              name,
              type: b.variableType,
              isArray: b.isArray,
              arraySize: b.isArray ? size : undefined,
              value: val
            };
          }
          setVariables({ ...variablesRef.current });
          break;
        }

        case 'ASSIGN': {
          const b = inst.args as AssignBlock;
          const name = b.variableName.trim();
          const rValue = parser.parseAndEvaluate(b.expression);

          if (name.includes('[') && name.endsWith(']')) {
            const startBracket = name.indexOf('[');
            const arrName = name.substring(0, startBracket).trim();
            const indexExpr = name.substring(startBracket + 1, name.length - 1).trim();
            
            const indexParser = new ExpressionParser(variablesRef.current);
            const indexVal = Math.floor(Number(indexParser.parseAndEvaluate(indexExpr)));

            // CASE INSENSITIVE array symbol lookup
            const sym = getVariableSymbol(arrName, variablesRef.current);
            if (!sym) {
              throw new Error(`Array '${arrName}' not defined.`);
            }
            if (!sym.isArray) {
              throw new Error(`Variable '${arrName}' is not an array/vector.`);
            }
            if (indexVal < 0 || indexVal >= (sym.arraySize ?? 0)) {
              throw new Error(`Index ${indexVal} out of bounds for array '${arrName}' (size: ${sym.arraySize}).`);
            }

            let validatedVal = rValue;
            if (sym.type === 'Integer') validatedVal = Math.floor(Number(rValue));
            if (sym.type === 'Real') validatedVal = Number(rValue);
            if (sym.type === 'Boolean') validatedVal = Boolean(rValue);
            if (sym.type === 'String') validatedVal = String(rValue);

            // IMMUTABLE VALUE ARRAY REPLACEMENT (React-safe state updates!)
            const updatedArr = [...sym.value];
            updatedArr[indexVal] = validatedVal;
            variablesRef.current[sym.name] = {
              ...sym,
              value: updatedArr
            };
          } else {
            // CASE INSENSITIVE variable symbol lookup
            const sym = getVariableSymbol(name, variablesRef.current);
            if (!sym) {
              throw new Error(`Variable '${name}' is not declared.`);
            }

            let validatedVal = rValue;
            if (sym.type === 'Integer') validatedVal = Math.floor(Number(rValue));
            if (sym.type === 'Real') validatedVal = Number(rValue);
            if (sym.type === 'Boolean') validatedVal = Boolean(rValue);
            if (sym.type === 'String') validatedVal = String(rValue);

            // IMMUTABLE VALUE SYMBOL REPLACEMENT (React-safe state updates!)
            variablesRef.current[sym.name] = {
              ...sym,
              value: validatedVal
            };
          }

          setVariables({ ...variablesRef.current });
          break;
        }

        case 'INPUT_PROMPT': {
          const b = inst.args as InputBlock;
          const name = b.variableName.trim();
          let targetName = name;

          if (name.includes('[') && name.endsWith(']')) {
            const startBracket = name.indexOf('[');
            targetName = name.substring(0, startBracket).trim();
          }

          // CASE INSENSITIVE variable symbol check
          const sym = getVariableSymbol(targetName, variablesRef.current);
          if (!sym) {
            throw new Error(`Input variable '${targetName}' is not defined.`);
          }

          setExecutionStatus('input_pause');
          addConsoleMessage('system', `Please enter a value for ${name}:`);
          
          if (intervalIdRef.current) {
            window.clearInterval(intervalIdRef.current);
            intervalIdRef.current = null;
          }
          return false;
        }

        case 'OUTPUT': {
          const b = inst.args as OutputBlock;
          const outVal = parser.parseAndEvaluate(b.expression);
          addConsoleMessage('output', String(outVal));
          break;
        }

        case 'JUMP':
          pcRef.current = inst.args.targetIdx;
          break;

        case 'JUMP_IF_FALSE': {
          const conditionStr = inst.args.condition;
          
          if (conditionStr === 'FOR_COND_CHECK') {
            const b = inst.args.forBlock as ForBlock;
            // CASE INSENSITIVE loop variable lookup
            const sym = getVariableSymbol(b.variableName, variablesRef.current);
            if (!sym) throw new Error(`Loop variable '${b.variableName}' not found.`);

            const currentIdxVal = Number(sym.value);
            const endVal = Number(parser.parseAndEvaluate(b.endValue));

            const isContinuing = b.direction === 'inc' 
              ? currentIdxVal <= endVal 
              : currentIdxVal >= endVal;

            if (!isContinuing) {
              pcRef.current = inst.args.targetIdx;
            }
          } else {
            const isTrue = Boolean(parser.parseAndEvaluate(conditionStr));
            if (!isTrue) {
              pcRef.current = inst.args.targetIdx;
            }
          }
          break;
        }

        case 'INIT_FOR': {
          const b = inst.args as ForBlock;
          const name = b.variableName;
          const startVal = parser.parseAndEvaluate(b.startValue);

          // CASE INSENSITIVE lookup
          const sym = getVariableSymbol(name, variablesRef.current);
          if (!sym) {
            throw new Error(`Loop variable '${name}' is not defined.`);
          }
          
          // IMMUTABLE VALUE SYMBOL REPLACEMENT
          variablesRef.current[sym.name] = {
            ...sym,
            value: sym.type === 'Integer' ? Math.floor(Number(startVal)) : Number(startVal)
          };
          setVariables({ ...variablesRef.current });
          break;
        }

        case 'STEP_FOR': {
          const b = inst.args as ForBlock;
          const name = b.variableName;
          const stepVal = Number(parser.parseAndEvaluate(b.stepValue));

          // CASE INSENSITIVE lookup
          const sym = getVariableSymbol(name, variablesRef.current);
          if (!sym) throw new Error(`Loop variable '${name}' is not defined.`);

          const currentVal = Number(sym.value);
          const increment = b.direction === 'inc' ? stepVal : -stepVal;
          
          // IMMUTABLE VALUE SYMBOL REPLACEMENT
          variablesRef.current[sym.name] = {
            ...sym,
            value: sym.type === 'Integer' ? Math.floor(currentVal + increment) : currentVal + increment
          };
          setVariables({ ...variablesRef.current });
          break;
        }

        case 'CALL_FUNC': {
          const b = inst.args as CallBlock;
          addConsoleMessage('system', `Function call: ${b.functionName}(${b.arguments || ''})`);
          break;
        }

        case 'FORWARD': {
          const b = inst.args as ForwardBlock;
          const distance = evaluateTurtleNumber(parser, b.expression, 'Forward');
          moveTurtle(turtleRef.current, distance, b.pen !== 'up');
          setTurtle({ ...turtleRef.current });
          break;
        }

        case 'TURN': {
          const b = inst.args as TurnBlock;
          const angle = evaluateTurtleNumber(parser, b.expression, 'Turn');
          rotateTurtle(turtleRef.current, angle, b.rotate);
          setTurtle({ ...turtleRef.current });
          break;
        }

        case 'HOME': {
          homeTurtle(turtleRef.current);
          setTurtle({ ...turtleRef.current });
          break;
        }

        case 'CLEAR': {
          clearTurtle(turtleRef.current);
          setTurtle({ ...turtleRef.current });
          break;
        }

        case 'PEN': {
          const b = inst.args as PenBlock;
          setPenColor(turtleRef.current, normalizePenColor(b.color));
          setTurtle({ ...turtleRef.current });
          break;
        }
      }
    } catch (e: unknown) {
      setExecutionStatus('error');
      addConsoleMessage('error', `Error block: ${e instanceof Error ? e.message : String(e)}`);
      setCurrentBlockId(inst.blockId);
      if (intervalIdRef.current) {
        window.clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
      return false;
    }

    return true;
  }

  // Full speed intentionally skips animation/highlight updates and executes the
  // VM in one turn, stopping only for user input or program termination.
  const runAtFullSpeed = () => {
    let steps = 0;
    const maxSteps = 1_000_000;
    while (steps < maxSteps && executeStep()) {
      steps += 1;
    }
    if (steps >= maxSteps) {
      setExecutionStatus('error');
      addConsoleMessage('error', 'Execution stopped: maximum step count exceeded.');
    }
  };

  // CONTROLS
  const startRun = () => {
    // CRITICAL REQUIREMENT: Automatically open the Console pane if it's currently hidden when we start running the flowchart!
    if (layout !== 'flow_console' && layout !== 'triple_split') {
      setLayout('triple_split'); // Automatically defaults to triple split (canvas + watch + console) for a perfect UX!
    }

    if (executionStatus === 'idle' || executionStatus === 'stopped' || executionStatus === 'finished' || executionStatus === 'error') {
      instructionsRef.current = compileProgram();
      pcRef.current = 0;
      variablesRef.current = {};
      setVariables({});
      setConsoleMessages([]);
      resetTurtle();
      addConsoleMessage('system', '--- Starting Diagram Execution ---');
    }

    setExecutionStatus('running');

    if (intervalIdRef.current) window.clearInterval(intervalIdRef.current);

    if (intervalIdRef.current) { window.clearInterval(intervalIdRef.current); intervalIdRef.current = null; }
    if (speed === 100) {
      runAtFullSpeed();
      return;
    }

    const delay = Math.max(16, (101 - speed) * 10);
    intervalIdRef.current = window.setInterval(() => {
      const activeStep = executeStep();
      if (!activeStep && intervalIdRef.current) {
        window.clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    }, delay);
  };

  const stepRun = () => {
    // CRITICAL REQUIREMENT: Automatically open the Console pane if it's currently hidden!
    if (layout !== 'flow_console' && layout !== 'triple_split') {
      setLayout('triple_split');
    }

    if (executionStatus === 'idle' || executionStatus === 'stopped' || executionStatus === 'finished' || executionStatus === 'error') {
      instructionsRef.current = compileProgram();
      pcRef.current = 0;
      variablesRef.current = {};
      setVariables({});
      setConsoleMessages([]);
      resetTurtle();
      addConsoleMessage('system', '--- Starting Step-by-Step Execution ---');
      setExecutionStatus('paused');
    }

    if (executionStatus === 'running') {
      pauseRun();
      return;
    }

    executeStep();
  };

  const pauseRun = () => {
    setExecutionStatus('paused');
    if (intervalIdRef.current) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  };

  const stopRun = () => {
    setExecutionStatus('stopped');
    setCurrentBlockId(null);
    if (intervalIdRef.current) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
    addConsoleMessage('system', '--- Execution Interrupted ---');
  };

  const submitInput = (val: string) => {
    if (executionStatus !== 'input_pause') return;

    const inst = instructionsRef.current[pcRef.current - 1]; // active input block
    const b = inst.args as InputBlock;
    const name = b.variableName.trim();
    let targetName = name;
    let arrayIdx: number | null = null;

    if (name.includes('[') && name.endsWith(']')) {
      const startBracket = name.indexOf('[');
      targetName = name.substring(0, startBracket).trim();
      const indexExpr = name.substring(startBracket + 1, name.length - 1);
      const indexParser = new ExpressionParser(variablesRef.current);
      arrayIdx = Math.floor(Number(indexParser.parseAndEvaluate(indexExpr)));
    }

    // CASE INSENSITIVE lookup
    const sym = getVariableSymbol(targetName, variablesRef.current);
    if (!sym) {
      setExecutionStatus('error');
      addConsoleMessage('error', `Variable '${targetName}' is not defined.`);
      return;
    }

    // CRITICAL FIX: Removed the prefix "> " from logged inputs to match Flowgorithm's clean look!
    addConsoleMessage('input', val);

    try {
      let parsedVal: any;
      if (sym.type === 'Integer') {
        parsedVal = parseInt(val, 10);
        if (isNaN(parsedVal)) throw new Error('Please enter a valid integer.');
      } else if (sym.type === 'Real') {
        parsedVal = parseFloat(val);
        if (isNaN(parsedVal)) throw new Error('Please enter a valid real number.');
      } else if (sym.type === 'Boolean') {
        const lVal = val.trim().toLowerCase();
        if (lVal === 'true' || lVal === '1' || lVal === 'si' || lVal === 'yes') {
          parsedVal = true;
        } else if (lVal === 'false' || lVal === '0' || lVal === 'no') {
          parsedVal = false;
        } else {
          throw new Error("Please enter 'true' or 'false' for boolean type.");
        }
      } else {
        parsedVal = val;
      }

      if (sym.isArray && arrayIdx !== null) {
        if (arrayIdx < 0 || arrayIdx >= (sym.arraySize ?? 0)) {
          throw new Error('Array index out of bounds.');
        }
        
        // IMMUTABLE STATE REPLACEMENT FOR ARRAYS IN INPUT
        const updatedArr = [...sym.value];
        updatedArr[arrayIdx] = parsedVal;
        variablesRef.current[sym.name] = {
          ...sym,
          value: updatedArr
        };
      } else {
        // IMMUTABLE STATE REPLACEMENT FOR SCALARS IN INPUT
        variablesRef.current[sym.name] = {
          ...sym,
          value: parsedVal
        };
      }

      setVariables({ ...variablesRef.current });

      setExecutionStatus('running');
      if (intervalIdRef.current) { window.clearInterval(intervalIdRef.current); intervalIdRef.current = null; }
      if (speed === 100) {
        runAtFullSpeed();
        return;
      }

      const delay = Math.max(16, (101 - speed) * 10);
      intervalIdRef.current = window.setInterval(() => {
        const activeStep = executeStep();
        if (!activeStep && intervalIdRef.current) {
          window.clearInterval(intervalIdRef.current);
          intervalIdRef.current = null;
        }
      }, delay);
    } catch (e: unknown) {
      addConsoleMessage('error', `Validation error: ${e instanceof Error ? e.message : String(e)}`);
      addConsoleMessage('system', `Please enter a value for ${name}:`);
    }
  };

  const addConsoleMessage = (type: ConsoleMessage['type'], text: string) => {
    setConsoleMessages((prev) => [
      ...prev.slice(-999),
      { id: generateId(), type, text, timestamp: new Date() }
    ]);
  };

  const clearConsole = () => setConsoleMessages([]);

  useEffect(() => {
    return () => {
      if (intervalIdRef.current) window.clearInterval(intervalIdRef.current);
    };
  }, []);

  return (
    <FlowContext.Provider
      value={{
        statements,
        programTitle,
        programAuthor,
        setProgramTitle, // EXPLICIT PROVIDER VALUE!
        setProgramAuthor, // EXPLICIT PROVIDER VALUE!
        layout,
        setLayout,
        colorScheme,
        setColorScheme,
        zoom,
        setZoom,
        variables,
        currentBlockId,
        executionStatus,
        consoleMessages,
        speed,
        setSpeed,
        language,
        setLanguage,
        undo,
        redo,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        addBlock,
        deleteBlock,
        updateBlock,
        clearAll,
        clearLocalStorage,
        loadProgram,
        editingBlock,
        openEditor,
        closeEditor,
        saveBlockFields,
        startRun,
        stepRun,
        pauseRun,
        stopRun,
        submitInput,
        clearConsole,
        turtle,
        closeTurtle,
        clearTurtleView,
        // BACKWARDS-COMPATIBLE FALLBACKS (Zero-Config compatibility!)
        selectedBlockId,
        setSelectedBlockId,
        copiedBlock,
        setCopiedBlock,
        copyBlock,
        cutBlock,
        pasteBlock,
        // MULTIPLE BLOCKS SELECTION, COPY-PASTE (Version 2.0.13 Premium!)
        selectedBlockIds,
        setSelectedBlockIds,
        copiedBlocks,
        setCopiedBlocks,
        copyBlocks,
        cutBlocks,
        pasteBlocks,
        deleteBlocks
      }}
    >
      {children}
    </FlowContext.Provider>
  );
};

export const useFlow = () => {
  const context = useContext(FlowContext);
  if (!context) throw new Error('useFlow must be used within a FlowProvider');
  return context;
};
