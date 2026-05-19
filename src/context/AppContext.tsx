'use client';

import React, { createContext, useContext, useReducer, ReactNode } from 'react';

// Define state interfaces
export interface DatasetState {
  raw: any[];
  cleaned: any[];
  healthScore: number;
  identityCard: {
    rows: number;
    columns: number;
    types: Record<string, string>;
    missingPercents: Record<string, number>;
  };
  issues: any[];
}

export interface ProblemState {
  taskType: 'regression' | 'classification' | 'clustering' | 'time_series' | 'anomaly_detection' | null;
  targetColumn: string | null;
  domain: string | null;
  metric: string | null;
  userDescription: string;
}

export interface AppState {
  user: {
    expertiseLevel: 'beginner' | 'student' | 'professional' | 'researcher';
    sessionId: string;
    preferences: Record<string, any>;
  };
  dataset: DatasetState;
  problem: ProblemState;
  battleArena: {
    models: any[];
    results: any[];
    winner: any | null;
    leaderboard: any[];
    isRunning: boolean;
    code: string;
    suggestedModels: string[];
    currentModelIndex: number;
    individualModelResults: Array<{
      name: string;
      metrics: Record<string, number>;
      code: string;
      status: 'pending' | 'training' | 'completed' | 'failed';
    }>;
  };
  analysis: {
    featureImportance: any[];
    failureDiagnosis: any | null;
    scenarios: any[];
    insights: Record<string, any>;
    transformations: string[];
  };
  workflowStep: 'intake' | 'setup' | 'cleaning' | 'eda' | 'mining' | 'feature' | 'bracket' | 'arena' | 'results';
  toasts: Array<{
    id: string;
    type: 'success' | 'error' | 'info' | 'warning';
    message: string;
  }>;
  conversation: {
    messages: { role: 'user' | 'ai' | 'system', content: string }[];
    context: Record<string, any>;
  };
  history: any[];
}

const initialState: AppState = {
  user: {
    expertiseLevel: 'student',
    sessionId: Math.random().toString(36).substring(7),
    preferences: {}
  },
  dataset: {
    raw: [],
    cleaned: [],
    healthScore: 0,
    identityCard: { rows: 0, columns: 0, types: {}, missingPercents: {} },
    issues: []
  },
  problem: {
    taskType: null,
    targetColumn: null,
    domain: null,
    metric: null,
    userDescription: ''
  },
  battleArena: {
    models: [],
    results: [],
    winner: null,
    leaderboard: [],
    isRunning: false,
    code: '',
    suggestedModels: [],
    currentModelIndex: -1,
    individualModelResults: []
  },
  analysis: {
    featureImportance: [],
    failureDiagnosis: null,
    scenarios: [],
    insights: {},
    transformations: []
  },
  workflowStep: 'intake',
  toasts: [],
  conversation: {
    messages: [],
    context: {}
  },
  history: []
};

// Define actions
type Action =
  | { type: 'SET_USER_LEVEL'; payload: AppState['user']['expertiseLevel'] }
  | { type: 'SET_DATASET'; payload: Partial<DatasetState> }
  | { type: 'SET_PROBLEM'; payload: Partial<ProblemState> }
  | { type: 'UPDATE_BATTLE_ARENA'; payload: Partial<AppState['battleArena']> }
  | { type: 'SET_ANALYSIS'; payload: Partial<AppState['analysis']> }
  | { type: 'SET_WORKFLOW_STEP'; payload: AppState['workflowStep'] }
  | { type: 'ADD_MESSAGE'; payload: { role: 'user' | 'ai' | 'system', content: string } }
  | { type: 'ADD_TOAST'; payload: { type: 'success' | 'error' | 'info' | 'warning'; message: string } }
  | { type: 'REMOVE_TOAST'; payload: string }
  | { type: 'RESET_STATE' };

function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_USER_LEVEL':
      return { ...state, user: { ...state.user, expertiseLevel: action.payload } };
    case 'SET_DATASET':
      return { ...state, dataset: { ...state.dataset, ...action.payload } };
    case 'SET_PROBLEM':
      return { ...state, problem: { ...state.problem, ...action.payload } };
    case 'UPDATE_BATTLE_ARENA':
      return { ...state, battleArena: { ...state.battleArena, ...action.payload } };
    case 'SET_ANALYSIS':
      return { ...state, analysis: { ...state.analysis, ...action.payload } };
    case 'SET_WORKFLOW_STEP':
      return { ...state, workflowStep: action.payload };
    case 'ADD_MESSAGE':
      return {
        ...state,
        conversation: {
          ...state.conversation,
          messages: [...state.conversation.messages, action.payload]
        }
      };
    case 'ADD_TOAST':
      const newToast = {
        id: Math.random().toString(36).substring(7),
        ...action.payload
      };
      return {
        ...state,
        toasts: [...state.toasts, newToast]
      };
    case 'REMOVE_TOAST':
      return {
        ...state,
        toasts: state.toasts.filter(t => t.id !== action.payload)
      };
    case 'RESET_STATE':
      return { ...initialState, user: { ...initialState.user, sessionId: Math.random().toString(36).substring(7) } };
    default:
      return state;
  }
}

const AppContext = createContext<{ state: AppState; dispatch: React.Dispatch<Action> } | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}
