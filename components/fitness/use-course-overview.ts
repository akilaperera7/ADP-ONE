'use client';
import {monday} from '@/lib/fitness/model';
import {weeklyCourseGoals} from '@/lib/fitness/weekly-course-goals';
import {useCourseIndex} from './use-course-index';
import {useFitness} from './store';

export function useCourseOverview(today:string) {
  const index=useCourseIndex();
  const {data}=useFitness();
  const goals=weeklyCourseGoals(Object.values(index.docs),data.studySessions,monday(today),today);
  return {index,goal:goals.targetSeconds/60,credited:goals.creditedSeconds/60,ratio:goals.ratio};
}
export type CourseOverview=ReturnType<typeof useCourseOverview>;
