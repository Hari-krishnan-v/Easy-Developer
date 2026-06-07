export type ScanStatus = 'pending' | 'scanning' | 'completed' | 'failed';
export type FindingSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';
export type FindingCategory = 'injection' | 'xss' | 'broken_auth' | 'sensitive_data' | 'misconfiguration' | 'secrets' | 'ssrf' | 'insecure_deserialization' | 'dependency';

export interface SecurityScan {
  id: string;
  repoId: string;
  status: ScanStatus;
  findingCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  completedAt?: string;
  createdAt: string;
}

export interface SecurityFinding {
  id: string;
  scanId: string;
  ruleId: string;
  category: FindingCategory;
  severity: FindingSeverity;
  title: string;
  description: string;
  filePath: string;
  line: number;
  endLine?: number;
  codeSnippet?: string;
  remediation?: string;
}

export interface CreateScanDto {
  repoId: string;
  ruleCategories?: FindingCategory[];
}
