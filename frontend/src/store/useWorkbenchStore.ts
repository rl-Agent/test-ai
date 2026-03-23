import { create } from "zustand";

export type ApplicationStatus =
  | "draft"
  | "ready_to_apply"
  | "applied"
  | "interviewing"
  | "closed";

export interface Message {
  id?: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  headline: string;
  targetRole: string;
  experienceLevel: string;
  strengths: string[];
  background: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  status: ApplicationStatus;
  jdText: string;
  resumeSource: string;
  tailoredResume: string;
  matchAnalysis: string;
  interviewPack: string;
  notes: string;
  chatHistory: Message[];
  createdAt: string;
  updatedAt: string;
}

interface WorkbenchState {
  profile: UserProfile | null;
  applications: JobApplication[];
  selectedApplicationId: string | null;
  loading: boolean;
  setBootstrap: (payload: { profile: UserProfile; applications: JobApplication[] }) => void;
  setSelectedApplicationId: (applicationId: string) => void;
  upsertApplication: (application: JobApplication) => void;
  updateSelectedApplicationField: (
    field: "company" | "role" | "jdText" | "resumeSource" | "notes" | "status",
    value: string
  ) => void;
  setProfileField: (
    field: "fullName" | "headline" | "targetRole" | "experienceLevel" | "background",
    value: string
  ) => void;
  setProfileStrengths: (strengths: string[]) => void;
  updateLastAssistantMessage: (chunk: string) => void;
  setLoading: (loading: boolean) => void;
}

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  profile: null,
  applications: [],
  selectedApplicationId: null,
  loading: false,
  setBootstrap: ({ profile, applications }) =>
    set({
      profile,
      applications,
      selectedApplicationId: applications[0]?.id ?? null
    }),
  setSelectedApplicationId: (selectedApplicationId) => set({ selectedApplicationId }),
  upsertApplication: (application) =>
    set((state) => {
      const found = state.applications.some((item) => item.id === application.id);

      return {
        applications: found
          ? state.applications.map((item) => (item.id === application.id ? application : item))
          : [application, ...state.applications],
        selectedApplicationId: application.id
      };
    }),
  updateSelectedApplicationField: (field, value) =>
    set((state) => ({
      applications: state.applications.map((item) =>
        item.id === state.selectedApplicationId
          ? {
              ...item,
              [field]: value,
              updatedAt: new Date().toISOString()
            }
          : item
      )
    })),
  setProfileField: (field, value) =>
    set((state) => ({
      profile: state.profile
        ? {
            ...state.profile,
            [field]: value
          }
        : state.profile
    })),
  setProfileStrengths: (strengths) =>
    set((state) => ({
      profile: state.profile
        ? {
            ...state.profile,
            strengths
          }
        : state.profile
    })),
  updateLastAssistantMessage: (chunk) =>
    set((state) => {
      const selected = state.applications.find((item) => item.id === state.selectedApplicationId);

      if (!selected) {
        return state;
      }

      const lastMessage = selected.chatHistory[selected.chatHistory.length - 1];
      const nextHistory =
        !lastMessage || lastMessage.role !== "assistant"
          ? [
              ...selected.chatHistory,
              {
                role: "assistant" as const,
                content: chunk,
                createdAt: new Date().toISOString()
              }
            ]
          : [
              ...selected.chatHistory.slice(0, -1),
              {
                ...lastMessage,
                content: lastMessage.content + chunk
              }
            ];

      return {
        applications: state.applications.map((item) =>
          item.id === selected.id ? { ...item, chatHistory: nextHistory } : item
        )
      };
    }),
  setLoading: (loading) => set({ loading })
}));
