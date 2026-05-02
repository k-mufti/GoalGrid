export type GoalType = 'milestone' | 'habit' | 'project';
export type TaskInputType = 'number' | 'short_text' | 'long_text' | 'select';

export interface TaskTemplateInput {
  id: number;
  template_id: number;
  label: string;
  input_type: TaskInputType;
  unit: string;
  required: boolean;
  feeds_goal_metric: boolean;
  options_json?: string;
  options: string[];
  sort_order: number;
  created_at: string;
}

export interface TaskInstanceInput {
  id: number;
  task_instance_id: number;
  template_input_id: number | null;
  label: string;
  input_type: TaskInputType;
  unit: string;
  required: boolean;
  feeds_goal_metric: boolean;
  options_json?: string;
  options: string[];
  sort_order: number;
  value_text: string | null;
  value_number: number | null;
  created_at: string;
}

export interface GoalMetricSeries {
  key: string;
  task_title: string;
  label: string;
  display_label: string;
  unit: string;
  is_primary_metric: boolean;
  data: number[];
}

export interface Goal {
  id: number;
  name: string;
  type: 'long-term' | 'short-term' | 'forever';
  goal_type: GoalType;
  color: string;
  sort_order?: number | null;
  target_date: string | null;
  urgency: 'today' | 'this-week' | 'asap' | null;
  notes: string;
  created_at: string;
  updated_at: string;
  today_planned?: number;
  today_completed?: number;
  streak?: number;
  is_measurable?: number;
  target_value?: number | null;
  target_unit?: string;
  measurable_period?: 'daily' | 'weekly' | null;
  progress_current?: number | null;
  progress_period?: number | null;
  sparkline?: number[];
  metric_series?: GoalMetricSeries[];
  metric_name?: string | null;
  metric_unit?: string | null;
  metric_target?: number | null;
  metric_period?: 'daily' | 'weekly' | 'none' | null;
  is_health_hub?: number;
}

export type TaskType = 'time-block' | 'todo' | 'tracker';
export type TaskVisibility = 'daily' | 'optional' | 'flexible';

export interface TaskTemplate {
  id: number;
  goal_id: number;
  sort_order?: number | null;
  title: string;
  start_time: string | null;
  end_time: string | null;
  points: number;
  is_repeating: number;
  repeat_days: string;
  contributes_value: number | null;
  task_type: TaskType;
  visibility: TaskVisibility;
  default_duration: number | null;
  feeds_goal_metric: number;
  tags: string;
  inputs?: TaskTemplateInput[];
  created_at: string;
}

export interface TaskInstance {
  id: number;
  template_id: number | null;
  goal_id: number;
  title: string;
  scheduled_date: string;
  start_time: string | null;
  end_time: string | null;
  points: number;
  status: 'pending' | 'completed' | 'skipped';
  contributes_value: number | null;
  task_type: TaskType;
  visibility: TaskVisibility;
  default_duration: number | null;
  tags: string;
  inputs?: TaskInstanceInput[];
  goal_color: string;
  goal_name: string;
  template_feeds_goal_metric?: number;
  created_at: string;
}

export interface Reward {
  id: number;
  name: string;
  cost: number;
  type: 'reusable' | 'one-time';
  redeemed: number;
  created_at: string;
}

export interface PointsLedgerEntry {
  id: number;
  amount: number;
  reason: string;
  task_instance_id: number | null;
  reward_id: number | null;
  created_at: string;
}

export type TabName = 'daily' | 'goals';

export interface HourlyLogEntry {
  hour: number;
  text: string;
}

export interface CachedTask {
  id: number;
  title: string;
  color: string;
  sort_order: number | null;
  created_at: string;
}

export interface DailyMetricValue {
  metric_key: string;
  value_number: number | null;
  value_bool: number | null;
}
