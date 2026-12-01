export type MemberRole = "MEMBER" | "ADMIN";

export type PollStatus = "ACTIVE" | "CANCELLED";

export interface VoterSummary {
  voteId: number | null;
  memberId: number | null;
  displayName: string;
  emoji: string | null;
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
  emoji: string;
  /** 초기 PIN(학번 뒷자리)으로 로그인한 상태. PIN을 바꾸기 전까지 서버가 다른 API를 막는다. */
  mustChangePin: boolean;
}

export interface LoginResponse {
  id: number;
  name: string;
  role: MemberRole;
  mustChangePin: boolean;
}

export interface LoginBlockResponse {
  ip: string;
  recentFailures: number;
  blockedUntil: string | null;
}

export interface ChangeEmojiRequest {
  emoji: string;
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
  emoji: string;
  role: MemberRole;
  active: boolean;
  failedPinAttempts: number;
  lockedUntil: string | null;
  termId: number | null;
  termName: string | null;
  createdAt: string;
}

export interface UpdateMemberRequest {
  name?: string;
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
  reassignExisting?: boolean;
}

export interface MemberImportPreviewRequest {
  csv: string;
  hasHeader: boolean;
}

export interface MemberImportPreviewRow {
  rowNumber: number;
  studentId: string | null;
  name: string | null;
  existing: boolean;
  existingName: string | null;
  existingTermName: string | null;
}

export interface MemberImportPreviewResult {
  totalRows: number;
  rows: MemberImportPreviewRow[];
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
  reassigned: number;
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
