export type MemberRole = "MEMBER" | "ADMIN";

export type PollStatus = "ACTIVE" | "CANCELLED";

export interface VoterSummary {
  memberId: number | null;
  displayName: string;
  position: number;
  createdAt: string;
}

export interface PollItemResponse {
  id: number;
  label: string;
  itemDate: string | null;
  voters: VoterSummary[];
}

export interface PollResponse {
  id: number;
  title: string;
  anonymous: boolean;
  multiSelect: boolean;
  opensAt: string;
  closesAt: string;
  status: PollStatus;
  items: PollItemResponse[];
}

export interface VoteResult {
  position: number;
}

export interface MeResponse {
  id: number;
  name: string;
  studentId: string;
  role: MemberRole;
}

export interface LoginResponse {
  id: number;
  name: string;
  role: MemberRole;
}

export interface RegisterRequest {
  name: string;
  studentId: string;
  pin: string;
}

export interface LoginRequest {
  studentId: string;
  pin: string;
}
