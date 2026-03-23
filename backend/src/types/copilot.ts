export type ApplicationStatus =
  | "draft"
  | "ready_to_apply"
  | "applied"
  | "interviewing"
  | "closed";

export type ChatRole = "user" | "assistant";

export interface CopilotMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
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
  chatHistory: CopilotMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface CopilotWorkspace {
  profile: UserProfile;
  applications: JobApplication[];
}

export interface CreateApplicationBody {
  company?: string;
  role?: string;
}

export interface UpdateProfileBody {
  fullName?: string;
  headline?: string;
  targetRole?: string;
  experienceLevel?: string;
  strengths?: string[];
  background?: string;
}

export interface UpdateApplicationBody {
  company?: string;
  role?: string;
  status?: ApplicationStatus;
  jdText?: string;
  resumeSource?: string;
  notes?: string;
}

export interface CopilotGenerateBody {
  userPrompt?: string;
}
