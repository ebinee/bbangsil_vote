export type MemberRole = "MEMBER" | "ADMIN";

export type PollStatus = "ACTIVE" | "CANCELLED";

export interface VoterSummary {
  voteId: number | null;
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

export interface ChangeNameRequest {
  name: string;
}

export interface ChangePinRequest {
  currentPin: string;
  newPin: string;
}

export interface LoginRequest {
  studentId: string;
  pin: string;
}

export interface PollItemRequest {
  label: string;
  itemDate?: string | null;
}

export interface CreatePollRequest {
  title: string;
  anonymous: boolean;
  multiSelect: boolean;
  items: PollItemRequest[];
  opensAt: string;
  closesAt: string;
}

export interface UpdatePollRequest {
  title?: string;
  opensAt?: string;
  closesAt?: string;
  status?: PollStatus;
}

export interface VoteRequest {
  memberId: number;
}

export interface AdminMemberResponse {
  id: number;
  name: string;
  studentId: string;
  role: MemberRole;
  active: boolean;
  failedPinAttempts: number;
  lockedUntil: string | null;
  termId: number | null;
  termName: string | null;
  createdAt: string;
}

export interface UpdateMemberRequest {
  active?: boolean;
  termId?: number;
  role?: MemberRole;
  unlock?: boolean;
}

export interface BulkMemberUpdateRequest extends UpdateMemberRequest {
  memberIds: number[];
}

export interface BulkMemberIdsRequest {
  memberIds: number[];
}

export interface BulkActionResult {
  affected: number;
}

export interface TermResponse {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface CreateTermRequest {
  name: string;
  startDate: string;
  endDate: string;
}

export interface BulkMemberImportRequest {
  csv: string;
  hasHeader: boolean;
  termId: number;
}

export interface MemberImportRowResult {
  rowNumber: number;
  studentId: string | null;
  success: boolean;
  message: string;
}

export interface MemberImportResult {
  totalRows: number;
  created: number;
  skipped: number;
  rows: MemberImportRowResult[];
}

export interface AuditLogResponse {
  id: number;
  actorId: number | null;
  actorName: string | null;
  action: string;
  target: string;
  createdAt: string;
}
