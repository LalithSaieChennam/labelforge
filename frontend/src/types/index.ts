export interface ProjectStats {
  total_items: number
  labeled: number
  auto_approved: number
  pending: number
}

export interface Project {
  id: string
  name: string
  description: string
  label_options: string[]
  confidence_threshold: number
  created_at: string
  stats: ProjectStats
}

export interface LLMPrediction {
  label: string
  confidence: number
  model: string
  timestamp: string
}

export interface Annotation {
  annotator_id: string
  label: string
  timestamp: string
  time_spent_ms: number
}

export interface LLMJudge {
  label: string
  confidence: number
  reasoning: string
  timestamp: string
}

export interface Item {
  id: string
  project_id: string
  text: string
  ground_truth: string | null
  llm_prediction: LLMPrediction | null
  status: 'pending' | 'in_review' | 'labeled' | 'auto_approved'
  annotations: Annotation[]
  final_label: string | null
  llm_judge: LLMJudge | null
  difficulty: string | null
}

export interface ProjectCreate {
  name: string
  description: string
  label_options: string[]
  confidence_threshold: number
}

export interface PrelabelProgress {
  current: number
  total: number
  auto_approved: number
  needs_review: number
  errors: number
}

export interface PrelabelResult {
  total_processed: number
  auto_approved: number
  needs_review: number
  avg_confidence: number
  errors: number
}

export interface TasksByDifficulty {
  easy: number
  medium: number
  hard: number
}

export interface AnnotatorStats {
  total_labeled: number
  accuracy_vs_ground_truth: number
  accuracy_vs_llm_judge: number
  avg_time_per_task_ms: number
  agreement_score: number
  tasks_by_difficulty: TasksByDifficulty
}

export interface Annotator {
  id: string
  annotator_id: string
  display_name: string
  created_at: string
  stats: AnnotatorStats
  tier: string
}

export interface NextTaskResponse {
  item: Item | null
  label_options?: string[]
  remaining: number
}

export interface JudgeProgress {
  current: number
  total: number
  correct: number
  incorrect: number
  ambiguous: number
  errors: number
}

export interface JudgeResult {
  judged_count: number
  correct_pct: number
  incorrect_pct: number
  ambiguous_pct: number
  errors: number
}

export interface FlaggedAnnotator {
  annotator_id: string
  display_name: string
  tier: string
  accuracy_vs_ground_truth: number
  accuracy_vs_llm_judge: number
  avg_time_per_task_ms: number
  total_labeled: number
  reasons: string[]
}

export interface QualityMetrics {
  avg_accuracy: number
  agreement_rate: number
  judge_correct_rate: number
  judged_count: number
  flagged_count: number
  flagged_annotators: FlaggedAnnotator[]
  tier_distribution: Record<string, number>
}

export interface AnalyticsData {
  progress: {
    total: number
    auto_approved: number
    human_labeled: number
    pending: number
    in_review: number
  }
  quality: {
    avg_accuracy: number
    agreement_kappa: number
    judge_correct_rate: number
    flagged_count: number
  }
  throughput: {
    total_annotations: number
    avg_time_per_task_ms: number
    items_per_hour: number
  }
  cost_comparison: {
    ai_assisted_cost: number
    manual_only_cost: number
    savings_pct: number
  }
  difficulty_distribution: {
    easy: number
    medium: number
    hard: number
  }
  annotator_rankings: AnnotatorRanking[]
}

export interface AnnotatorRanking {
  annotator_id: string
  display_name: string
  accuracy: number
  avg_time_ms: number
  tier: string
  total_labeled: number
  flagged: boolean
}

export interface AnnotatorProfile {
  id: string
  annotator_id: string
  display_name: string
  tier: string
  created_at: string
  stats: AnnotatorStats
  recent_annotations: RecentAnnotation[]
}

export interface RecentAnnotation {
  item_id: string
  text: string
  label: string
  ground_truth: string | null
  time_spent_ms: number
  judge_verdict: string | null
  difficulty: string | null
}
