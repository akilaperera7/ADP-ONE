import {z} from 'zod';
const id=z.string().uuid();
const title=z.string().trim().min(1).max(200);
const date=z.string().date().nullable();
const position=z.number().int().nonnegative();
export const projectSchema=z.object({
  id,revision:z.number().int().nonnegative(),title,description:z.string().max(10000),
  status:z.enum(['planned','active','completed','archived']),dueDate:date,
  milestones:z.array(z.object({id,title,done:z.boolean(),dueDate:date,position})).max(100),
  cards:z.array(z.object({id,title,notes:z.string().max(10000),status:z.enum(['todo','in_progress','done']),position,dueDate:date,taskId:z.string().min(1).max(128).nullable()})).max(100),
  links:z.array(z.object({id,title,url:z.string().url().max(2048).refine(s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}})})).max(100)
}).refine(p=>{const ids=[...p.milestones,...p.cards,...p.links].map(v=>v.id);return new Set(ids).size===ids.length;},'Duplicate project item');
export type Project=z.infer<typeof projectSchema>;
