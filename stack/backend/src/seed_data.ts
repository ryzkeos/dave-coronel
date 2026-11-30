import { randomUUID } from 'node:crypto';
import { transaction } from './database.js';
import { count_rows, insert_course, insert_program, insert_semester, insert_year_level } from './queries.js';

type CourseLine = [code: string, title: string, units: number, lecture: number, lab: number, prerequisites: string, topics: string];
type TermPlan = { level: number; term: number; courses: CourseLine[] };

interface ProgramPlan {
  code: string;
  name: string;
  description: string;
  terms: TermPlan[];
}

const ge: Record<string, CourseLine> = {
  self: ['GEC 101', 'Understanding the Self', 3, 3, 0, '', 'how the self is formed by family, culture, and society, personal strengths and habits, and goal setting for student life'],
  history: ['GEC 102', 'Readings in Philippine History', 3, 3, 0, '', 'primary sources in Philippine history, key events from early trade to the present, and how to judge different accounts of the past'],
  math: ['GEC 103', 'Mathematics in the Modern World', 3, 3, 0, '', 'patterns and numbers in nature, mathematical language, logic, data and statistics, and everyday uses of math'],
  comm: ['GEC 104', 'Purposive Communication', 3, 3, 0, '', 'clear writing and speaking for different readers, reports, presentations, and using evidence and sources responsibly'],
  society: ['GEC 105', 'The Contemporary World', 3, 3, 0, '', 'globalization, trade and technology, cultural exchange, and how local communities connect to world events'],
  ethics: ['GEC 106', 'Ethics', 3, 3, 0, 'GEC 101', 'moral reasoning, major ethical theories, professional conduct, and case studies from school and work'],
  pe1: ['PE 101', 'Physical Fitness and Wellness', 2, 2, 0, '', 'basic fitness tests, exercise planning, nutrition, and habits that keep the body healthy'],
  pe2: ['PE 102', 'Rhythmic Activities', 2, 2, 0, 'PE 101', 'movement and rhythm, group dances, coordination, and teamwork through activity'],
  nstp1: ['NSTP 101', 'National Service Training Program 1', 3, 3, 0, '', 'civic responsibility, community service, disaster awareness, and basic safety skills'],
  nstp2: ['NSTP 102', 'National Service Training Program 2', 3, 3, 0, 'NSTP 101', 'planning and running a community project, outreach work, and reflection on service'],
};

const plans: ProgramPlan[] = [
  {
    code: 'BSIT',
    name: 'Bachelor of Science in Information Technology',
    description: 'The Bachelor of Science in Information Technology prepares students to build and run the software and systems that organizations rely on. Students learn programming, databases, networks, web and mobile development, and information security. The program ends with a capstone project and a practicum in a partner company.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ge.math!, ['IT 101', 'Introduction to Computing', 3, 2, 1, '', 'what computers do, hardware and software parts, number systems, operating systems, the internet, and safe use of technology'], ['IT 102', 'Computer Programming 1', 3, 2, 1, '', 'problem solving, algorithms and flowcharts, variables, conditions, loops, functions, and writing and testing small programs'], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.history!, ge.comm!, ['IT 103', 'Computer Programming 2', 3, 2, 1, 'IT 102', 'arrays, strings, file handling, recursion, modular design, and debugging larger programs'], ['IT 104', 'Discrete Mathematics', 3, 3, 0, 'GEC 103', 'sets, logic, relations and functions, counting methods, graphs, and proofs used in computing'], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [ge.society!, ['IT 201', 'Data Structures and Algorithms', 3, 2, 1, 'IT 103', 'lists, stacks, queues, trees and graphs, sorting and searching, and measuring how fast an algorithm runs'], ['IT 202', 'Database Management Systems', 3, 2, 1, 'IT 103', 'data models, relational design, SQL queries, normalization, transactions, and basic administration'], ['IT 203', 'Computer Organization', 3, 2, 1, 'IT 101', 'processor parts, memory, instruction cycles, input and output, and how hardware runs software'], ['IT 204', 'Web Systems and Technologies', 3, 2, 1, 'IT 103', 'HTML, CSS, JavaScript, forms, server side scripting, and building and publishing a working web page'], ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102', 'rules and skills of individual and dual sports, training routines, and safe play']] },
      { level: 2, term: 2, courses: [ge.ethics!, ['IT 205', 'Object Oriented Programming', 3, 2, 1, 'IT 201', 'classes and objects, encapsulation, inheritance, polymorphism, and designing programs with reusable parts'], ['IT 206', 'Networking Fundamentals', 3, 2, 1, 'IT 203', 'network models, addressing, routing basics, common protocols, cabling, and setting up a small network'], ['IT 207', 'Information Management', 3, 2, 1, 'IT 202', 'database design in practice, stored procedures, reporting, data integrity, and managing information in an organization'], ['IT 208', 'Human Computer Interaction', 3, 3, 0, 'IT 204', 'user research, interface design rules, prototypes, usability testing, and accessibility'], ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201', 'rules, positions and strategies of team sports, fair play, and leadership on the field']] },
      { level: 3, term: 1, courses: [['IT 301', 'Software Engineering', 3, 2, 1, 'IT 205', 'software life cycle, requirements, design models, teamwork methods such as Agile, version control, and documentation'], ['IT 302', 'Operating Systems', 3, 2, 1, 'IT 203', 'processes and threads, scheduling, memory management, file systems, and system calls'], ['IT 303', 'Systems Integration and Architecture', 3, 2, 1, 'IT 206', 'how separate systems are joined, interfaces and APIs, system architecture styles, and planning an integration project'], ['IT 304', 'Information Assurance and Security', 3, 2, 1, 'IT 206', 'threats and attacks, encryption, access control, secure coding, risk assessment, and security policies'], ['IT 305', 'Mobile Application Development', 3, 2, 1, 'IT 205', 'mobile app design, screens and navigation, local storage, connecting to online services, and publishing an app'], ['IT 306', 'Capstone Project 1', 3, 1, 2, 'IT 205', 'choosing a capstone topic, studying the problem, planning the system, and writing the proposal with a project team']] },
      { level: 3, term: 2, courses: [['IT 307', 'Applications Development and Emerging Technologies', 3, 2, 1, 'IT 305', 'modern frameworks and tools, web services, cloud based apps, and following new trends in application development'], ['IT 308', 'Quality Assurance', 3, 2, 1, 'IT 301', 'test planning, test cases, automated testing, defect tracking, and quality standards'], ['IT 309', 'Cloud Computing', 3, 2, 1, 'IT 303', 'cloud service models, virtual machines, storage, deployment, cost and security in the cloud'], ['IT 310', 'Social and Professional Issues', 3, 3, 0, 'GEC 106', 'ethics in computing, privacy law, intellectual property, cybercrime, and the effect of technology on society'], ['IT 311', 'IT Elective 1', 3, 2, 1, 'IT 301', 'a chosen special topic such as data analytics, game development or networking, set by the department each term'], ['IT 312', 'Capstone Project 2', 3, 1, 2, 'IT 306', 'building and testing the capstone system, user testing, documentation, and the final defense']] },
      { level: 4, term: 1, courses: [['IT 401', 'IT Elective 2', 3, 2, 1, 'IT 311', 'a second special topic chosen with an adviser, with deeper practice in the selected area'], ['IT 402', 'IT Project Management', 3, 3, 0, 'IT 301', 'project planning, scheduling, cost and risk, team roles, and tracking progress with common tools'], ['IT 403', 'Technopreneurship', 3, 3, 0, 'IT 310', 'business ideas for technology products, market study, a simple business plan, and pitching to an audience'], ['IT 404', 'Research Methods in IT', 3, 3, 0, 'IT 312', 'research questions, literature review, study design, data collection, and writing a research paper'], ['IT 405', 'Systems Administration and Maintenance', 3, 2, 1, 'IT 302', 'installing and maintaining servers, user accounts, backups, monitoring, and fixing common system problems']] },
      { level: 4, term: 2, courses: [['IT 406', 'Practicum', 6, 0, 6, 'IT 401', 'supervised work in a partner company, daily tasks in an IT team, a weekly log, and a final report'], ['IT 407', 'IT Seminar', 3, 3, 0, 'IT 404', 'talks by industry guests, current trends, career planning, and preparing for work or further study']] },
    ],
  },
  {
    code: 'BSCE',
    name: 'Bachelor of Science in Civil Engineering',
    description: 'The Bachelor of Science in Civil Engineering trains students to plan, design and build the structures a community depends on. Courses cover mathematics and science, surveying, materials, structures, water, transport and construction management. Students finish with a design project, a thesis and field practice.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ['MATH 101', 'Calculus 1', 4, 4, 0, '', 'limits, derivatives and their uses, rates of change, and the basic rules of differentiation'], ['CE 101', 'Engineering Drawing and Plans', 2, 0, 2, '', 'drawing tools, lettering, orthographic views, sections, and reading construction plans'], ['CHEM 101', 'Chemistry for Engineers', 4, 3, 1, '', 'matter and measurement, atoms, reactions, solutions, and the chemistry of engineering materials'], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.comm!, ['MATH 102', 'Calculus 2', 4, 4, 0, 'MATH 101', 'integrals, areas and volumes, series, and the use of integration in engineering problems'], ['PHYS 101', 'Physics for Engineers', 4, 3, 1, 'MATH 101', 'motion, forces, energy, heat, waves, and basic electricity, with laboratory measurements'], ['CE 102', 'Computer Aided Drafting', 1, 0, 3, 'CE 101', 'drawing in CAD software, layers, dimensions, plans and elevations, and printing drawings'], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [['MATH 201', 'Differential Equations', 3, 3, 0, 'MATH 102', 'first and second order equations, solving methods, and models of motion, circuits and growth'], ['CE 201', 'Statics of Rigid Bodies', 3, 3, 0, 'PHYS 101', 'forces on bodies at rest, equilibrium, trusses, frames, friction, and centers of gravity'], ['CE 202', 'Engineering Surveying', 3, 2, 3, 'MATH 102', 'measuring distances, angles and elevations, leveling, traversing, and field notes'], ['CE 203', 'Construction Materials and Testing', 3, 2, 3, 'CHEM 101', 'properties of cement, steel, aggregates and wood, laboratory tests, and quality standards'], ge.history!, ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102', 'rules and skills of individual and dual sports, training routines, and safe play']] },
      { level: 2, term: 2, courses: [['CE 204', 'Dynamics of Rigid Bodies', 2, 2, 0, 'CE 201', 'motion of bodies, force and acceleration, work and energy, and impulse and momentum'], ['CE 205', 'Mechanics of Deformable Bodies', 3, 3, 0, 'CE 201', 'stress and strain, axial loads, torsion, bending, shear, and deflection of beams'], ['CE 206', 'Fluid Mechanics', 3, 3, 0, 'CE 201', 'fluid properties, pressure, flow in pipes and channels, and forces from moving water'], ['CE 207', 'Engineering Economy', 3, 3, 0, 'MATH 102', 'time value of money, cost comparison of projects, depreciation, and decision making'], ge.society!, ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201', 'rules, positions and strategies of team sports, fair play, and leadership on the field']] },
      { level: 3, term: 1, courses: [['CE 301', 'Theory of Structures', 3, 3, 0, 'CE 205', 'analysis of determinate beams, frames and trusses, influence lines, and deflection methods'], ['CE 302', 'Hydraulics', 3, 2, 3, 'CE 206', 'flow in pipes and open channels, pumps, hydraulic structures, and laboratory flow tests'], ['CE 303', 'Geotechnical Engineering 1', 3, 2, 3, 'CE 205', 'soil types, soil properties, compaction, water in soil, and field and laboratory soil tests'], ['CE 304', 'Transportation Engineering', 3, 3, 0, 'CE 202', 'road design, traffic flow, public transport planning, and road safety'], ['CE 305', 'Reinforced Concrete Design', 3, 2, 3, 'CE 205', 'design of beams, slabs, columns and footings in reinforced concrete using code methods'], ge.ethics!] },
      { level: 3, term: 2, courses: [['CE 306', 'Structural Analysis', 3, 3, 0, 'CE 301', 'indeterminate structures, slope deflection, moment distribution, and matrix methods'], ['CE 307', 'Highway and Railroad Engineering', 3, 3, 0, 'CE 304', 'geometric design of roads, pavements, drainage, railways, and materials for roads'], ['CE 308', 'Hydrology', 3, 3, 0, 'CE 302', 'rainfall, runoff, stream flow, floods, and the design of drainage and water storage'], ['CE 309', 'Steel and Timber Design', 3, 2, 3, 'CE 305', 'design of steel and timber members, connections, and checks for strength and safety'], ['CE 310', 'Construction Methods and Project Management', 3, 3, 0, 'CE 203', 'construction methods and equipment, scheduling, cost control, site safety, and project teams']] },
      { level: 3, term: 3, courses: [['CE 311', 'Engineering Field Practice', 3, 0, 9, 'CE 309', 'supervised field work on a construction project, daily logs, and a written report']] },
      { level: 4, term: 1, courses: [['CE 401', 'Foundation Engineering', 3, 3, 0, 'CE 303', 'bearing capacity, shallow and deep foundations, retaining walls, and slope stability'], ['CE 402', 'Quantity Surveying', 3, 3, 0, 'CE 310', 'reading plans, counting materials, cost estimates, bills of quantities, and tender documents'], ['CE 403', 'Water Supply and Environmental Engineering', 3, 3, 0, 'CE 308', 'water sources and treatment, distribution systems, wastewater, solid waste, and environmental rules'], ['CE 404', 'Civil Engineering Laws and Contracts', 3, 3, 0, 'CE 310', 'engineering laws, contracts, specifications, ethics, and the duties of a licensed engineer'], ['CE 405', 'Design Project 1', 2, 0, 6, 'CE 309', 'team design work on a real structure, requirements, calculations, and early drawings']] },
      { level: 4, term: 2, courses: [['CE 406', 'Design Project 2', 2, 0, 6, 'CE 405', 'completing the design project, final drawings, cost estimate, and a defense before a panel'], ['CE 407', 'Civil Engineering Seminar', 1, 1, 0, 'CE 404', 'talks on current practice, licensure exam preparation, and career planning'], ['CE 408', 'Elective in Civil Engineering', 3, 3, 0, 'CE 401', 'a chosen advanced topic in structures, water or transport, set by the department'], ['CE 409', 'Civil Engineering Thesis', 3, 0, 9, 'CE 405', 'a research or design study led by an adviser, from proposal to final paper and defense']] },
    ],
  },
  {
    code: 'BSEE',
    name: 'Bachelor of Science in Electrical Engineering',
    description: 'The Bachelor of Science in Electrical Engineering prepares students to design and maintain the systems that generate, move and use electric power. Courses cover circuits, electronics, machines, power systems, control and electrical design under the Philippine Electrical Code. Students finish with a design project, a thesis and on the job training.',
    terms: [
      { level: 1, term: 1, courses: [ge.self!, ['MATH 101', 'Calculus 1', 4, 4, 0, '', 'limits, derivatives and their uses, rates of change, and the basic rules of differentiation'], ['CHEM 101', 'Chemistry for Engineers', 4, 3, 1, '', 'matter and measurement, atoms, reactions, solutions, and the chemistry of engineering materials'], ['EE 101', 'Electrical Engineering Orientation', 1, 1, 0, '', 'the electrical profession, areas of practice, safety, units, and study habits for engineering'], ge.pe1!, ge.nstp1!] },
      { level: 1, term: 2, courses: [ge.comm!, ['MATH 102', 'Calculus 2', 4, 4, 0, 'MATH 101', 'integrals, areas and volumes, series, and the use of integration in engineering problems'], ['PHYS 101', 'Physics for Engineers', 4, 3, 1, 'MATH 101', 'motion, forces, energy, heat, waves, and basic electricity, with laboratory measurements'], ['EE 102', 'Computer Fundamentals and Programming', 2, 1, 3, '', 'computer basics, spreadsheets, a programming language, and solving engineering problems with code'], ge.pe2!, ge.nstp2!] },
      { level: 2, term: 1, courses: [['MATH 201', 'Differential Equations', 3, 3, 0, 'MATH 102', 'first and second order equations, solving methods, and models of motion, circuits and growth'], ['EE 201', 'Electric Circuits 1', 4, 3, 3, 'PHYS 101', 'voltage, current and resistance, Ohm and Kirchhoff laws, network theorems, and laboratory circuit building'], ['EE 202', 'Engineering Mechanics', 3, 3, 0, 'PHYS 101', 'forces, equilibrium, motion of bodies, and applications to machines and structures'], ['EE 203', 'Electromagnetics', 3, 3, 0, 'PHYS 101', 'electric and magnetic fields, Maxwell equations, waves, and how fields behave in materials'], ge.history!, ['PE 201', 'Individual and Dual Sports', 2, 2, 0, 'PE 102', 'rules and skills of individual and dual sports, training routines, and safe play']] },
      { level: 2, term: 2, courses: [['EE 204', 'Electric Circuits 2', 4, 3, 3, 'EE 201', 'alternating current, phasors, power in AC circuits, resonance, and three phase systems'], ['EE 205', 'Electronics 1', 4, 3, 3, 'EE 201', 'diodes, transistors, amplifiers, power supplies, and building and testing electronic circuits'], ['EE 206', 'Advanced Engineering Mathematics', 3, 3, 0, 'MATH 201', 'complex numbers, Laplace and Fourier transforms, matrices, and vector analysis for engineers'], ['EE 207', 'Engineering Economy', 3, 3, 0, 'MATH 102', 'time value of money, cost comparison, and economic decisions for electrical projects'], ge.society!, ['PE 202', 'Team Sports', 2, 2, 0, 'PE 201', 'rules, positions and strategies of team sports, fair play, and leadership on the field']] },
      { level: 3, term: 1, courses: [['EE 301', 'Electrical Machines 1', 4, 3, 3, 'EE 204', 'transformers, DC machines, magnetic circuits, efficiency, and laboratory machine tests'], ['EE 302', 'Electronics 2', 4, 3, 3, 'EE 205', 'operational amplifiers, feedback, oscillators, filters, and digital building blocks'], ['EE 303', 'Power System Analysis', 3, 3, 0, 'EE 204', 'power system models, load flow, fault calculation, and per unit analysis'], ['EE 304', 'Control Systems', 3, 3, 0, 'EE 206', 'system models, transfer functions, stability, feedback, and controller design'], ['EE 305', 'Electrical Measurements', 2, 1, 3, 'EE 204', 'meters and instruments, measuring voltage, current, power and energy, and error analysis'], ge.ethics!] },
      { level: 3, term: 2, courses: [['EE 306', 'Electrical Machines 2', 4, 3, 3, 'EE 301', 'induction and synchronous machines, operation and control, and laboratory tests'], ['EE 307', 'Power Plant Engineering', 3, 3, 0, 'EE 303', 'types of power plants, generation, plant economics, and environmental effects'], ['EE 308', 'Illumination Engineering', 3, 2, 3, 'EE 204', 'light sources, lighting calculations, design for rooms and roads, and energy saving'], ['EE 309', 'Industrial Electronics', 3, 2, 3, 'EE 302', 'power electronics, rectifiers, converters, motor drives, and industrial control circuits'], ['EE 310', 'Electrical System Design', 3, 2, 3, 'EE 301', 'electrical plans for buildings, load computation, wiring, protection, and following the code']] },
      { level: 4, term: 1, courses: [['EE 401', 'Power System Protection', 3, 3, 0, 'EE 307', 'faults, relays, circuit breakers, grounding, and protection schemes for lines and equipment'], ['EE 402', 'Electrical Codes and Laws', 3, 3, 0, 'EE 310', 'the Philippine Electrical Code, related laws, contracts, ethics, and professional duties'], ['EE 403', 'Distribution Systems', 3, 3, 0, 'EE 307', 'distribution lines and substations, voltage control, losses, and reliability'], ['EE 404', 'Design Project 1', 2, 0, 6, 'EE 310', 'team design work on an electrical system, requirements, calculations, and early drawings'], ['EE 405', 'Elective in Electrical Engineering', 3, 3, 0, 'EE 309', 'a chosen advanced topic such as renewable energy or building automation, set by the department']] },
      { level: 4, term: 2, courses: [['EE 406', 'Design Project 2', 2, 0, 6, 'EE 404', 'completing the design project, final drawings, cost estimate, and a defense before a panel'], ['EE 407', 'Electrical Engineering Seminar', 1, 1, 0, 'EE 402', 'talks on current practice, licensure exam preparation, and career planning'], ['EE 408', 'On the Job Training', 3, 0, 9, 'EE 401', 'supervised work in a partner company, daily tasks, a weekly log, and a final report'], ['EE 409', 'Electrical Engineering Thesis', 3, 0, 9, 'EE 404', 'a research or design study led by an adviser, from proposal to final paper and defense']] },
    ],
  },
];

const year_notes: Record<number, string> = {
  1: 'The first year builds the base with general education, mathematics and science, and the first courses of the major.',
  2: 'The second year deepens the core subjects and introduces the tools students will use in the major courses.',
  3: 'The third year focuses on major courses and prepares students for their project work.',
  4: 'The fourth year brings the project, thesis or practicum and the final courses before graduation.',
};

const term_notes: Record<number, string> = {
  1: 'The first semester runs from the start of the school year and sets the pace for the year.',
  2: 'The second semester builds on the first and completes the year.',
  3: 'The midyear term is a short term held between school years, used for field practice or catch up courses.',
};

const year_names: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth' };

function describe_course(plan: ProgramPlan, level: number, term: number, line: CourseLine): string {
  const [code, title, units, lecture, lab, prerequisites, topics] = line;
  const prefix = code.split(' ')[0]!;
  const kind: Record<string, string> = {
    GEC: 'It belongs to the general education core that every CEIT student takes.',
    PE: 'It belongs to the physical education requirement shared by all programs.',
    NSTP: 'It belongs to the National Service Training Program required of all students.',
    MATH: 'It is a foundation course in mathematics that later engineering courses depend on.',
    CHEM: 'It is a foundation science course that supports the later engineering courses.',
    PHYS: 'It is a foundation science course that supports the later engineering courses.',
  };
  const place = kind[prefix] ?? `It is a major course of the ${plan.code} program.`;
  const term_name = term === 3 ? 'midyear term' : `${term === 1 ? 'first' : 'second'} semester`;
  const hours = (count: number, name: string) => `${count} ${name} ${count === 1 ? 'hour' : 'hours'}`;
  const load =
    lab === 0
      ? `The course meets ${hours(lecture, 'lecture')} each week and has no laboratory part.`
      : lecture === 0
        ? `The course is all hands on work, with ${hours(lab, 'laboratory')} each week.`
        : `The course meets ${hours(lecture, 'lecture')} and ${hours(lab, 'laboratory')} each week, so students move between lessons and hands on practice.`;
  const need = prerequisites ? `Students must pass ${prerequisites} before taking this course.` : 'There is no prerequisite, so any student of the program can take it in this term.';
  return `${title} is a ${units} unit course taken in the ${year_names[level]} year, ${term_name} of the ${plan.code} program. Students study ${topics}. ${place} ${load} ${need}`;
}

export interface SeedSummary {
  programs: number;
  year_levels: number;
  semesters: number;
  courses: number;
  units: number;
}

export function seed_sample_data(): SeedSummary | null {
  if (count_rows('programs') > 0) return null;
  const summary: SeedSummary = { programs: 0, year_levels: 0, semesters: 0, courses: 0, units: 0 };

  transaction(() => {
    for (const plan of plans) {
      const program_id = randomUUID();
      insert_program({ id: program_id, code: plan.code, name: plan.name, description: plan.description, image_url: '' });
      summary.programs += 1;

      const year_ids = new Map<number, string>();
      for (const term of plan.terms) {
        let year_id = year_ids.get(term.level);
        if (!year_id) {
          year_id = randomUUID();
          year_ids.set(term.level, year_id);
          insert_year_level({ id: year_id, program_id, level: term.level, description: year_notes[term.level] ?? '' });
          summary.year_levels += 1;
        }
        const semester_id = randomUUID();
        insert_semester({ id: semester_id, year_level_id: year_id, term: term.term, description: term_notes[term.term] ?? '' });
        summary.semesters += 1;
        for (const line of term.courses) {
          const [code, title, units, lecture_hours, lab_hours, prerequisites] = line;
          insert_course({
            id: randomUUID(),
            semester_id,
            code,
            title,
            units,
            lecture_hours,
            lab_hours,
            prerequisites,
            description: describe_course(plan, term.level, term.term, line),
            image_url: '',
          });
          summary.courses += 1;
          summary.units += units;
        }
      }
    }
  });
  return summary;
}
