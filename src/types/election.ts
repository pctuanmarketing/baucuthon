export type PositionType = "truong_thon" | "bttnd";

export type VotingMethod = "bo_phieu_kin" | "gio_tay" | "phat_phieu_ho_gia_dinh";

export type TallyMode = "ballot" | "manual";

export type ElectionPhase =
  | "chuan_bi"
  | "dang_bo_phieu"
  | "dang_kiem_phieu"
  | "hoan_thanh";

export type InvalidReason =
  | "khong_dung_mau"
  | "phieu_trang"
  | "gach_het"
  | "bau_qua_so_luong"
  | "viet_them_ten"
  | "rach_nat"
  | "khac";

export const INVALID_REASON_LABELS: Record<InvalidReason, string> = {
  khong_dung_mau: "Không đúng mẫu Tổ bầu cử phát ra",
  phieu_trang: "Phiếu trắng (không bầu ai)",
  gach_het: "Gạch tên tất cả người ứng cử",
  bau_qua_so_luong: "Bầu quá số lượng ấn định",
  viet_them_ten: "Viết thêm tên ngoài danh sách",
  rach_nat: "Phiếu rách nát / không nhận dạng được",
  khac: "Lý do khác theo thể lệ",
};

export interface HouseholdVoter {
  id: string;
  stt: number;
  code: string;
  headName: string;
  birthDate?: string;
  gender?: "Nam" | "Nữ";
  cccd?: string;
  ethnicity?: string;
  group: string;
  residence?: string;
  eligibleTruongThon?: boolean;
  eligibleBttnd?: boolean;
  checkedIn: boolean;
  checkedInAt?: number;
}

export interface Candidate {
  id: string;
  fullName: string;
  birthYear: string;
  gender: "Nam" | "Nữ";
  residence: string;
  notes?: string;
}

export interface PositionConfig {
  enabled: boolean;
  votingMethod: VotingMethod;
  quota: number;
  candidates: Candidate[];
}

export interface CommitteeMember {
  id: string;
  fullName: string;
  role: "Tổ trưởng" | "Thư ký" | "Trưởng ban kiểm phiếu" | "Ủy viên";
  cccd?: string;
  phone?: string;
}

export interface WitnessMember {
  id: string;
  fullName: string;
  role: string;
  cccd?: string;
  phone?: string;
}

export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "MANAGER"
  | "EDITOR"
  | "VIEWER";

export type UserScope = "all" | "truong_thon" | "bttnd";

export interface VillageTenant {
  id: string;
  slug: string;
  code: string;
  name: string;
  commune: string;
  province: string;
  status: "active" | "archived";
  createdAt?: string;
}

export interface SystemUser {
  id: string;
  villageId?: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  scope: UserScope;
  status: "active" | "pending";
  password?: string;
}

export interface ElectionConfig {
  province: string;
  commune: string;
  village: string;
  term: string;
  electionDate: string;
  electionTime: string;
  electionEndTime: string;
  location: string;
  phase: ElectionPhase;
  allowTallyAnytime: boolean;
  systemLocked?: boolean;
  disableVotingWindow?: boolean;
  syncFromRoster: boolean;
  syncIssuedWithVoters?: boolean;
  totalHouseholds: number;
  attendingHouseholds: number;
  headOfCommittee: string;
  secretary: string;
  tallyMembers: string[];
  witnesses: string[];
  committeeMembers?: CommitteeMember[];
  witnessMembers?: WitnessMember[];
  systemUsers?: SystemUser[];
  activeUserId?: string;
  positions: Record<PositionType, PositionConfig>;
}

export interface BallotRecord {
  id: string;
  index: number;
  position: PositionType;
  isValid: boolean;
  voteChoice?: "dong_y" | "khong_dong_y" | "approval";
  struckNumbers?: number[];
  invalidReason?: InvalidReason;
  selectedCandidateIds: string[];
  timestamp: number;
}

export interface ManualTally {
  receivedBallots?: number;
  spoiledBallots?: number;
  remainingBallots?: number;
  issuedBallots: number;
  collectedBallots: number;
  validBallots: number;
  invalidBallots: number;
  candidateVotes: Record<string, number>;
  candidateDisagreedVotes?: Record<string, number>;
}

export interface ElectionState {
  id: string;
  config: ElectionConfig;
  households: HouseholdVoter[];
  tallyMode: Record<PositionType, TallyMode>;
  ballots: Record<PositionType, BallotRecord[]>;
  manualTally: Record<PositionType, ManualTally>;
  updatedAt: number;
}

export interface CandidateResult {
  candidate: Candidate;
  votes: number;
  percentage: number;
  disagreedVotes?: number;
  disagreedPercentage?: number;
  meetsThreshold: boolean;
  isElected: boolean;
  rank: number;
}

export type ElectionOutcomeStatus =
  | "chua_co_du_lieu"
  | "dat_ket_qua"
  | "thieu_chi_tieu"
  | "bang_phieu"
  | "khong_bau_duoc";

export interface PositionResult {
  position: PositionType;
  quota: number;
  denominator: number;
  denominatorLabel: string;
  requiredMinVotes: number;
  votedHouseholdsCount: number;
  issuedBallots: number;
  collectedBallots: number;
  validBallots: number;
  invalidBallots: number;
  candidateResults: CandidateResult[];
  electedCandidateIds: string[];
  hasTieAtCutoff: boolean;
  status: ElectionOutcomeStatus;
  validationErrors: string[];
}
