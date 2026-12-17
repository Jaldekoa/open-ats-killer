import type { Improvement } from "./types";

export interface LinkedInScore {
  overall: number;
  headline: number;
  about: number;
  experience: number;
  skills: number;
  visibility: number;
  label: string;
  summary: string;
}

export interface LinkedInResult {
  nombre: string;
  headline: string;
  about: string;
  score: LinkedInScore;
  improvements: Improvement[];
  skills_detected: string[];
  pdf_no_incluye: string[];
  model: string;
}

export interface MatchResult {
  overall: number;
  label: string;
  summary: string;
  oferta_titulo: string;
  keywords_ok: string[];
  keywords_faltan: string[];
  fortalezas: string[];
  gaps: Improvement[];
  cambios: Improvement[];
  model: string;
}

export interface OfferResult {
  titulo: string;
  empresa: string;
  worth_score: number;
  worth_label: string;
  summary: string;
  dice: string[];
  no_dice: string[];
  green_flags: string[];
  red_flags: string[];
  salario: string;
  modalidad: string;
  preguntas: string[];
  model: string;
}
