import { z } from "zod";

// 宽松版 JSON Resume schema（https://jsonresume.org/schema）
// 设计原则：
// - 全部字段 optional（LLM 抽取时缺失留空，不强迫编造）
// - 无 union / passthrough，保持与各 provider 严格 structured-output 模式兼容
// - 包含本项目实际使用的非标字段：basics.birthDate / basics.gender

export const locationSchema = z.object({
  address: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().optional(),
  countryCode: z.string().optional(),
  region: z.string().optional(),
});

export const profileSchema = z.object({
  network: z.string().optional(),
  username: z.string().optional(),
  url: z.string().optional(),
});

export const basicsSchema = z.object({
  name: z.string().optional(),
  label: z.string().optional(),
  image: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  url: z.string().optional(),
  summary: z.string().optional(),
  // 非标字段（中文简历常用，主题已支持渲染）
  birthDate: z.string().optional(),
  gender: z.string().optional(),
  location: locationSchema.optional(),
  profiles: z.array(profileSchema).optional(),
});

export const workItemSchema = z.object({
  name: z.string().optional(),
  position: z.string().optional(),
  url: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  summary: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  location: z.string().optional(),
});

export const educationItemSchema = z.object({
  institution: z.string().optional(),
  url: z.string().optional(),
  area: z.string().optional(),
  studyType: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  score: z.string().optional(),
  courses: z.array(z.string()).optional(),
});

export const awardItemSchema = z.object({
  title: z.string().optional(),
  date: z.string().optional(),
  awarder: z.string().optional(),
  summary: z.string().optional(),
});

export const certificateItemSchema = z.object({
  name: z.string().optional(),
  date: z.string().optional(),
  issuer: z.string().optional(),
  url: z.string().optional(),
});

export const publicationItemSchema = z.object({
  name: z.string().optional(),
  publisher: z.string().optional(),
  releaseDate: z.string().optional(),
  url: z.string().optional(),
  summary: z.string().optional(),
});

export const skillItemSchema = z.object({
  name: z.string().optional(),
  level: z.string().optional(),
  keywords: z.array(z.string()).optional(),
});

export const languageItemSchema = z.object({
  language: z.string().optional(),
  fluency: z.string().optional(),
});

export const interestItemSchema = z.object({
  name: z.string().optional(),
  keywords: z.array(z.string()).optional(),
});

export const referenceItemSchema = z.object({
  name: z.string().optional(),
  reference: z.string().optional(),
});

export const projectItemSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  keywords: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  url: z.string().optional(),
  roles: z.array(z.string()).optional(),
  entity: z.string().optional(),
  type: z.string().optional(),
});

export const volunteerItemSchema = z.object({
  organization: z.string().optional(),
  position: z.string().optional(),
  url: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  summary: z.string().optional(),
  highlights: z.array(z.string()).optional(),
});

export const resumeSchema = z.object({
  basics: basicsSchema.optional(),
  work: z.array(workItemSchema).optional(),
  volunteer: z.array(volunteerItemSchema).optional(),
  education: z.array(educationItemSchema).optional(),
  awards: z.array(awardItemSchema).optional(),
  certificates: z.array(certificateItemSchema).optional(),
  publications: z.array(publicationItemSchema).optional(),
  skills: z.array(skillItemSchema).optional(),
  languages: z.array(languageItemSchema).optional(),
  interests: z.array(interestItemSchema).optional(),
  references: z.array(referenceItemSchema).optional(),
  projects: z.array(projectItemSchema).optional(),
});

// 单文件抽取用：与整体一致（已全 optional），语义上是 partial 结果
export const partialResumeSchema = resumeSchema;

export type JsonResume = z.infer<typeof resumeSchema>;
export type WorkItem = z.infer<typeof workItemSchema>;
export type ProjectItem = z.infer<typeof projectItemSchema>;
