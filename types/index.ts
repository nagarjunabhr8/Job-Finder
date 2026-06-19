export interface CandidateProfile {
  name: string;
  experience: number;
  skills: string[];
  location: string;
  targetRoles: string[];
  email: string;
}

export interface Job {
  rank: number;
  score: number;
  source: 'Naukri' | 'LinkedIn' | 'Both';
  job_title: string;
  company: string;
  location: string;
  experience_required: string;
  description: string;
  skills_matched: string[];
  skills_missing: string[];
  apply_url: string;
  career_portal_url: string;
  posted_date: string;
  linkedin_post: string;
}

export interface SSEMessage {
  event: 'status' | 'complete' | 'error';
  data: string | Job[];
}
