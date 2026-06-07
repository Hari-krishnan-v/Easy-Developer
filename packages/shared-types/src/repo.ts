export type RepoStatus = 'uploading' | 'parsing' | 'analyzing' | 'completed' | 'failed';
export type SmellType = 'long_method' | 'large_class' | 'deep_nesting' | 'complex_conditional' | 'dead_code' | 'magic_number' | 'duplicate_code';
export type Severity = 'info' | 'warning' | 'error' | 'critical';

export interface Repository {
  id: string;
  name: string;
  language: string;
  status: RepoStatus;
  fileCount: number;
  totalLines: number;
  analyzedAt?: string;
  createdAt: string;
}

export interface UploadRepoDto {
  name: string;
}

export interface CodeSmellResult {
  id: string;
  repoId: string;
  filePath: string;
  line: number;
  endLine?: number;
  type: SmellType;
  severity: Severity;
  message: string;
  suggestion?: string;
}

export interface RepoMetrics {
  repoId: string;
  totalFiles: number;
  totalLines: number;
  languages: Record<string, number>;
  avgCyclomaticComplexity: number;
  avgMaintainabilityIndex: number;
  duplicatePercentage: number;
}

export interface ArchitectureGraph {
  nodes: { id: string; label: string; type: string; fileCount: number }[];
  edges: { source: string; target: string; weight: number }[];
  layers: { name: string; modules: string[] }[];
}
