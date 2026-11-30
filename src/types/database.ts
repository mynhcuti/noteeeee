export type SupportedLocale = "vi" | "en";
export type ProfileSlot = "person_a" | "person_b";

export type ConfirmationStatus =
  | "confirmed"
  | "expressed"
  | "observation"
  | "unverified";

export type PreferenceCategory =
  | "colors"
  | "music"
  | "artists"
  | "movies"
  | "tv_shows"
  | "books"
  | "activities"
  | "flowers"
  | "fragrances"
  | "places"
  | "fashion"
  | "accessories"
  | "other";

export type FoodRecordType =
  | "favorite_dish"
  | "disliked_dish"
  | "favorite_drink"
  | "restriction"
  | "restaurant"
  | "favorite_snack"
  | "eating_preference";

export type FoodSentiment = "love" | "like" | "neutral" | "dislike" | "avoid";

export type LifestyleRecordType =
  | "daily_habit"
  | "routine"
  | "lifestyle_note"
  | "sleep_rest"
  | "care_note";

export type EventCategory =
  | "birthday"
  | "anniversary"
  | "date"
  | "appointment"
  | "trip"
  | "special_occasion"
  | "custom";

export type RecurrenceRule = "none" | "yearly" | "monthly" | "weekly";

export type PaperStyle =
  | "plain"
  | "lined"
  | "sticky_pink"
  | "sticky_cream"
  | "craft";

export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type PriorityLevel = "low" | "medium" | "high";
export type PlaceVisitStatus = "wishlist" | "planned" | "visited";

export type PromiseStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "postponed"
  | "cancelled";

export type CareEntryType =
  | "mood_checkin"
  | "thing_that_helps"
  | "support_preference"
  | "happy_activity"
  | "avoid_situation"
  | "care_reminder";

export type GiftWishlistStatus =
  | "wished"
  | "planned"
  | "reserved"
  | "purchased"
  | "archived";

export type GiftHistoryStatus = "idea" | "purchased" | "wrapped" | "given";

export type AIProviderName = "gemini" | "openai" | "compatible";

export interface Workspace {
  id: string;
  name: string;
  tagline: string;
  relationship_start_date: string | null;
  default_currency: string;
  default_language: SupportedLocale;
  timezone: string;
  locked_note_passcode_hash: string | null;
  locked_note_hint: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RelationshipProfile {
  id: string;
  workspace_id: string;
  slot: ProfileSlot;
  display_name: string;
  nickname: string | null;
  avatar_url: string | null;
  intro: string | null;
  preferred_language: SupportedLocale;
  profile_color: string;
  is_her_profile: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppSettings {
  id: string;
  workspace_id: string;
  dashboard_widgets: string[];
  hidden_widgets: string[];
  theme_mode: "light" | "dark";
  reduce_motion: boolean;
  date_format: string;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  entity_type: string;
  entity_id: string | null;
  action: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PersonalInformationRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  entry_type:
    | "primary_bio"
    | "fact"
    | "sizing"
    | "anniversary_note"
    | "relationship_note"
    | "custom";
  full_name: string | null;
  nickname: string | null;
  date_of_birth: string | null;
  occupation: string | null;
  profile_photo_url: string | null;
  title: string;
  value: string | null;
  description: string | null;
  category: string;
  image_urls: string[];
  tags: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PreferenceRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  name: string;
  category: PreferenceCategory;
  description: string | null;
  rating: number | null;
  image_url: string | null;
  confirmation_status: ConfirmationStatus;
  source_note: string | null;
  tags: string[];
  recorded_date: string;
  created_at: string;
  updated_at: string;
}

export interface FoodPreferenceRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  name: string;
  record_type: FoodRecordType;
  sentiment: FoodSentiment;
  reason: string | null;
  is_sensitive_health_note: boolean;
  confirmation_status: ConfirmationStatus;
  location_or_brand: string | null;
  image_url: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface LifestyleRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  record_type: LifestyleRecordType;
  time_of_day: string | null;
  description: string;
  is_sensitive: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ImportantPersonRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  name: string;
  relationship: string;
  photo_url: string | null;
  description: string | null;
  important_notes: string | null;
  birthday: string | null;
  related_memory_ids: string[];
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface EventRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  description: string | null;
  category: EventCategory;
  start_at: string;
  end_at: string | null;
  local_date: string;
  is_all_day: boolean;
  recurrence_rule: RecurrenceRule;
  color: string;
  location: string | null;
  show_countdown: boolean;
  reminder_days_before: number[];
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface MilestoneRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  milestone_date: string;
  category: string;
  description: string | null;
  location: string | null;
  image_urls: string[];
  related_event_id: string | null;
  is_featured: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface MemoryRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  memory_date: string;
  story: string | null;
  location: string | null;
  mood: string | null;
  cover_image_url: string | null;
  image_urls: string[];
  related_event_id: string | null;
  related_milestone_id: string | null;
  is_favorite: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface NoteAttachment {
  id: string;
  workspace_id: string;
  note_id: string;
  author_profile_id: string | null;
  file_name: string;
  storage_path: string;
  public_or_signed_url: string | null;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface NoteRevision {
  id: string;
  workspace_id: string;
  note_id: string;
  editor_profile_id: string | null;
  title: string;
  content: string;
  revision_number: number;
  created_at: string;
}

export interface NoteRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  category_id: string | null;
  category_name: string;
  title: string;
  content: string;
  excerpt: string | null;
  paper_style: PaperStyle;
  tags: string[];
  is_pinned: boolean;
  is_favorite: boolean;
  is_locked: boolean;
  is_unlocked_in_session?: boolean;
  related_event_id: string | null;
  related_memory_id: string | null;
  attachments?: NoteAttachment[];
  created_at: string;
  updated_at: string;
}

export interface JournalEntryRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  entry_date: string;
  title: string;
  content: string;
  mood: string | null;
  weather: string | null;
  location: string | null;
  photo_urls: string[];
  tags: string[];
  is_favorite: boolean;
  related_event_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhotoAlbumRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  description: string | null;
  cover_photo_url: string | null;
  album_date: string | null;
  related_event_id: string | null;
  tags: string[];
  is_favorite: boolean;
  photo_count?: number;
  created_at: string;
  updated_at: string;
}

export interface PhotoRecord {
  id: string;
  workspace_id: string;
  album_id: string | null;
  author_profile_id: string | null;
  storage_path: string;
  url: string;
  thumbnail_url: string | null;
  caption: string | null;
  taken_date: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  related_event_id: string | null;
  related_journal_id: string | null;
  tags: string[];
  is_favorite: boolean;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemoryCapsuleItemRecord {
  id: string;
  workspace_id: string;
  capsule_id: string;
  item_type:
    | "letter"
    | "message"
    | "photo"
    | "journal_link"
    | "milestone_link"
    | "memory_link";
  title: string | null;
  body: string | null;
  media_url: string | null;
  linked_entity_id: string | null;
  sort_order: number;
  created_at: string;
}

export interface MemoryCapsuleRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  recipient_profile_id: string | null;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  unlock_at: string;
  is_opened: boolean;
  opened_at: string | null;
  opened_by_profile_id: string | null;
  can_unlock_now?: boolean;
  items?: MemoryCapsuleItemRecord[];
  created_at: string;
  updated_at: string;
}

export interface TaskRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  assigned_profile_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: PriorityLevel;
  category: string;
  due_date: string | null;
  reminder_at: string | null;
  completed_at: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface PlaceRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  category: string;
  estimated_budget: number | null;
  currency: string;
  website_url: string | null;
  photo_urls: string[];
  notes: string | null;
  priority: PriorityLevel;
  visit_status: PlaceVisitStatus;
  visit_date: string | null;
  related_memory_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface PromiseRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  promiser_profile_id: string | null;
  recipient_profile_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: PromiseStatus;
  completed_date: string | null;
  related_event_id: string | null;
  notes: string | null;
  reminder_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface BucketListItemRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  description: string | null;
  category: string;
  priority: PriorityLevel;
  target_date: string | null;
  image_urls: string[];
  is_completed: boolean;
  completed_date: string | null;
  related_memory_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface CareEntryRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  subject_profile_id: string | null;
  entry_type: CareEntryType;
  entry_date: string;
  mood_label: string | null;
  title: string;
  details: string | null;
  reminder_frequency: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface GiftWishlistRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  recipient_profile_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  product_url: string | null;
  estimated_price: number | null;
  currency: string;
  priority: PriorityLevel;
  occasion: string | null;
  status: GiftWishlistStatus;
  notes: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface GiftRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  giver_profile_id: string | null;
  recipient_profile_id: string | null;
  wishlist_item_id: string | null;
  name: string;
  occasion: string | null;
  given_date: string | null;
  actual_price: number | null;
  currency: string;
  photo_url: string | null;
  notes: string | null;
  status: GiftHistoryStatus;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface BudgetRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  name: string;
  category: string;
  period_month: string;
  planned_amount: number;
  currency: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  paid_by_profile_id: string | null;
  budget_id: string | null;
  related_gift_id: string | null;
  related_event_id: string | null;
  title: string;
  category: string;
  actual_amount: number;
  currency: string;
  expense_date: string;
  payment_notes: string | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferencesRecord {
  id: string;
  workspace_id: string;
  in_app_enabled: boolean;
  email_enabled: boolean;
  email_recipient: string | null;
  web_push_enabled: boolean;
  reminder_intervals_days: number[];
  preferred_notify_time: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface ReminderRuleRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  message: string | null;
  event_type:
    | "birthday"
    | "anniversary"
    | "appointment"
    | "task_deadline"
    | "promise_reminder"
    | "gift_reminder"
    | "event_reminder"
    | "custom";
  linked_entity_id: string | null;
  trigger_at: string;
  channels: string[];
  is_active: boolean;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  workspace_id: string;
  event_type: string;
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  is_dismissed: boolean;
  idempotency_key: string | null;
  read_at: string | null;
  created_at: string;
}

export interface DeliveryLogRecord {
  id: string;
  workspace_id: string;
  notification_id: string | null;
  channel: "email" | "web_push";
  recipient: string | null;
  subject: string | null;
  status: "sent" | "failed" | "skipped_unconfigured";
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
}

export interface AIProviderSettingsSafe {
  id: string;
  workspace_id: string;
  is_enabled: boolean;
  provider: AIProviderName;
  model: string;
  base_url: string | null;
  has_stored_api_key: boolean;
  api_key_hint: string | null;
  has_env_api_key: boolean;
  temperature: number;
  max_context_items: number;
  include_journal_in_context: boolean;
  updated_at: string;
}

export interface AICitation {
  module: string;
  id: string;
  title: string;
  status?: ConfirmationStatus | string;
  url: string;
}

export type AIProposedActionType =
  | "create_note"
  | "create_event"
  | "create_task"
  | "create_wishlist_item";

export interface AIProposedAction {
  type: AIProposedActionType;
  status: "pending" | "confirmed" | "rejected";
  summary: string;
  payload: Record<string, unknown>;
}

export interface AIMessageRecord {
  id: string;
  workspace_id: string;
  conversation_id: string;
  author_profile_id: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  citations: AICitation[];
  proposed_action: AIProposedAction | null;
  created_at: string;
}

export interface AIConversationRecord {
  id: string;
  workspace_id: string;
  author_profile_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceContextData {
  user: {
    id: string;
    email: string;
  };
  workspace: Workspace;
  profiles: RelationshipProfile[];
  settings: AppSettings;
  activeProfileId: string | null;
  unreadNotificationsCount: number;
}
