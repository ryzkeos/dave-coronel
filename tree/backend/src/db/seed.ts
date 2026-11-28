import { env } from "../config/env.js";
import { db, get_all, get_one, run } from "./connection.js";
import { schema_sql, table_names } from "./schema.js";
import { subjects } from "./seed_data/subjects.js";
import { save_question } from "../services/question_service.js";
import {
  get_attempt,
  get_quiz,
  submit_attempt,
  type AnswerInput,
  type AttemptRow,
} from "../services/quiz_service.js";
import { load_questions } from "../services/question_service.js";
import { hash_password } from "../utils/password.js";
import type { Role } from "../types.js";

if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("seed refused in production. pass --force to wipe the database.");
  process.exit(1);
}

const day_ms = 24 * 60 * 60 * 1000;
const iso_offset = (days: number, hours = 0) => new Date(Date.now() + days * day_ms + hours * 3600000).toISOString();

function random_source(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function log_at(user_id: number, action: string, entity_type: string, entity_id: number, details: string, created_at: string) {
  run(
    "INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    user_id,
    action,
    entity_type,
    entity_id,
    details,
    created_at,
  );
}

function add_user(first: string, last: string, email: string, id_number: string, role: Role, days_old: number): number {
  const created = iso_offset(-days_old);
  const result = run(
    `INSERT INTO users (first_name, last_name, email, id_number, password_hash, role, status, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    first,
    last,
    email,
    id_number,
    hash_password(env.seed_password),
    role,
    created,
    created,
    iso_offset(-1),
  );
  return Number(result.lastInsertRowid);
}

function add_node(parent_id: number | null, kind: string, name: string, description: string | null, position: number, owner: number | null, created_at: string): number {
  const result = run(
    "INSERT INTO nodes (parent_id, kind, name, description, position, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    parent_id,
    kind,
    name,
    description,
    position,
    owner,
    created_at,
    created_at,
  );
  return Number(result.lastInsertRowid);
}

const seed = db.transaction(() => {
  db.pragma("foreign_keys = OFF");
  for (const table of table_names) db.exec(`DROP TABLE IF EXISTS ${table}`);
  db.pragma("foreign_keys = ON");
  db.exec(schema_sql);

  const admin = add_user("Alexis", "Rivera", "alexis.rivera@school.test", "ADM-0001", "admin", 90);
  const maria = add_user("Maria", "Santos", "maria.santos@school.test", "TCH-1001", "teacher", 80);
  const daniel = add_user("Daniel", "Reyes", "daniel.reyes@school.test", "TCH-1002", "teacher", 75);
  const students = [
    add_user("Ana", "Cruz", "ana.cruz@school.test", "STU-2026-001", "student", 60),
    add_user("Ben", "Torres", "ben.torres@school.test", "STU-2026-002", "student", 60),
    add_user("Carla", "Mendoza", "carla.mendoza@school.test", "STU-2026-003", "student", 58),
    add_user("Diego", "Ramos", "diego.ramos@school.test", "STU-2026-004", "student", 55),
    add_user("Elena", "Flores", "elena.flores@school.test", "STU-2026-005", "student", 50),
    add_user("Felix", "Garcia", "felix.garcia@school.test", "STU-2026-006", "student", 45),
  ];
  const owners = { maria, daniel };

  const root = add_node(null, "all_subjects", "All Subjects", "Every subject in the school.", 1, admin, iso_offset(-85));
  const quiz_ids: number[] = [];

  subjects.forEach((subject, subject_index) => {
    const owner = owners[subject.owner];
    const created = iso_offset(-70 + subject_index);
    const subject_id = add_node(root, "subject", subject.name, subject.description, subject_index + 1, owner, created);
    log_at(owner, "node_create", "node", subject_id, `subject: ${subject.name}`, created);
    subject.categories.forEach((category, category_index) => {
      const category_id = add_node(subject_id, "category", category.name, category.description, category_index + 1, owner, created);
      category.weeks.forEach((week, week_index) => {
        const week_id = add_node(category_id, "week", week.name, null, week_index + 1, owner, created);
        week.topics.forEach((topic, topic_index) => {
          const topic_id = add_node(week_id, "topic", topic.name, topic.description, topic_index + 1, owner, created);
          topic.types.forEach((type, type_index) => {
            const type_id = add_node(topic_id, "assessment_type", type.name, null, type_index + 1, owner, created);
            type.quizzes.forEach((quiz, quiz_index) => {
              const quiz_created = iso_offset(-40 + quiz_index);
              const node_id = add_node(type_id, "quiz_file", quiz.name, quiz.description, quiz_index + 1, owner, quiz_created);
              run(
                `INSERT INTO quizzes (node_id, instructions, duration_minutes, passing_percent, max_attempts, shuffle_questions,
                   show_answers, status, open_at, close_at, published_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                node_id,
                quiz.instructions,
                quiz.duration_minutes ?? null,
                quiz.passing_percent ?? 60,
                quiz.max_attempts ?? 0,
                quiz.shuffle_questions ? 1 : 0,
                quiz.show_answers === false ? 0 : 1,
                quiz.status,
                quiz.open_in_days !== undefined ? iso_offset(quiz.open_in_days) : null,
                quiz.close_in_days !== undefined ? iso_offset(quiz.close_in_days) : null,
                quiz.status === "published" ? quiz_created : null,
                quiz_created,
              );
              quiz.questions.forEach((question) => save_question(node_id, question));
              log_at(owner, "node_create", "node", node_id, `quiz_file: ${quiz.name}`, quiz_created);
              if (quiz.status === "published") {
                log_at(owner, "quiz_publish", "quiz", node_id, quiz.name, quiz_created);
                quiz_ids.push(node_id);
              }
            });
          });
        });
      });
    });
  });

  const random = random_source(2026);
  const skills = [0.9, 0.75, 0.6, 0.45, 0.8, 0.65];
  students.forEach((student_id, student_index) => {
    const picks = quiz_ids.filter((_, index) => (index + student_index) % 3 !== 0).slice(0, 6);
    picks.forEach((quiz_id, pick_index) => {
      const quiz = get_quiz(quiz_id);
      if (!quiz || quiz.question_count === 0) return;
      if (quiz.open_at && quiz.open_at > new Date().toISOString()) return;
      const questions = load_questions(quiz_id);
      const started = iso_offset(-(18 - pick_index * 2 - student_index), 2);
      const run_result = run(
        "INSERT INTO attempts (quiz_id, user_id, status, started_at, deadline_at, question_order) VALUES (?, ?, 'in_progress', ?, NULL, ?)",
        quiz_id,
        student_id,
        started,
        JSON.stringify(questions.map((question) => question.id)),
      );
      const attempt = get_attempt(Number(run_result.lastInsertRowid)) as AttemptRow;
      const answers: AnswerInput[] = questions.map((question) => {
        const right = random() < (skills[student_index] as number);
        if (question.type === "identification")
          return { question_id: question.id, text: right ? (question.accepted_answers[0] as string) : "not sure" };
        const pool = question.options.filter((option) => option.is_correct === right);
        const choice = pool[Math.floor(random() * pool.length)] ?? question.options[0];
        return { question_id: question.id, option_id: choice?.id ?? null };
      });
      submit_attempt(attempt, quiz, answers, false);
      const submitted = new Date(new Date(started).getTime() + (4 + Math.floor(random() * 6)) * 60000).toISOString();
      run("UPDATE attempts SET submitted_at = ? WHERE id = ?", submitted, attempt.id);
      log_at(student_id, "attempt_submit", "attempt", attempt.id, quiz.name, submitted);
    });
  });

  const photosynthesis = get_one<{ id: number }>("SELECT id FROM nodes WHERE name = 'Photosynthesis Basics'");
  if (photosynthesis) {
    const questions = load_questions(photosynthesis.id);
    run(
      "INSERT INTO attempts (quiz_id, user_id, status, started_at, question_order) VALUES (?, ?, 'in_progress', ?, ?)",
      photosynthesis.id,
      students[5] as number,
      iso_offset(0, -1),
      JSON.stringify(questions.map((question) => question.id)),
    );
  }

  log_at(admin, "user_create", "user", maria, "teacher: maria.santos@school.test", iso_offset(-80));
  log_at(admin, "user_create", "user", daniel, "teacher: daniel.reyes@school.test", iso_offset(-75));
});

seed();

const count = (sql: string) => get_one<{ c: number }>(sql)?.c ?? 0;
console.log("seed complete");
console.log(`  users: ${count("SELECT COUNT(*) AS c FROM users")}`);
console.log(`  tree items: ${count("SELECT COUNT(*) AS c FROM nodes")}`);
console.log(`  quiz files: ${count("SELECT COUNT(*) AS c FROM quizzes")}`);
console.log(`  questions: ${count("SELECT COUNT(*) AS c FROM questions")}`);
console.log(`  attempts: ${count("SELECT COUNT(*) AS c FROM attempts")}`);
console.log("");
console.log(`login password for every seeded account: ${env.seed_password}`);
for (const user of get_all<{ role: string; email: string }>("SELECT role, email FROM users ORDER BY id"))
  console.log(`  ${user.role.padEnd(8)} ${user.email}`);
