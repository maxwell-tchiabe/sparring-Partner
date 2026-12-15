export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: Date;
}

export interface DashboardStats {
  vocabulary: {
    learned: number;
    total: number;
  };
  conversations: {
    completed: number;
    total: number;
  };
  grammarScore: {
    current: number;
    total: number;
  };
  weeklyProgress: {
    daysActive: number;
    daysTotal: number;
  };
}

export interface AIInsight {
  id: string;
  type: 'improvement' | 'suggestion' | 'warning';
  content: string;
  createdAt: Date;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  earnedAt: Date;
  icon: string;
}

export interface LearningError {
  id: string;
  timestamp: Date;
  category: string;
  detail: string;
  correction: string;
}

export interface Message {
  id: string;
  sessionId: string;
  sender: 'user' | 'assistant';
  content: MessageContent;
  timestamp: Date;
  audio?: string;
  image?: string;
  pdf?: string;
  sessionTitle?: string;
}

export interface KnowledgeSource {
  index: number;
  title: string;
  institution?: string | null;
  publicationDate?: string | null;
  pageNumbers?: number[] | null;
  sourceUrl?: string | null;
  legalValidity?: string | null;
  version?: string | null;
}

interface ContentBase {
  sources?: KnowledgeSource[];
}

export type MessageContent =
  | TextContent
  | AudioContent
  | ImageContent
  | PDFContent;

export interface TextContent extends ContentBase {
  type: 'conversation';
  text: string;
  audioFile?: File;
  imageFile?: File;
  pdfUrl?: string;
}

export interface AudioContent extends ContentBase {
  type: 'audio';
  audioFile: File;
  text?: string;
  imageFile?: File;
}

export interface ImageContent extends ContentBase {
  type: 'image';
  imageFile: File;
  text?: string;
  audioFile?: File;
}

export interface PDFContent extends ContentBase {
  type: 'pdf';
  pdfUrl: string;
  pageCount: number;
  title?: string;
  text?: string;
  imageFile?: File;
  audioFile?: File;
}

export interface ErrorRecord {
  id: string;
  category: string;
  detail: string;
  correction: string;
  timestamp: Date;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  students: string[]; // User IDs
  assignments: Assignment[];
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: Date;
  submissions: Submission[];
}

export interface Submission {
  userId: string;
  submittedAt: Date;
  content: string;
  feedback?: string;
  score?: number;
}
