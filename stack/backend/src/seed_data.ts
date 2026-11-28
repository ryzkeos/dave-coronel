import { randomUUID } from 'node:crypto';
import { transaction } from './database.js';
import { count_rows, insert_course, insert_program, insert_semester, insert_year_level } from './queries.js';

type CourseLine = [code: string, title: string, units: number, lecture: number, lab: number, prerequisites: string];
type TermPlan = { level: number; term: number; courses: CourseLine[] };

interface ProgramPlan {
  code: string;
  name: string;
  description: string;
  terms: TermPlan[];
}

const ge: Record<string, CourseLine> = {
  self: ['GEC 101', 'Understanding the Self', 3, 3, 0, ''],
  history: ['GEC 102', 'Readings in Philippine History', 3, 3, 0, ''],
  math: ['GEC 103', 'Mathematics in the Modern World', 3, 3, 0, ''],
  comm: ['GEC 104', 'Purposive Communication', 3, 3, 0, ''],
  society: ['GEC 105', 'The Contemporary World', 3, 3, 0, ''],
  ethics: ['GEC 106', 'Ethics', 3, 3, 0, 'GEC 101'],
  pe1: ['PE 101', 'Physical Fitness and Wellness', 2, 2, 0, ''],
  pe2: ['PE 102', 'Rhythmic Activities', 2, 2, 0, 'PE 101'],
  nstp1: ['NSTP 101', 'National Service Training Program 1', 3, 3, 0, ''],
  nstp2: ['NSTP 102', 'National Service Training Program 2', 3, 3, 0, 'NSTP 101'],
};

const plans: ProgramPlan[] = [
  {
    code: 'BSIT',
    name: 'Bachelor of Science in Information Technology',
    description: 'Builds skills in programming, databases, networks and web systems.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ge.math!, ['IT 101', 'Introduction to Computing', 3, 2, 1, ''], ['IT 102', 'Computer Programming 1', 3, 2, 1, ''], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.history!, ge.comm!, ['IT 103', 'Computer Programming 2', 3, 2, 1, 'IT 102'], ['IT 104', 'Discrete Mathematics', 3, 3, 0, 'GEC 103'], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [ge.society!, ['IT 201', 'Data Structures and Algorithms', 3, 2, 1, 'IT 103'], ['IT 202', 'Database Management Systems', 3, 2, 1, 'IT 103'], ['IT 203', 'Computer Organization', 3, 2, 1, 'IT 101'], ['IT 204', 'Web Systems and Technologies', 3, 2, 1, 'IT 103'], ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102']] },
      { level: 2, term: 2, courses: [ge.ethics!, ['IT 205', 'Object Oriented Programming', 3, 2, 1, 'IT 201'], ['IT 206', 'Networking Fundamentals', 3, 2, 1, 'IT 203'], ['IT 207', 'Information Management', 3, 2, 1, 'IT 202'], ['IT 208', 'Human Computer Interaction', 3, 3, 0, 'IT 204'], ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201']] },
      { level: 3, term: 1, courses: [['IT 301', 'Software Engineering', 3, 2, 1, 'IT 205'], ['IT 302', 'Operating Systems', 3, 2, 1, 'IT 203'], ['IT 303', 'Systems Integration and Architecture', 3, 2, 1, 'IT 206'], ['IT 304', 'Information Assurance and Security', 3, 2, 1, 'IT 206'], ['IT 305', 'Mobile Application Development', 3, 2, 1, 'IT 205'], ['IT 306', 'Capstone Project 1', 3, 1, 2, 'IT 205']] },
      { level: 3, term: 2, courses: [['IT 307', 'Applications Development and Emerging Technologies', 3, 2, 1, 'IT 305'], ['IT 308', 'Quality Assurance', 3, 2, 1, 'IT 301'], ['IT 309', 'Cloud Computing', 3, 2, 1, 'IT 303'], ['IT 310', 'Social and Professional Issues', 3, 3, 0, 'GEC 106'], ['IT 311', 'IT Elective 1', 3, 2, 1, 'IT 301'], ['IT 312', 'Capstone Project 2', 3, 1, 2, 'IT 306']] },
      { level: 4, term: 1, courses: [['IT 401', 'IT Elective 2', 3, 2, 1, 'IT 311'], ['IT 402', 'IT Project Management', 3, 3, 0, 'IT 301'], ['IT 403', 'Technopreneurship', 3, 3, 0, 'IT 310'], ['IT 404', 'Research Methods in IT', 3, 3, 0, 'IT 312'], ['IT 405', 'Systems Administration and Maintenance', 3, 2, 1, 'IT 302']] },
      { level: 4, term: 2, courses: [['IT 406', 'Practicum', 6, 0, 6, 'IT 401'], ['IT 407', 'IT Seminar', 3, 3, 0, 'IT 404']] },
    ],
  },
  {
    code: 'BSCE',
    name: 'Bachelor of Science in Civil Engineering',
    description: 'Covers structures, materials, water, roads and construction planning.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ['MATH 101', 'Calculus 1', 4, 4, 0, ''], ['CE 101', 'Engineering Drawing and Plans', 2, 0, 2, ''], ['CHEM 101', 'Chemistry for Engineers', 4, 3, 1, ''], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.comm!, ['MATH 102', 'Calculus 2', 4, 4, 0, 'MATH 101'], ['PHYS 101', 'Physics for Engineers', 4, 3, 1, 'MATH 101'], ['CE 102', 'Computer Aided Drafting', 1, 0, 3, 'CE 101'], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [['MATH 201', 'Differential Equations', 3, 3, 0, 'MATH 102'], ['CE 201', 'Statics of Rigid Bodies', 3, 3, 0, 'PHYS 101'], ['CE 202', 'Engineering Surveying', 3, 2, 3, 'MATH 102'], ['CE 203', 'Construction Materials and Testing', 3, 2, 3, 'CHEM 101'], ge.history!, ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102']] },
      { level: 2, term: 2, courses: [['CE 204', 'Dynamics of Rigid Bodies', 2, 2, 0, 'CE 201'], ['CE 205', 'Mechanics of Deformable Bodies', 3, 3, 0, 'CE 201'], ['CE 206', 'Fluid Mechanics', 3, 3, 0, 'CE 201'], ['CE 207', 'Engineering Economy', 3, 3, 0, 'MATH 102'], ge.society!, ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201']] },
      { level: 3, term: 1, courses: [['CE 301', 'Theory of Structures', 3, 3, 0, 'CE 205'], ['CE 302', 'Hydraulics', 3, 2, 3, 'CE 206'], ['CE 303', 'Geotechnical Engineering 1', 3, 2, 3, 'CE 205'], ['CE 304', 'Transportation Engineering', 3, 3, 0, 'CE 202'], ['CE 305', 'Reinforced Concrete Design', 3, 2, 3, 'CE 205'], ge.ethics!] },
      { level: 3, term: 2, courses: [['CE 306', 'Structural Analysis', 3, 3, 0, 'CE 301'], ['CE 307', 'Highway and Railroad Engineering', 3, 3, 0, 'CE 304'], ['CE 308', 'Hydrology', 3, 3, 0, 'CE 302'], ['CE 309', 'Steel and Timber Design', 3, 2, 3, 'CE 305'], ['CE 310', 'Construction Methods and Project Management', 3, 3, 0, 'CE 203']] },
      { level: 3, term: 3, courses: [['CE 311', 'Engineering Field Practice', 3, 0, 9, 'CE 309']] },
      { level: 4, term: 1, courses: [['CE 401', 'Foundation Engineering', 3, 3, 0, 'CE 303'], ['CE 402', 'Quantity Surveying', 3, 3, 0, 'CE 310'], ['CE 403', 'Water Supply and Environmental Engineering', 3, 3, 0, 'CE 308'], ['CE 404', 'Civil Engineering Laws and Contracts', 3, 3, 0, 'CE 310'], ['CE 405', 'Design Project 1', 2, 0, 6, 'CE 309']] },
      { level: 4, term: 2, courses: [['CE 406', 'Design Project 2', 2, 0, 6, 'CE 405'], ['CE 407', 'Civil Engineering Seminar', 1, 1, 0, 'CE 404'], ['CE 408', 'Elective in Civil Engineering', 3, 3, 0, 'CE 401'], ['CE 409', 'Civil Engineering Thesis', 3, 0, 9, 'CE 405']] },
    ],
  },
  {
    code: 'BSEE',
    name: 'Bachelor of Science in Electrical Engineering',
    description: 'Teaches circuits, machines, power systems and electrical design.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ['MATH 101', 'Calculus 1', 4, 4, 0, ''], ['CHEM 101', 'Chemistry for Engineers', 4, 3, 1, ''], ['EE 101', 'Electrical Engineering Orientation', 1, 1, 0, ''], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.comm!, ['MATH 102', 'Calculus 2', 4, 4, 0, 'MATH 101'], ['PHYS 101', 'Physics for Engineers', 4, 3, 1, 'MATH 101'], ['EE 102', 'Computer Fundamentals and Programming', 2, 1, 3, ''], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [['MATH 201', 'Differential Equations', 3, 3, 0, 'MATH 102'], ['EE 201', 'Electric Circuits 1', 4, 3, 3, 'PHYS 101'], ['EE 202', 'Engineering Mechanics', 3, 3, 0, 'PHYS 101'], ['EE 203', 'Electromagnetics', 3, 3, 0, 'PHYS 101'], ge.history!, ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102']] },
      { level: 2, term: 2, courses: [['EE 204', 'Electric Circuits 2', 4, 3, 3, 'EE 201'], ['EE 205', 'Electronics 1', 4, 3, 3, 'EE 201'], ['EE 206', 'Advanced Engineering Mathematics', 3, 3, 0, 'MATH 201'], ['EE 207', 'Engineering Economy', 3, 3, 0, 'MATH 102'], ge.society!, ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201']] },
      { level: 3, term: 1, courses: [['EE 301', 'Electrical Machines 1', 4, 3, 3, 'EE 204'], ['EE 302', 'Electronics 2', 4, 3, 3, 'EE 205'], ['EE 303', 'Power System Analysis', 3, 3, 0, 'EE 204'], ['EE 304', 'Control Systems', 3, 3, 0, 'EE 206'], ['EE 305', 'Electrical Measurements', 2, 1, 3, 'EE 204'], ge.ethics!] },
      { level: 3, term: 2, courses: [['EE 306', 'Electrical Machines 2', 4, 3, 3, 'EE 301'], ['EE 307', 'Power Plant Engineering', 3, 3, 0, 'EE 303'], ['EE 308', 'Illumination Engineering', 3, 2, 3, 'EE 204'], ['EE 309', 'Industrial Electronics', 3, 2, 3, 'EE 302'], ['EE 310', 'Electrical System Design', 3, 2, 3, 'EE 301']] },
      { level: 4, term: 1, courses: [['EE 401', 'Power System Protection', 3, 3, 0, 'EE 307'], ['EE 402', 'Electrical Codes and Laws', 3, 3, 0, 'EE 310'], ['EE 403', 'Distribution Systems', 3, 3, 0, 'EE 307'], ['EE 404', 'Design Project 1', 2, 0, 6, 'EE 310'], ['EE 405', 'Elective in Electrical Engineering', 3, 3, 0, 'EE 309']] },
      { level: 4, term: 2, courses: [['EE 406', 'Design Project 2', 2, 0, 6, 'EE 404'], ['EE 407', 'Electrical Engineering Seminar', 1, 1, 0, 'EE 402'], ['EE 408', 'On the Job Training', 3, 0, 9, 'EE 401'], ['EE 409', 'Electrical Engineering Thesis', 3, 0, 9, 'EE 404']] },
    ],
  },
];

export function seed_sample_data(): boolean {
  if (count_rows('programs') > 0) return false;

  transaction(() => {
    for (const plan of plans) {
      const program_id = randomUUID();
      insert_program({ id: program_id, code: plan.code, name: plan.name, description: plan.description, image_url: '' });

      const year_ids = new Map<number, string>();
      for (const term of plan.terms) {
        let year_id = year_ids.get(term.level);
        if (!year_id) {
          year_id = randomUUID();
          year_ids.set(term.level, year_id);
          insert_year_level({ id: year_id, program_id, level: term.level, description: '' });
        }
        const semester_id = randomUUID();
        insert_semester({ id: semester_id, year_level_id: year_id, term: term.term, description: '' });
        for (const [code, title, units, lecture_hours, lab_hours, prerequisites] of term.courses) {
          insert_course({
            id: randomUUID(),
            semester_id,
            code,
            title,
            units,
            lecture_hours,
            lab_hours,
            prerequisites,
            description: `${title} is a ${units} unit course in the ${plan.code} curriculum. This is sample data, so check the official curriculum for the current list.`,
            image_url: '',
          });
        }
      }
    }
  });
  return true;
}
