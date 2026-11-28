import { parse_whole_number, term_label, year_label } from './format';
import type { Payload } from './api';
import type { Course, Program, Semester, YearLevel } from './types';

export type FieldType = 'text' | 'textarea' | 'url' | 'number' | 'select' | 'image' | 'date' | 'time' | 'datetime';

export interface SelectOption {
  value: string;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  max_length?: number;
  rows?: number;
  options?: SelectOption[];
}

export type FormValues = Record<string, string>;

export const program_fields: FieldDef[] = [
  { name: 'code', label: 'Program Code', type: 'text', required: true, max_length: 20 },
  { name: 'name', label: 'Program Name', type: 'text', required: true, max_length: 160 },
  { name: 'description', label: 'Description', type: 'textarea', max_length: 2000, rows: 4 },
  { name: 'image_url', label: 'Image', type: 'image' },
];

export function program_initial(program: Program | null): FormValues {
  return { code: program?.code ?? '', name: program?.name ?? '', description: program?.description ?? '', image_url: program?.image_url ?? '' };
}

export function program_payload(values: FormValues): Payload {
  return { code: values.code, name: values.name, description: values.description, image_url: values.image_url };
}

export const year_level_fields: FieldDef[] = [
  {
    name: 'level',
    label: 'Year Level',
    type: 'select',
    options: [1, 2, 3, 4, 5, 6].map((level) => ({ value: String(level), label: year_label(level) })),
  },
  { name: 'description', label: 'Description', type: 'textarea', max_length: 1000, rows: 3 },
];

export function year_level_initial(item: YearLevel | null, next_level: number): FormValues {
  return { level: String(item?.level ?? next_level), description: item?.description ?? '' };
}

export function year_level_payload(values: FormValues, program_id: string): Payload {
  return { program_id, level: parse_whole_number(values.level ?? '', 'year level'), description: values.description };
}

export const semester_fields: FieldDef[] = [
  {
    name: 'term',
    label: 'Term',
    type: 'select',
    options: [1, 2, 3].map((term) => ({ value: String(term), label: term_label(term) })),
  },
  { name: 'description', label: 'Description', type: 'textarea', max_length: 1000, rows: 3 },
];

export function semester_initial(item: Semester | null, next_term: number): FormValues {
  return { term: String(item?.term ?? next_term), description: item?.description ?? '' };
}

export function semester_payload(values: FormValues, year_level_id: string): Payload {
  return { year_level_id, term: parse_whole_number(values.term ?? '', 'term'), description: values.description };
}

export const course_fields: FieldDef[] = [
  { name: 'code', label: 'Course Code', type: 'text', required: true, max_length: 30 },
  { name: 'title', label: 'Course Title', type: 'text', required: true, max_length: 200 },
  { name: 'units', label: 'Units', type: 'text', required: true, max_length: 4 },
  { name: 'lecture_hours', label: 'Lecture Hours', type: 'number', max_length: 2 },
  { name: 'lab_hours', label: 'Laboratory Hours', type: 'number', max_length: 2 },
  { name: 'prerequisites', label: 'Prerequisites', type: 'text', max_length: 300 },
  { name: 'description', label: 'Description', type: 'textarea', max_length: 4000, rows: 5 },
  { name: 'image_url', label: 'Image', type: 'image' },
];

export function course_initial(course: Course | null): FormValues {
  return {
    code: course?.code ?? '',
    title: course?.title ?? '',
    units: course ? String(course.units) : '3',
    lecture_hours: course?.lecture_hours?.toString() ?? '',
    lab_hours: course?.lab_hours?.toString() ?? '',
    prerequisites: course?.prerequisites ?? '',
    description: course?.description ?? '',
    image_url: course?.image_url ?? '',
  };
}

export function course_payload(values: FormValues, semester_id: string): Payload {
  const units = Number(values.units?.trim());
  if (!Number.isFinite(units)) throw new Error('units must be a number');
  return {
    semester_id,
    code: values.code,
    title: values.title,
    units,
    lecture_hours: parse_whole_number(values.lecture_hours ?? '', 'lecture hours'),
    lab_hours: parse_whole_number(values.lab_hours ?? '', 'laboratory hours'),
    prerequisites: values.prerequisites,
    description: values.description,
    image_url: values.image_url,
  };
}
