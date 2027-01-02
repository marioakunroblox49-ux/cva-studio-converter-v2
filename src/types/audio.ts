export type OutputFormat = "OGG" | "MP3";
export type OutputBitrate = 192 | 256;
export type PitchMode = "classic" | "preserve";
export type Locale = "id" | "en";
export type ActiveTab =
  | "processor"
  | "multilink"
  | "upload"
  | "history"
  | "export"
  | "settings"
  | "guide";

export type ProcessingStatus =
  | "pending"
  | "processing"
  | "done"
  | "error";

export type UploadStatus =
  | "idle"
  | "uploading"
  | "polling"
  | "done"
  | "error";

export type OwnerType = "user" | "group";

export interface ConversionConfig {
  speed: number;
  format: OutputFormat;
  bitrate: OutputBitrate;
  pitchMode: PitchMode;
  descriptionTemplate: string;
}

export type ModerationStatus =
  | "Approved"
  | "Reviewing"
  | "Moderated / Removed"
  | "Unknown";

export interface AudioTrackItem {
  id: string;
  file: File;
  originalName: string;
  title: string;
  originalDuration: number | null;
  newDuration: number | null;
  originalSize: number;
  outputBlob: Blob | null;
  outputUrl: string | null;
  outputSize: number | null;
  outputFileName: string | null;
  appliedSpeed: number;
  appliedPlaybackSpeed: string;
  appliedFormat: OutputFormat;
  appliedBitrate: OutputBitrate;
  appliedPitchMode: PitchMode;
  processingStatus: ProcessingStatus;
  processingProgress: number;
  processingError: string | null;
  uploadStatus: UploadStatus;
  uploadProgress: number;
  uploadError: string | null;
  rateLimitNotice?: string | null;
  operationId: string | null;
  assetId: string | null;
  moderationStatus?: ModerationStatus;
  moderationReason?: string | null;
}

export interface RobloxApiProfile {
  id: string;
  label: string;
  apiKey: string;
  hasApiKey?: boolean;
  maskedApiKey?: string;
  ownerType: OwnerType;
  ownerId: string;
  ownerName?: string;
  isConnected: boolean;
  lastUsedAt: string;
}

export interface RobloxSettings {
  apiKey: string;
  hasApiKey?: boolean;
  maskedApiKey?: string;
  activeProfileId?: string | null;
  ownerType: OwnerType;
  userId: string;
  groupId: string;
  targetName?: string;
  concurrency: 1 | 2 | 3 | 4 | 5;
  delayMs: number;
}

export type PlatformCode = "YT" | "SP" | "SC" | "IG" | "TT" | "FB" | "X" | "WEB";

export type MultiLinkPipelineStatus =
  | "pending"
  | "extracting"
  | "downloading"
  | "converting"
  | "uploading"
  | "done"
  | "error";

export interface MultiLinkItem {
  id: string;
  url: string;
  platform: PlatformCode;
  title: string;
  duration: number | null;
  status: MultiLinkPipelineStatus;
  progress: number;
  error: string | null;
  rateLimitNotice?: string | null;
  appliedSpeed: number;
  appliedPlaybackSpeed: string;
  appliedFormat: OutputFormat;
  appliedBitrate: OutputBitrate;
  assetId: string | null;
  moderationStatus?: ModerationStatus;
  moderationReason?: string | null;
  outputUrl: string | null;
  outputFileName: string | null;
}

export interface CvaDiscordProfile {
  userId?: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  joinedAt: string;
  mode: "manual";
}

export interface UploadHistoryItem {
  id: string;
  title: string;
  assetId: string;
  sourceUrl?: string;
  platform: PlatformCode | "LOCAL";
  speed: number;
  playbackSpeed: string;
  format: string;
  targetOwner: string;
  targetType?: OwnerType;
  targetId?: string;
  targetName?: string;
  apiProfileLabel?: string;
  uploadedBy?: string;
  uploadedAt: string;
  moderationStatus: ModerationStatus;
  moderationReason?: string | null;
  moderationCheckedAt?: string | null;
}

export interface DiscordUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
}

export interface DiscordSessionState {
  configured: boolean;
  authenticated: boolean;
  isGuildMember: boolean;
  user: DiscordUser | null;
}

export interface ConnectionTestResult {
  ok: boolean;
  status: number;
  message: string;
}
